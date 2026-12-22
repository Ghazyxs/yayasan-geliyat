import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';
import { FormEvent, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { type DonasiItem, formatRupiah, getDonasiStatusBadge } from './types';

interface ShowDonasiProps {
    donasi: DonasiItem;
}

export default function DonasiShow({ donasi }: ShowDonasiProps) {
    const pageProps = usePage<{
        flash?: { success?: string | null; error?: string | null };
    }>().props;

    const [isVerifyOpen, setIsVerifyOpen] = useState(false);
    const [isCancelOpen, setIsCancelOpen] = useState(false);

    const verifyForm = useForm<{ catatan_verifikasi: string }>({
        catatan_verifikasi: '',
    });

    const cancelForm = useForm<{ catatan_verifikasi: string }>({
        catatan_verifikasi: '',
    });

    const badge = getDonasiStatusBadge(donasi);

    const handleVerifySubmit = (e: FormEvent) => {
        e.preventDefault();
        verifyForm.post(`/admin/donasi/${donasi.id}/verify`, {
            preserveScroll: true,
            onSuccess: () => {
                setIsVerifyOpen(false);
                verifyForm.reset();
            },
        });
    };

    const handleCancelSubmit = (e: FormEvent) => {
        e.preventDefault();
        cancelForm.post(`/admin/donasi/${donasi.id}/cancel`, {
            preserveScroll: true,
            onSuccess: () => {
                setIsCancelOpen(false);
                cancelForm.reset();
            },
        });
    };

    return (
        <>
            <Head title={`Detail Donasi - ${donasi.kode_donasi}`} />

            <div className="flex min-h-screen flex-col gap-6 bg-[#f8fafb] p-4 font-poppins text-slate-800 sm:p-6 lg:p-8">
                {/* Flash Notification Banner */}
                {pageProps.flash?.success && (
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/90 px-4 py-3 text-sm text-emerald-800 shadow-2xs">
                        {pageProps.flash.success}
                    </div>
                )}

                {pageProps.flash?.error && (
                    <div className="rounded-xl border border-rose-200 bg-rose-50/90 px-4 py-3 text-sm text-rose-800 shadow-2xs">
                        {pageProps.flash.error}
                    </div>
                )}

                {/* Header */}
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-slate-800 sm:text-3xl">
                        Rincian Transaksi Donasi
                    </h1>
                    <p className="mt-1 text-sm text-slate-500">
                        Kode {donasi.kode_donasi} • Dicatat pada{' '}
                        {donasi.created_at_formatted ?? '-'}
                    </p>

                    <div className="mt-4 flex flex-wrap items-center gap-2.5">
                        <Link
                            href="/admin/donasi"
                            className="inline-flex items-center gap-2 rounded-lg border border-[#e4eaec] bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
                        >
                            <ArrowLeft className="size-3.5" />
                            <span>Kembali ke daftar</span>
                        </Link>
                    </div>
                </div>

                {/* 2-Column Layout */}
                <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
                    {/* Left Summary Card */}
                    <aside className="rounded-2xl border border-[#e4eaec] bg-white p-6 shadow-2xs lg:sticky lg:top-6 lg:col-span-4">
                        <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-xs font-bold text-[#087f8c]">
                                {donasi.kode_donasi}
                            </span>
                        </div>

                        <div className="mt-3">
                            <span className="block text-xs text-slate-400">
                                {donasi.nominal_refund > 0
                                    ? 'Donasi Bersih'
                                    : 'Nominal Donasi'}
                            </span>
                            <p className="mt-1 text-2xl font-bold text-slate-800">
                                {formatRupiah(donasi.nominal_bersih)}
                            </p>
                            {donasi.nominal_refund > 0 && (
                                <div className="mt-2 space-y-1 text-xs text-slate-600">
                                    <p>
                                        Nominal awal{' '}
                                        {formatRupiah(donasi.nominal)}
                                    </p>
                                    <p>
                                        Dikembalikan{' '}
                                        {formatRupiah(donasi.nominal_refund)}
                                    </p>
                                </div>
                            )}
                        </div>

                        <div className="mt-3">
                            <span
                                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${badge.className}`}
                            >
                                {badge.label}
                            </span>
                        </div>

                        <div className="mt-5 space-y-3 border-t border-[#f0f4f5] pt-4 text-xs">
                            <div>
                                <span className="block text-slate-400">
                                    Jalur Pembayaran
                                </span>
                                <span className="mt-0.5 block font-semibold text-[#087f8c]">
                                    {donasi.metode_pembayaran === 'midtrans'
                                        ? `Midtrans (${donasi.midtrans_payment_type?.toUpperCase().replace(/_/g, ' ') || 'Snap Online'})`
                                        : donasi.rekening_tujuan ||
                                          'Donasi Manual'}
                                </span>
                            </div>

                            {donasi.verifikator && (
                                <div>
                                    <span className="block text-slate-400">
                                        Diverifikasi / Diproses Oleh
                                    </span>
                                    <span className="mt-0.5 block font-semibold text-slate-800">
                                        {donasi.verifikator.name}
                                    </span>
                                    {donasi.verified_at_formatted && (
                                        <span className="block text-[11px] text-slate-400">
                                            {donasi.verified_at_formatted}
                                        </span>
                                    )}
                                </div>
                            )}
                        </div>

                        {(donasi.can_verify &&
                            donasi.status_verifikasi === 'menunggu') ||
                        (donasi.can_cancel &&
                            donasi.status_verifikasi === 'terverifikasi') ? (
                            <div className="mt-5 flex flex-col gap-2 border-t border-[#f0f4f5] pt-4">
                                {donasi.can_verify &&
                                    donasi.status_verifikasi === 'menunggu' && (
                                        <Button
                                            type="button"
                                            onClick={() => {
                                                verifyForm.reset();
                                                verifyForm.clearErrors();
                                                setIsVerifyOpen(true);
                                            }}
                                            className="w-full bg-[#14bace] text-xs font-semibold text-white shadow-none hover:bg-[#0fa0ae]"
                                        >
                                            Verifikasi Donasi
                                        </Button>
                                    )}

                                {donasi.can_cancel &&
                                    donasi.status_verifikasi ===
                                        'terverifikasi' && (
                                        <Button
                                            type="button"
                                            variant="outline"
                                            onClick={() => {
                                                cancelForm.reset();
                                                cancelForm.clearErrors();
                                                setIsCancelOpen(true);
                                            }}
                                            className="w-full border-amber-200 bg-amber-50/70 text-xs font-medium text-amber-800 shadow-none hover:bg-amber-100"
                                        >
                                            Batalkan Donasi
                                        </Button>
                                    )}
                            </div>
                        ) : null}
                    </aside>

                    {/* Right Detail Cards */}
                    <div className="space-y-5 lg:col-span-8">
                        <section className="rounded-2xl border border-[#e4eaec] bg-white p-6 shadow-2xs">
                            <h2 className="text-sm font-bold text-slate-800">
                                Informasi Donatur & Pembayaran
                            </h2>
                            <div className="mt-4 grid grid-cols-1 gap-x-6 gap-y-4 text-xs sm:grid-cols-2">
                                <div>
                                    <span className="text-slate-400">
                                        Nama Donatur
                                    </span>
                                    <p className="mt-0.5 text-sm font-semibold text-slate-800">
                                        {donasi.nama_donatur}
                                    </p>
                                </div>

                                <div>
                                    <span className="text-slate-400">
                                        Kontak Donatur
                                    </span>
                                    <p className="mt-0.5 text-sm font-semibold break-all text-slate-800">
                                        {donasi.email_donatur ||
                                            donasi.no_whatsapp ||
                                            '-'}
                                    </p>
                                    {donasi.email_donatur &&
                                        donasi.no_whatsapp && (
                                            <p className="mt-0.5 text-[11px] text-slate-500">
                                                WhatsApp: {donasi.no_whatsapp}
                                            </p>
                                        )}
                                </div>

                                {donasi.midtrans_transaction_id && (
                                    <div>
                                        <span className="text-slate-400">
                                            ID Transaksi Midtrans
                                        </span>
                                        <p className="mt-0.5 font-mono text-xs font-semibold break-all text-slate-800">
                                            {donasi.midtrans_transaction_id}
                                        </p>
                                    </div>
                                )}

                                {donasi.paid_at && (
                                    <div>
                                        <span className="text-slate-400">
                                            Waktu Pelunasan
                                        </span>
                                        <p className="mt-0.5 font-semibold text-emerald-700">
                                            {donasi.paid_at}
                                        </p>
                                    </div>
                                )}

                                {donasi.pesan_doa && (
                                    <div className="sm:col-span-2">
                                        <span className="text-slate-400">
                                            Pesan / Doa Donatur
                                        </span>
                                        <p className="mt-1 rounded-xl border border-[#e4eaec] bg-[#fbfcfc] p-3.5 leading-relaxed text-slate-700">
                                            {donasi.pesan_doa}
                                        </p>
                                    </div>
                                )}
                            </div>
                        </section>

                        {donasi.anak_yatim && (
                            <section className="rounded-2xl border border-[#cbebf0] bg-[#f7fcfd] p-6 shadow-2xs">
                                <h2 className="text-sm font-bold text-[#087f8c]">
                                    Alokasi Anak Binaan Tujuan
                                </h2>
                                <div className="mt-3 grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
                                    <div>
                                        <span className="text-slate-400">
                                            Nama Lengkap
                                        </span>
                                        <p className="mt-0.5 text-sm font-semibold text-slate-800">
                                            {donasi.anak_yatim.nama_lengkap}
                                        </p>
                                    </div>
                                    <div>
                                        <span className="text-slate-400">
                                            Jenjang & Kelurahan
                                        </span>
                                        <p className="mt-0.5 text-sm font-medium text-slate-700">
                                            {donasi.anak_yatim.jenjang} • Kel.{' '}
                                            {donasi.anak_yatim.kelurahan}
                                        </p>
                                    </div>
                                </div>
                            </section>
                        )}

                        {donasi.has_bukti_transfer &&
                            donasi.bukti_transfer_url && (
                                <section className="rounded-2xl border border-[#e4eaec] bg-white p-6 shadow-2xs">
                                    <div className="mb-3 flex items-center justify-between gap-2">
                                        <h2 className="text-sm font-bold text-slate-800">
                                            Lampiran Bukti Transfer
                                        </h2>
                                        <a
                                            href={donasi.bukti_transfer_url}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="shrink-0 text-xs font-semibold text-[#087f8c] underline hover:text-[#14bace]"
                                        >
                                            Buka di Tab Baru
                                        </a>
                                    </div>
                                    {!donasi.bukti_transfer_is_pdf && (
                                        <img
                                            src={donasi.bukti_transfer_url}
                                            alt="Bukti Transfer"
                                            className="max-h-80 w-full rounded-xl border border-[#e4eaec] object-contain"
                                        />
                                    )}
                                </section>
                            )}

                        {(donasi.transaksi || donasi.catatan_verifikasi) && (
                            <section className="rounded-2xl border border-[#e4eaec] bg-white p-6 shadow-2xs">
                                <h2 className="text-sm font-bold text-slate-800">
                                    Riwayat Verifikasi
                                </h2>
                                <div className="mt-4 grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
                                    {donasi.transaksi && (
                                        <div>
                                            <span className="text-slate-400">
                                                Referensi Kas Lama
                                            </span>
                                            <div className="mt-1 flex items-center gap-2">
                                                <span className="font-mono text-sm font-bold text-slate-800">
                                                    {
                                                        donasi.transaksi
                                                            .kode_transaksi
                                                    }
                                                </span>
                                                <span
                                                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                                                        donasi.transaksi
                                                            .status_transaksi ===
                                                        'valid'
                                                            ? 'bg-emerald-100 text-emerald-800'
                                                            : 'bg-slate-200 text-slate-700'
                                                    }`}
                                                >
                                                    {
                                                        donasi.transaksi
                                                            .status_transaksi
                                                    }
                                                </span>
                                            </div>
                                        </div>
                                    )}

                                    {donasi.catatan_verifikasi && (
                                        <div className="sm:col-span-2">
                                            <span className="text-slate-400">
                                                Catatan Verifikasi / Audit
                                            </span>
                                            <p className="mt-1 rounded-xl border border-[#e4eaec] bg-[#fbfcfc] p-3.5 text-slate-700">
                                                {donasi.catatan_verifikasi}
                                            </p>
                                        </div>
                                    )}
                                </div>
                            </section>
                        )}
                    </div>
                </div>
            </div>

            {/* MODAL KONFIRMASI VERIFIKASI DONASI */}
            <Dialog open={isVerifyOpen} onOpenChange={setIsVerifyOpen}>
                <DialogContent className="max-h-[90vh] overflow-y-auto border-[#e4eaec] bg-white font-poppins text-slate-800 sm:max-w-md">
                    <form onSubmit={handleVerifySubmit}>
                        <DialogHeader>
                            <DialogTitle className="text-base font-bold text-slate-800">
                                Verifikasi Penerimaan Donasi
                            </DialogTitle>
                            <DialogDescription className="text-xs text-slate-500">
                                Pastikan dana telah diterima yayasan sebelum
                                memverifikasi penerimaan donasi.
                            </DialogDescription>
                        </DialogHeader>

                        <div className="my-4 space-y-3 text-xs">
                            <div className="rounded-xl border border-[#cbebf0] bg-[#f7fcfd] p-3.5">
                                <div className="flex justify-between">
                                    <span className="text-slate-500">
                                        Kode Donasi:
                                    </span>
                                    <span className="font-mono font-bold text-slate-800">
                                        {donasi.kode_donasi}
                                    </span>
                                </div>
                                <div className="mt-1.5 flex justify-between">
                                    <span className="text-slate-500">
                                        Donatur:
                                    </span>
                                    <span className="font-semibold text-slate-800">
                                        {donasi.nama_donatur}
                                    </span>
                                </div>
                                <div className="mt-1.5 flex justify-between border-t border-[#cbebf0] pt-1.5">
                                    <span className="font-medium text-slate-600">
                                        Nominal Donasi:
                                    </span>
                                    <span className="text-sm font-bold text-emerald-700">
                                        {formatRupiah(donasi.nominal)}
                                    </span>
                                </div>
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-medium text-slate-700">
                                    Catatan Verifikasi (Opsional)
                                </label>
                                <textarea
                                    rows={2}
                                    value={verifyForm.data.catatan_verifikasi}
                                    onChange={(e) =>
                                        verifyForm.setData(
                                            'catatan_verifikasi',
                                            e.target.value,
                                        )
                                    }
                                    placeholder="Contoh: Dana diterima sesuai catatan bendahara..."
                                    className="w-full rounded-lg border border-[#e4eaec] bg-white px-3 py-2 text-xs text-slate-800 focus:border-[#14bace] focus:ring-2 focus:ring-[#14bace]/20 focus:outline-hidden"
                                />
                            </div>
                        </div>

                        <DialogFooter className="gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setIsVerifyOpen(false)}
                                className="border-[#e4eaec] bg-white text-xs font-medium text-slate-600 shadow-none hover:bg-slate-50"
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                disabled={verifyForm.processing}
                                className="bg-[#14bace] text-xs font-semibold text-white shadow-none hover:bg-[#0fa0ae]"
                            >
                                {verifyForm.processing
                                    ? 'Memproses...'
                                    : 'Ya, Verifikasi Sekarang'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* MODAL BATALKAN DONASI TERVERIFIKASI (SUPER ADMIN) */}
            <Dialog open={isCancelOpen} onOpenChange={setIsCancelOpen}>
                <DialogContent className="max-h-[90vh] overflow-y-auto border-[#e4eaec] bg-white font-poppins text-slate-800 sm:max-w-md">
                    <form onSubmit={handleCancelSubmit}>
                        <DialogHeader>
                            <DialogTitle className="text-base font-bold text-slate-800">
                                Batalkan Donasi Terverifikasi
                            </DialogTitle>
                            <DialogDescription className="text-xs text-slate-500">
                                Donasi akan berstatus Dibatalkan dan dikeluarkan
                                dari total donasi terverifikasi.
                            </DialogDescription>
                        </DialogHeader>

                        <div className="my-4 space-y-3 text-xs">
                            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-amber-900">
                                <p className="font-semibold">
                                    {donasi.kode_donasi} —{' '}
                                    {formatRupiah(donasi.nominal)}
                                </p>
                                <p className="mt-0.5 text-[11px] text-amber-800">
                                    Donatur: {donasi.nama_donatur}
                                </p>
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-medium text-slate-700">
                                    Alasan Pembatalan / Audit{' '}
                                    <span className="text-rose-500">*</span>
                                </label>
                                <textarea
                                    rows={3}
                                    required
                                    value={cancelForm.data.catatan_verifikasi}
                                    onChange={(e) =>
                                        cancelForm.setData(
                                            'catatan_verifikasi',
                                            e.target.value,
                                        )
                                    }
                                    placeholder="Tuliskan alasan pembatalan untuk riwayat donasi..."
                                    className="w-full rounded-lg border border-[#e4eaec] bg-white px-3 py-2 text-xs text-slate-800 focus:border-[#14bace] focus:ring-2 focus:ring-[#14bace]/20 focus:outline-hidden"
                                />
                                {cancelForm.errors.catatan_verifikasi && (
                                    <p className="mt-1 text-xs text-rose-600">
                                        {cancelForm.errors.catatan_verifikasi}
                                    </p>
                                )}
                            </div>
                        </div>

                        <DialogFooter className="gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setIsCancelOpen(false)}
                                className="border-[#e4eaec] bg-white text-xs font-medium text-slate-600 shadow-none hover:bg-slate-50"
                            >
                                Kembali
                            </Button>
                            <Button
                                type="submit"
                                disabled={cancelForm.processing}
                                className="bg-rose-600 text-xs font-medium text-white shadow-none hover:bg-rose-700"
                            >
                                {cancelForm.processing
                                    ? 'Memproses...'
                                    : 'Batalkan Donasi'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}

DonasiShow.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: '/dashboard' },
        { title: 'Pengelolaan Donasi', href: '/admin/donasi' },
        { title: 'Detail Donasi', href: '#' },
    ],
};
