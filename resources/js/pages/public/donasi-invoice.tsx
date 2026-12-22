import { useCallback, useEffect, useRef, useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import {
    AlertCircle,
    ArrowLeft,
    Ban,
    Check,
    CheckCircle2,
    Clock,
    CreditCard,
    Heart,
    Link2,
    Loader2,
    Printer,
    RefreshCw,
    ShieldCheck,
} from 'lucide-react';
import PublicLayout from '@/layouts/public-layout';
import { useLanguage } from '@/hooks/use-language';

export interface DonasiInvoiceData {
    kode_donasi: string;
    nama_donatur: string;
    email_masked: string | null;
    jenis_donasi: string;
    nominal: number;
    nominal_refund: number;
    nominal_bersih: number;
    pesan_doa: string | null;
    status_verifikasi: 'menunggu' | 'terverifikasi' | 'ditolak' | 'dibatalkan';
    metode_pembayaran: string | null;
    metode_label: string;
    created_at_iso: string | null;
    paid_at_iso: string | null;
    expires_at_iso: string | null;
    is_expired: boolean;
    can_resume: boolean;
    snap_token: string | null;
    snap_redirect_url: string | null;
    status_url: string;
    link_expires_at_iso: string;
    catatan_verifikasi: string | null;
}

interface DonasiInvoicePageProps {
    donasi: DonasiInvoiceData;
    midtransClientKey?: string | null;
    midtransSnapJsUrl?: string;
}

function formatRemainingTime(targetIso: string, now: number): string {
    const totalSeconds = Math.max(
        0,
        Math.ceil((new Date(targetIso).getTime() - now) / 1000),
    );
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    return [hours, minutes, seconds]
        .map((unit) => String(unit).padStart(2, '0'))
        .join(':');
}

interface PaymentStatus {
    status: DonasiInvoiceData['status_verifikasi'];
    deadline: string | null;
    expired: boolean;
    snapToken: string | null;
}

function formatDateTime(iso: string | null, lang: 'id' | 'en'): string {
    if (!iso) return '-';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '-';

    return (
        new Intl.DateTimeFormat(lang === 'id' ? 'id-ID' : 'en-US', {
            day: '2-digit',
            month: 'long',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            timeZone: 'Asia/Jakarta',
        }).format(d) + ' WIB'
    );
}

export default function DonasiInvoicePage({
    donasi,
    midtransClientKey = null,
    midtransSnapJsUrl = 'https://app.sandbox.midtrans.com/snap/snap.js',
}: DonasiInvoicePageProps) {
    const { lang, t } = useLanguage();
    const [now, setNow] = useState(Date.now);
    const [copiedLink, setCopiedLink] = useState(false);

    const handleCopyInvoiceLink = async () => {
        try {
            await navigator.clipboard.writeText(window.location.href);
            setCopiedLink(true);
            window.setTimeout(() => setCopiedLink(false), 2500);
        } catch {
            const input = document.createElement('input');
            input.value = window.location.href;
            document.body.appendChild(input);
            input.select();
            document.execCommand('copy');
            document.body.removeChild(input);
            setCopiedLink(true);
            window.setTimeout(() => setCopiedLink(false), 2500);
        }
    };
    const [latestStatus, setLatestStatus] = useState<PaymentStatus | null>(
        null,
    );
    const [isCheckingStatus, setIsCheckingStatus] = useState(false);
    const [isOpeningSnap, setIsOpeningSnap] = useState(false);
    const statusRequestRef = useRef<Promise<PaymentStatus | null> | null>(null);
    const [notice, setNotice] = useState<{
        type: 'success' | 'pending' | 'error';
        message: string;
    } | null>(null);

    const isVerified = donasi.status_verifikasi === 'terverifikasi';
    const paymentStatus = isVerified
        ? donasi.status_verifikasi
        : (latestStatus?.status ?? donasi.status_verifikasi);
    const isPending = paymentStatus === 'menunggu';
    const isCancelled = paymentStatus === 'dibatalkan';
    const isDeclined = paymentStatus === 'ditolak';
    const deadline = latestStatus
        ? latestStatus.deadline
        : donasi.expires_at_iso;
    const deadlineMs = deadline ? new Date(deadline).getTime() : Number.NaN;
    const countdown =
        deadline && Number.isFinite(deadlineMs)
            ? formatRemainingTime(deadline, now)
            : null;
    const snapToken = latestStatus ? latestStatus.snapToken : donasi.snap_token;
    const canResume = latestStatus
        ? Boolean(snapToken || donasi.snap_redirect_url)
        : donasi.can_resume;
    const checkoutClosed =
        (latestStatus?.expired ?? donasi.is_expired) || deadlineMs <= now;

    // Muat Snap.js hanya jika transaksi masih bisa dilanjutkan
    useEffect(() => {
        if (!canResume || !midtransClientKey || !midtransSnapJsUrl) {
            return;
        }

        const scriptId = 'midtrans-snap-script';
        if (document.getElementById(scriptId)) return;

        const script = document.createElement('script');
        script.id = scriptId;
        script.src = midtransSnapJsUrl;
        script.setAttribute('data-client-key', midtransClientKey);
        script.async = true;
        document.body.appendChild(script);
    }, [canResume, midtransClientKey, midtransSnapJsUrl]);

    // Countdown hanya menampilkan batas waktu dari server, bukan status pembayaran.
    useEffect(() => {
        if (!isPending || !Number.isFinite(deadlineMs)) {
            return;
        }

        const interval = window.setInterval(() => setNow(Date.now()), 1000);

        return () => window.clearInterval(interval);
    }, [isPending, deadlineMs]);

    // Bagikan permintaan yang sedang berjalan antara polling dan tombol.
    const fetchLatestStatus = useCallback(() => {
        if (statusRequestRef.current) {
            return statusRequestRef.current;
        }

        const request = (async (): Promise<PaymentStatus | null> => {
            try {
                const res = await fetch(donasi.status_url, {
                    headers: { Accept: 'application/json' },
                });
                if (res.status === 403) {
                    window.location.reload();
                    return null;
                }
                if (res.status === 404) {
                    return {
                        status: 'dibatalkan',
                        deadline: null,
                        expired: true,
                        snapToken: null,
                    };
                }

                if (!res.ok) {
                    return null;
                }

                const data = await res.json();
                const status = data.status_verifikasi;
                if (
                    status !== 'menunggu' &&
                    status !== 'terverifikasi' &&
                    status !== 'dibatalkan' &&
                    status !== 'ditolak'
                ) {
                    return null;
                }

                return {
                    status: data.deleted ? 'dibatalkan' : status,
                    deadline:
                        typeof data.payment_expires_at === 'string'
                            ? data.payment_expires_at
                            : null,
                    expired: Boolean(data.is_expired || data.deleted),
                    snapToken:
                        typeof data.snap_token === 'string'
                            ? data.snap_token
                            : null,
                };
            } catch {
                return null;
            }
        })().then((status) => {
            statusRequestRef.current = null;
            if (status) {
                setNow(Date.now());
                setLatestStatus(status);
            }
            return status;
        });
        statusRequestRef.current = request;
        return request;
    }, [donasi.status_url]);

    // Auto-polling setiap 5 detik + cek otomatis saat kembali ke tab browser selama menunggu pembayaran
    useEffect(() => {
        if (!isPending || isOpeningSnap) {
            return;
        }

        const runSilentCheck = async () => {
            if (document.hidden) {
                return;
            }

            const status = await fetchLatestStatus();
            if (!status) {
                return;
            }

            if (status.status === 'terverifikasi') {
                setNotice({
                    type: 'success',
                    message: t(
                        'Alhamdulillah! Pembayaran terkonfirmasi lunas. Memuat bukti invoice resmi...',
                        'Alhamdulillah! Payment confirmed. Loading official invoice...',
                    ),
                });
                router.reload({ only: ['donasi'] });
            }
        };

        void runSilentCheck();
        const pollInterval = window.setInterval(() => {
            void runSilentCheck();
        }, 5000);

        const handleVisibilityChange = () => {
            if (!document.hidden) {
                void runSilentCheck();
            }
        };

        const handleWindowFocus = () => {
            void runSilentCheck();
        };

        document.addEventListener('visibilitychange', handleVisibilityChange);
        window.addEventListener('focus', handleWindowFocus);

        return () => {
            window.clearInterval(pollInterval);
            document.removeEventListener(
                'visibilitychange',
                handleVisibilityChange,
            );
            window.removeEventListener('focus', handleWindowFocus);
        };
    }, [isPending, isOpeningSnap, fetchLatestStatus, t]);

    const formatRupiah = (val: number) => `Rp${val.toLocaleString('id-ID')}`;

    const handleCheckStatus = async () => {
        setIsCheckingStatus(true);
        setNotice(null);

        try {
            const status = await fetchLatestStatus();

            if (!status) {
                setNotice({
                    type: 'error',
                    message: t(
                        'Gagal memeriksa status transaksi. Silakan coba lagi.',
                        'Failed to check transaction status. Please try again.',
                    ),
                });
                return;
            }

            if (status.status === 'terverifikasi') {
                setNotice({
                    type: 'success',
                    message: t(
                        'Pembayaran terkonfirmasi lunas. Memuat bukti invoice resmi...',
                        'Payment confirmed. Loading official invoice...',
                    ),
                });
                router.reload({ only: ['donasi'] });
            } else if (status.status === 'ditolak') {
                setNotice({
                    type: 'error',
                    message: t('Pembayaran ditolak.', 'Payment was declined.'),
                });
            } else if (status.status === 'dibatalkan') {
                setNotice({
                    type: 'error',
                    message: t(
                        'Pembayaran telah kedaluwarsa atau dibatalkan.',
                        'The payment has expired or was cancelled.',
                    ),
                });
            } else {
                setNotice({
                    type: 'pending',
                    message: t(
                        'Pembayaran belum dikonfirmasi oleh Midtrans.',
                        'Midtrans has not confirmed the payment yet.',
                    ),
                });
            }
        } finally {
            setIsCheckingStatus(false);
        }
    };

    const handleResumePayment = async () => {
        setIsOpeningSnap(true);
        setNotice(null);

        // Pastikan status di Midtrans belum lunas/kedaluwarsa sebelum membuka ulang jendela Snap
        const refreshedStatus = await fetchLatestStatus();
        if (!refreshedStatus) {
            setIsOpeningSnap(false);
            setNotice({
                type: 'error',
                message: t(
                    'Status pembayaran belum bisa diperiksa. Silakan coba lagi.',
                    'Unable to check payment status. Please try again.',
                ),
            });
            return;
        }
        if (refreshedStatus.status === 'terverifikasi') {
            setIsOpeningSnap(false);
            setNotice({
                type: 'success',
                message: t(
                    'Alhamdulillah! Pembayaran Anda sudah terkonfirmasi lunas.',
                    'Alhamdulillah! Your payment has already been confirmed.',
                ),
            });
            router.reload({ only: ['donasi'] });
            return;
        }

        if (refreshedStatus.expired || refreshedStatus.status !== 'menunggu') {
            setIsOpeningSnap(false);
            setNotice({
                type: 'error',
                message: t(
                    'Waktu pembayaran telah berakhir. Silakan buat pengajuan donasi baru.',
                    'Payment deadline has expired. Please start a new donation.',
                ),
            });
            return;
        }

        if (!refreshedStatus.snapToken) {
            setIsOpeningSnap(false);
            if (donasi.snap_redirect_url) {
                window.location.href = donasi.snap_redirect_url;
            }
            return;
        }

        if (typeof window.snap !== 'undefined' && window.snap.pay) {
            window.snap.pay(refreshedStatus.snapToken, {
                onSuccess: () => {
                    fetch(donasi.status_url)
                        .catch(() => {})
                        .finally(() => {
                            setIsOpeningSnap(false);
                            router.reload({ only: ['donasi'] });
                        });
                },
                onPending: () => {
                    setIsOpeningSnap(false);
                    setNotice({
                        type: 'pending',
                        message: t(
                            'Silakan selesaikan pembayaran sesuai instruksi sebelum batas waktu berakhir.',
                            'Please complete your payment according to the instructions before the deadline.',
                        ),
                    });
                    router.reload({ only: ['donasi'] });
                },
                onError: () => {
                    setIsOpeningSnap(false);
                    setNotice({
                        type: 'error',
                        message: t(
                            'Pembayaran gagal atau ditolak. Anda dapat mencoba memilih metode pembayaran lainnya.',
                            'Payment failed or was declined. You may try another payment method.',
                        ),
                    });
                    router.reload({ only: ['donasi'] });
                },
                onClose: () => {
                    setIsOpeningSnap(false);
                    void fetchLatestStatus().then((status) => {
                        if (status?.status === 'terverifikasi') {
                            router.reload({ only: ['donasi'] });
                        }
                    });
                },
            });
        } else if (donasi.snap_redirect_url) {
            window.location.href = donasi.snap_redirect_url;
        } else {
            setIsOpeningSnap(false);
            setNotice({
                type: 'error',
                message: t(
                    'Modul pembayaran sedang dimuat. Silakan muat ulang halaman beberapa saat lagi.',
                    'Payment module is loading. Please refresh the page shortly.',
                ),
            });
        }
    };

    return (
        <PublicLayout overlayHeader>
            <Head
                title={
                    isVerified
                        ? `${t('Bukti Invoice Donasi', 'Donation Invoice')} ${donasi.kode_donasi}`
                        : `${t('Status Pembayaran Donasi', 'Donation Payment Status')} ${donasi.kode_donasi}`
                }
            />

            {/* Header Banner (disembunyikan saat cetak) */}
            <div className="border-b border-[#e4eaec] bg-gradient-to-r from-[#d1f6fa]/60 via-[#e8f8fa] to-[#f7fcfd] pt-24 pb-8 sm:pt-32 sm:pb-10 print:hidden">
                <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
                    <h1 className="font-poppins text-2xl font-bold text-[#1d2b2d] sm:text-3xl">
                        {isVerified
                            ? t(
                                  'Bukti Invoice Donasi Resmi',
                                  'Official Donation Invoice',
                              )
                            : t(
                                  'Status & Penyelesaian Pembayaran',
                                  'Payment Status & Continuation',
                              )}
                    </h1>
                </div>
            </div>

            <section className="bg-[#f8fafb] py-10 sm:py-14 print:bg-white print:p-[16mm]">
                <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 print:max-w-none print:px-0">
                    {/* Feedback Notice */}
                    {notice && (
                        <div
                            className={`mb-6 flex items-start gap-3 rounded-2xl border p-4 text-xs sm:text-sm print:hidden ${
                                notice.type === 'success'
                                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                                    : notice.type === 'pending'
                                      ? 'border-amber-200 bg-amber-50 text-amber-900'
                                      : 'border-rose-200 bg-rose-50 text-rose-900'
                            }`}
                        >
                            {notice.type === 'success' && (
                                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                            )}
                            {notice.type === 'pending' && (
                                <Clock className="mt-0.5 size-4 shrink-0 text-amber-600" />
                            )}
                            {notice.type === 'error' && (
                                <AlertCircle className="mt-0.5 size-4 shrink-0 text-rose-600" />
                            )}
                            <p className="leading-relaxed">{notice.message}</p>
                        </div>
                    )}

                    {/* Card Utama */}
                    <div className="overflow-hidden rounded-2xl border border-[#e4eaec] bg-white shadow-xs sm:rounded-3xl print:rounded-none print:border-0 print:shadow-none">
                        {/* Kop / Banner Status */}
                        <div className="border-b border-[#e4eaec] bg-[#fbfdfd] px-4 py-4 sm:px-8 sm:py-7 print:hidden">
                            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                                <div className="flex min-w-0 items-center gap-3">
                                    <img
                                        src="/images/logo.png"
                                        alt="Logo Yayasan Geliyat"
                                        className="size-10 shrink-0 rounded-xl border border-[#e4eaec] bg-white object-contain p-1 sm:size-12 sm:p-1.5"
                                    />
                                    <div className="min-w-0">
                                        <p className="font-poppins text-xs font-bold tracking-wider text-[#087f8c] uppercase">
                                            Yayasan Geliyat Mahdiesa Nahate
                                        </p>
                                        <p className="mt-0.5 font-mono text-sm font-bold break-all text-[#1d2b2d] sm:text-base">
                                            {donasi.kode_donasi}
                                        </p>
                                    </div>
                                </div>

                                <div>
                                    {isVerified && (
                                        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 font-poppins text-xs font-bold text-emerald-700">
                                            <CheckCircle2 className="size-4" />
                                            {t(
                                                'LUNAS / TERVERIFIKASI',
                                                'PAID / VERIFIED',
                                            )}
                                        </span>
                                    )}
                                    {isPending && (
                                        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3.5 py-1.5 font-poppins text-xs font-bold text-amber-700">
                                            <Clock className="size-4" />
                                            {t(
                                                'MENUNGGU PEMBAYARAN',
                                                'AWAITING PAYMENT',
                                            )}
                                        </span>
                                    )}
                                    {isCancelled && (
                                        <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-3.5 py-1.5 font-poppins text-xs font-bold text-slate-600">
                                            <Ban className="size-4" />
                                            {t(
                                                'KEDALUWARSA / DIBATALKAN',
                                                'EXPIRED / CANCELLED',
                                            )}
                                        </span>
                                    )}
                                    {isDeclined && (
                                        <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3.5 py-1.5 font-poppins text-xs font-bold text-rose-700">
                                            <AlertCircle className="size-4" />
                                            {t(
                                                'PEMBAYARAN DITOLAK',
                                                'PAYMENT DECLINED',
                                            )}
                                        </span>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Satu countdown berdasarkan batas waktu dari server. */}
                        {isPending && countdown && !checkoutClosed && (
                            <div className="border-b border-amber-200/70 bg-amber-50/70 px-4 py-4 sm:px-8 print:hidden">
                                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                                    <div>
                                        <p className="font-poppins text-xs font-bold text-amber-900 sm:text-sm">
                                            {t(
                                                'Selesaikan pembayaran sebelum batas waktu berakhir',
                                                'Complete payment before the deadline expires',
                                            )}
                                        </p>
                                        {deadline && (
                                            <p className="mt-0.5 font-sans text-xs text-amber-800">
                                                {t('Batas waktu:', 'Deadline:')}{' '}
                                                {formatDateTime(deadline, lang)}
                                            </p>
                                        )}
                                    </div>
                                    <div className="self-start rounded-xl border border-amber-300 bg-white px-4 py-2 text-center sm:self-auto">
                                        <span className="block font-sans text-[10px] font-semibold tracking-wider text-amber-700 uppercase">
                                            {t('Sisa Waktu', 'Remaining')}
                                        </span>
                                        <span className="font-mono text-lg font-bold text-amber-900 tabular-nums">
                                            {countdown}
                                        </span>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Rincian Transaksi */}
                        <div className="p-4 sm:p-8 print:p-0">
                            <div className="rounded-2xl border border-[#e4eaec] bg-[#fbfdfd] p-4 sm:p-6 print:bg-white print:p-6 print:[-webkit-print-color-adjust:exact] print:[print-color-adjust:exact]">
                                {/* Brand Header khusus saat cetak PDF */}
                                <div className="hidden print:mb-5 print:flex print:items-center print:gap-3 print:border-b print:border-[#e4eaec] print:pb-4">
                                    <img
                                        src="/images/logo.png"
                                        alt="Logo Yayasan Geliyat"
                                        className="size-11 shrink-0 rounded-lg object-contain"
                                    />
                                    <div className="flex flex-col">
                                        <span className="font-poppins text-lg leading-tight font-bold tracking-wide text-[#1d2b2d]">
                                            GELIYAT
                                        </span>
                                        <span className="font-poppins text-[10px] leading-tight font-medium tracking-[2px] text-[#186972] uppercase">
                                            {t(
                                                'Gerakan Peduli Yatim',
                                                'Orphan Care Movement',
                                            )}
                                        </span>
                                    </div>
                                </div>

                                <div className="mb-4 flex flex-col justify-between gap-2 border-b border-[#e4eaec] pb-4 sm:flex-row sm:items-end">
                                    <div>
                                        <span className="font-sans text-xs text-slate-500">
                                            {donasi.nominal_refund > 0
                                                ? t(
                                                      'Donasi Bersih',
                                                      'Net Donation',
                                                  )
                                                : t(
                                                      'Total Nominal Donasi',
                                                      'Total Donation Amount',
                                                  )}
                                        </span>
                                        <p className="mt-0.5 font-poppins text-2xl font-bold break-words text-[#087f8c] sm:text-3xl">
                                            {formatRupiah(
                                                donasi.nominal_bersih,
                                            )}
                                        </p>
                                        {donasi.nominal_refund > 0 && (
                                            <div className="mt-2 space-y-1 text-xs text-slate-600">
                                                <p>
                                                    {t(
                                                        'Nominal awal',
                                                        'Original amount',
                                                    )}{' '}
                                                    {formatRupiah(
                                                        donasi.nominal,
                                                    )}
                                                </p>
                                                <p>
                                                    {t(
                                                        'Dikembalikan',
                                                        'Refunded',
                                                    )}{' '}
                                                    {formatRupiah(
                                                        donasi.nominal_refund,
                                                    )}
                                                </p>
                                            </div>
                                        )}
                                    </div>
                                    <span className="font-sans text-xs text-slate-500">
                                        {donasi.jenis_donasi}
                                    </span>
                                </div>

                                <dl className="divide-y divide-slate-100 text-xs sm:text-sm">
                                    <div className="flex flex-col gap-0.5 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                                        <dt className="text-slate-500">
                                            {t(
                                                'Kode Donasi / Invoice',
                                                'Donation / Invoice Code',
                                            )}
                                        </dt>
                                        <dd className="font-mono font-bold break-all text-[#1d2b2d] sm:text-right">
                                            {donasi.kode_donasi}
                                        </dd>
                                    </div>
                                    <div className="flex flex-col gap-0.5 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                                        <dt className="text-slate-500">
                                            {t('Nama Donatur', 'Donor Name')}
                                        </dt>
                                        <dd className="font-semibold text-[#1d2b2d] sm:text-right">
                                            {donasi.nama_donatur}
                                        </dd>
                                    </div>
                                    {donasi.email_masked && (
                                        <div className="flex flex-col gap-0.5 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                                            <dt className="text-slate-500">
                                                {t(
                                                    'Email Penerima Invoice',
                                                    'Invoice Recipient Email',
                                                )}
                                            </dt>
                                            <dd className="font-mono break-all text-slate-700 sm:text-right">
                                                {donasi.email_masked}
                                            </dd>
                                        </div>
                                    )}
                                    <div className="flex flex-col gap-0.5 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                                        <dt className="text-slate-500">
                                            {t(
                                                'Tanggal Pengajuan',
                                                'Submission Date',
                                            )}
                                        </dt>
                                        <dd className="text-slate-700 sm:text-right">
                                            {formatDateTime(
                                                donasi.created_at_iso,
                                                lang,
                                            )}
                                        </dd>
                                    </div>
                                    {isVerified && (
                                        <>
                                            <div className="flex flex-col gap-0.5 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                                                <dt className="text-slate-500">
                                                    {t(
                                                        'Waktu Pembayaran',
                                                        'Payment Timestamp',
                                                    )}
                                                </dt>
                                                <dd className="font-semibold text-emerald-700 sm:text-right">
                                                    {formatDateTime(
                                                        donasi.paid_at_iso,
                                                        lang,
                                                    )}
                                                </dd>
                                            </div>
                                            <div className="flex flex-col gap-0.5 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                                                <dt className="text-slate-500">
                                                    {t(
                                                        'Metode Pembayaran',
                                                        'Payment Method',
                                                    )}
                                                </dt>
                                                <dd className="font-semibold text-[#1d2b2d] sm:text-right">
                                                    {donasi.metode_label}
                                                </dd>
                                            </div>
                                        </>
                                    )}
                                </dl>

                                {donasi.pesan_doa && (
                                    <div className="mt-4 rounded-xl border-l-4 border-[#14bace] bg-white p-4">
                                        <p className="font-poppins text-[11px] font-bold tracking-wider text-[#087f8c] uppercase">
                                            {t(
                                                'Pesan & Doa Donatur',
                                                'Donor Message & Prayer',
                                            )}
                                        </p>
                                        <p className="mt-1 font-sans text-xs leading-relaxed text-slate-600 italic sm:text-sm">
                                            "{donasi.pesan_doa}"
                                        </p>
                                    </div>
                                )}
                            </div>

                            {isPending && checkoutClosed && (
                                <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-900 sm:text-sm print:hidden">
                                    {t(
                                        'Waktu bayar telah habis. Status akhir pembayaran masih dikonfirmasi oleh Midtrans.',
                                        'The payment window has ended. Midtrans is still confirming the final status.',
                                    )}
                                </div>
                            )}

                            {(isCancelled || isDeclined) && (
                                <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed text-slate-600 sm:text-sm print:hidden">
                                    {(!latestStatus &&
                                        donasi.catatan_verifikasi) ||
                                        (isDeclined
                                            ? t(
                                                  'Pembayaran ditolak. Silakan coba lagi dengan pengajuan baru.',
                                                  'Payment was declined. Please start a new donation to try again.',
                                              )
                                            : t(
                                                  'Batas waktu pembayaran untuk transaksi ini telah berakhir atau dibatalkan. Silakan buat pengajuan donasi baru apabila Anda masih ingin berdonasi.',
                                                  'The payment window for this transaction has expired or been cancelled. Please start a new donation if you still wish to contribute.',
                                              ))}
                                </div>
                            )}

                            <div className="mt-5 rounded-2xl border border-[#cbebf0] bg-[#f7fcfd] p-4 text-xs leading-relaxed text-slate-600 sm:text-sm print:hidden">
                                {t(
                                    'Tautan ini berlaku hingga',
                                    'This link expires on',
                                )}{' '}
                                <strong>
                                    {formatDateTime(
                                        donasi.link_expires_at_iso,
                                        lang,
                                    )}
                                </strong>
                                .{' '}
                                {isPending &&
                                    t(
                                        'Batas pembayaran tetap mengikuti Midtrans. ',
                                        'The payment deadline is set by Midtrans. ',
                                    )}
                                {donasi.email_masked
                                    ? t(
                                          'Jangan bagikan tautan ini.',
                                          'Keep this link private.',
                                      )
                                    : t(
                                          'Anda tidak mencantumkan email. Cetak atau simpan invoice sebelum tautan kedaluwarsa.',
                                          'No email was provided. Print or save the invoice before the link expires.',
                                      )}
                            </div>

                            {/* Tombol Aksi */}
                            <div className="mt-6 flex flex-col gap-3 md:flex-row md:items-center md:justify-between print:hidden">
                                <Link
                                    href="/donasi"
                                    prefetch={false}
                                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#e4eaec] bg-white px-5 py-3 font-poppins text-xs font-semibold text-slate-700 transition hover:border-[#14bace] hover:text-[#087f8c] sm:text-sm"
                                >
                                    <ArrowLeft className="size-4" />
                                    <span>
                                        {t(
                                            'Kembali ke Halaman Donasi',
                                            'Back to Donation Page',
                                        )}
                                    </span>
                                </Link>

                                <div className="flex flex-col gap-3 sm:flex-row">
                                    {isPending && (
                                        <>
                                            <button
                                                type="button"
                                                onClick={handleCheckStatus}
                                                disabled={isCheckingStatus}
                                                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#14bace] bg-white px-5 py-3 font-poppins text-xs font-semibold text-[#087f8c] transition hover:bg-[#e8f8fa] disabled:opacity-60 sm:text-sm"
                                            >
                                                {isCheckingStatus ? (
                                                    <Loader2 className="size-4 animate-spin" />
                                                ) : (
                                                    <RefreshCw className="size-4" />
                                                )}
                                                <span>
                                                    {t(
                                                        'Cek Status Pembayaran',
                                                        'Check Payment Status',
                                                    )}
                                                </span>
                                            </button>

                                            {canResume && !checkoutClosed && (
                                                <button
                                                    type="button"
                                                    onClick={
                                                        handleResumePayment
                                                    }
                                                    disabled={isOpeningSnap}
                                                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#14bace] px-6 py-3 font-poppins text-xs font-bold text-white shadow-sm transition hover:bg-[#087f8c] disabled:opacity-60 sm:text-sm"
                                                >
                                                    {isOpeningSnap ? (
                                                        <Loader2 className="size-4 animate-spin" />
                                                    ) : (
                                                        <CreditCard className="size-4" />
                                                    )}
                                                    <span>
                                                        {t(
                                                            'Lanjutkan Pembayaran',
                                                            'Resume Payment',
                                                        )}
                                                    </span>
                                                </button>
                                            )}
                                        </>
                                    )}

                                    {(isPending || isVerified) && (
                                        <button
                                            type="button"
                                            onClick={handleCopyInvoiceLink}
                                            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#e4eaec] bg-white px-5 py-3 font-poppins text-xs font-semibold text-slate-700 transition hover:border-[#14bace] hover:text-[#087f8c] sm:text-sm"
                                        >
                                            {copiedLink ? (
                                                <Check className="size-4 text-emerald-600" />
                                            ) : (
                                                <Link2 className="size-4" />
                                            )}
                                            <span>
                                                {copiedLink
                                                    ? t(
                                                          'Tautan Disalin',
                                                          'Link Copied',
                                                      )
                                                    : t(
                                                          'Salin Link Invoice',
                                                          'Copy Invoice Link',
                                                      )}
                                            </span>
                                        </button>
                                    )}

                                    {isVerified && (
                                        <button
                                            type="button"
                                            onClick={() => window.print()}
                                            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#14bace] px-6 py-3 font-poppins text-xs font-bold text-white shadow-sm transition hover:bg-[#087f8c] sm:text-sm"
                                        >
                                            <Printer className="size-4" />
                                            <span>
                                                {t(
                                                    'Cetak / Simpan PDF',
                                                    'Print / Save PDF',
                                                )}
                                            </span>
                                        </button>
                                    )}

                                    {(isCancelled || isDeclined) && (
                                        <Link
                                            href="/donasi"
                                            prefetch={false}
                                            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#14bace] px-6 py-3 font-poppins text-xs font-bold text-white shadow-sm transition hover:bg-[#087f8c] sm:text-sm"
                                        >
                                            <Heart className="size-4" />
                                            <span>
                                                {t(
                                                    'Buat Donasi Baru',
                                                    'Make New Donation',
                                                )}
                                            </span>
                                        </Link>
                                    )}
                                </div>
                            </div>

                            {/* Footer Catatan Sah */}
                            <div className="mt-8 flex items-start gap-2.5 border-t border-slate-100 pt-5 text-[11px] text-slate-500 sm:text-xs print:hidden">
                                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-[#087f8c]" />
                                <p className="leading-relaxed">
                                    {t(
                                        'Dokumen ini diterbitkan secara elektronik oleh sistem Yayasan Geliyat Mahdiesa Nahate (Jl. Kampung Baru Rt.02/05 No.42, Cigending, Kec. Ujungberung, Kota Bandung 40611) dan sah tanpa tanda tangan basah.',
                                        'This document is electronically issued by Yayasan Geliyat Mahdiesa Nahate (Jl. Kampung Baru Rt.02/05 No.42, Cigending, Ujungberung, Bandung City 40611) and is valid without a wet signature.',
                                    )}
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            </section>
        </PublicLayout>
    );
}
