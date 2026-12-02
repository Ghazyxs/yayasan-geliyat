import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, Pencil } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { AnakProfileCard } from '@/components/admin/anak-profile-card';
import { Button } from '@/components/ui/button';
import { type AnakYatimItem, formatTanggalIndo, hitungUsia } from './types';

interface ShowPageProps {
    anak: AnakYatimItem;
}

export default function AnakYatimShow({ anak }: ShowPageProps) {
    const [sensitiveData, setSensitiveData] = useState<{
        nik: string | null;
        no_kk: string | null;
        alamat_detail: string | null;
    } | null>(null);
    const [isLoadingSensitive, setIsLoadingSensitive] = useState(false);

    const handleToggleSensitiveDetail = async () => {
        if (sensitiveData) {
            setSensitiveData(null);
            return;
        }

        setIsLoadingSensitive(true);
        try {
            const res = await fetch(`/admin/anak-yatim/${anak.id}/sensitive`, {
                headers: { Accept: 'application/json' },
            });
            if (!res.ok) {
                throw new Error('Forbidden');
            }
            const json = await res.json();
            setSensitiveData({
                nik: json.data?.nik || null,
                no_kk: json.data?.no_kk || null,
                alamat_detail: json.data?.alamat_detail || null,
            });
        } catch {
            toast.error('Akses ke data sensitif ditolak.');
        } finally {
            setIsLoadingSensitive(false);
        }
    };

    const usia = hitungUsia(anak.tanggal_lahir);

    return (
        <>
            <Head title={`Detail Anak - ${anak.nama_lengkap}`} />
            <div className="flex min-h-screen flex-col gap-6 bg-[#f8fafb] p-4 font-poppins text-slate-800 sm:p-6 lg:p-8">
                {/* Header */}
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-slate-800 sm:text-3xl">
                        Detail Anak
                    </h1>
                    <p className="mt-1 text-sm text-slate-500">
                        Profil pendampingan anak binaan • Data privat dan
                        terenkripsi.
                    </p>

                    <div className="mt-4 flex flex-wrap items-center gap-2.5">
                        <Link
                            href="/admin/anak-yatim"
                            className="inline-flex items-center gap-2 rounded-lg border border-[#e4eaec] bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
                        >
                            <ArrowLeft className="size-3.5" />
                            <span>Kembali ke daftar</span>
                        </Link>

                        {anak.can_update && (
                            <Link
                                href={`/admin/anak-yatim/${anak.id}/edit`}
                                className="inline-flex items-center gap-2 rounded-lg bg-[#14bace] px-4 py-2 text-xs font-semibold text-white shadow-2xs transition hover:bg-[#0fa0ae]"
                            >
                                <Pencil className="size-3.5" />
                                <span>Edit data anak</span>
                            </Link>
                        )}
                    </div>
                </div>

                {/* 2-Column Profile & Detail Cards */}
                <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
                    <div className="lg:sticky lg:top-6 lg:col-span-4">
                        <AnakProfileCard
                            namaLengkap={anak.nama_lengkap}
                            statusSantunan={anak.status_santunan}
                            jenjang={anak.jenjang}
                            kelurahan={anak.kelurahan}
                            photoUrl={anak.dokumen?.foto_anak?.url ?? null}
                            isPdfPhoto={
                                anak.dokumen?.foto_anak?.is_pdf ?? false
                            }
                            createdAt={anak.created_at ?? null}
                            pembuatName={anak.pembuat?.name ?? null}
                        />
                    </div>

                    <div className="space-y-5 lg:col-span-8">
                        {/* Card 1: Identitas Dasar */}
                        <section className="rounded-2xl border border-[#e4eaec] bg-white p-6 shadow-2xs">
                            <h2 className="text-sm font-bold text-slate-800">
                                Identitas dasar
                            </h2>
                            <div className="mt-4 grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
                                <div>
                                    <span className="block text-xs text-slate-400">
                                        Nama lengkap
                                    </span>
                                    <span className="mt-0.5 block text-sm font-semibold text-slate-800">
                                        {anak.nama_lengkap}
                                    </span>
                                </div>

                                <div>
                                    <span className="block text-xs text-slate-400">
                                        Anak ke-
                                    </span>
                                    <span className="mt-0.5 block text-sm font-semibold text-slate-800">
                                        {anak.anak_ke
                                            ? `Anak ke-${anak.anak_ke}`
                                            : '-'}
                                    </span>
                                </div>

                                <div>
                                    <span className="block text-xs text-slate-400">
                                        Tempat lahir
                                    </span>
                                    <span className="mt-0.5 block text-sm font-semibold text-slate-800">
                                        {anak.tempat_lahir || '-'}
                                    </span>
                                </div>

                                <div>
                                    <span className="block text-xs text-slate-400">
                                        Tanggal lahir
                                    </span>
                                    <span className="mt-0.5 block text-sm font-semibold text-slate-800">
                                        {formatTanggalIndo(anak.tanggal_lahir)}
                                        {usia ? ` (${usia})` : ''}
                                    </span>
                                </div>

                                <div>
                                    <span className="block text-xs text-slate-400">
                                        Jenis kelamin
                                    </span>
                                    <span className="mt-0.5 block text-sm font-semibold text-slate-800">
                                        {anak.jenis_kelamin === 'L'
                                            ? 'Laki-laki (L)'
                                            : 'Perempuan (P)'}
                                    </span>
                                </div>

                                <div>
                                    <span className="block text-xs text-slate-400">
                                        Status penerima santunan
                                    </span>
                                    <span className="mt-0.5 block text-sm font-semibold text-slate-800">
                                        {anak.status_santunan === 'menerima'
                                            ? 'Menerima'
                                            : 'Menunggu'}
                                    </span>
                                </div>
                            </div>
                        </section>

                        {/* Card 2: Pendidikan, Keluarga & Domisili */}
                        <section className="rounded-2xl border border-[#e4eaec] bg-white p-6 shadow-2xs">
                            <h2 className="text-sm font-bold text-slate-800">
                                Pendidikan, keluarga & domisili
                            </h2>
                            <div className="mt-4 grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
                                <div>
                                    <span className="block text-xs text-slate-400">
                                        Jenjang pendidikan
                                    </span>
                                    <span className="mt-0.5 block text-sm font-semibold text-slate-800">
                                        {anak.jenjang}
                                    </span>
                                </div>

                                <div>
                                    <span className="block text-xs text-slate-400">
                                        Kelurahan domisili
                                    </span>
                                    <span className="mt-0.5 block text-sm font-semibold text-slate-800">
                                        Kel. {anak.kelurahan}
                                    </span>
                                </div>

                                <div>
                                    <span className="block text-xs text-slate-400">
                                        Nama ibu kandung
                                    </span>
                                    <span className="mt-0.5 block text-sm font-semibold text-slate-800">
                                        {anak.nama_ibu_kandung || '-'}
                                    </span>
                                </div>

                                <div>
                                    <span className="block text-xs text-slate-400">
                                        Nomor telepon
                                    </span>
                                    <span className="mt-0.5 block text-sm font-semibold text-slate-800">
                                        {anak.no_telepon || '-'}
                                    </span>
                                </div>

                                <div>
                                    <span className="block text-xs text-slate-400">
                                        Nama wali / pengasuh
                                    </span>
                                    <span className="mt-0.5 block text-sm font-semibold text-slate-800">
                                        {anak.nama_wali}
                                    </span>
                                </div>

                                <div>
                                    <span className="block text-xs text-slate-400">
                                        No. telepon / WhatsApp wali
                                    </span>
                                    <span className="mt-0.5 block text-sm font-semibold text-slate-800">
                                        {anak.no_telepon_wali || '-'}
                                    </span>
                                </div>
                            </div>
                        </section>

                        {/* Card 3: Data Kependudukan Terenkripsi (UU PDP) */}
                        <section className="rounded-2xl border border-[#cbebf0] bg-white p-4 shadow-2xs sm:p-6">
                            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                                <h2 className="text-sm font-bold text-[#087f8c]">
                                    Data kependudukan terenkripsi (UU PDP)
                                </h2>

                                {anak.can_view_sensitive ? (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        disabled={isLoadingSensitive}
                                        onClick={handleToggleSensitiveDetail}
                                        className="h-auto min-h-8 w-fit border border-[#cbebf0] bg-[#f7fcfd] py-1.5 text-left text-xs font-semibold whitespace-normal text-[#087f8c] shadow-none hover:bg-[#e8f8fa]"
                                    >
                                        {isLoadingSensitive
                                            ? 'Memuat...'
                                            : sensitiveData
                                              ? 'Sembunyikan'
                                              : 'Tampilkan NIK, KK & Alamat'}
                                    </Button>
                                ) : (
                                    <span className="w-fit rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800">
                                        Akses Terbatas
                                    </span>
                                )}
                            </div>

                            {sensitiveData ? (
                                <div className="mt-4 grid grid-cols-1 gap-x-6 gap-y-4 border-t border-[#f0f4f5] pt-4 sm:grid-cols-2">
                                    <div>
                                        <span className="block text-xs text-slate-400">
                                            NIK (Terdekripsi)
                                        </span>
                                        <span className="mt-0.5 block font-mono text-sm font-semibold text-slate-800">
                                            {sensitiveData.nik || 'Belum diisi'}
                                        </span>
                                    </div>
                                    <div>
                                        <span className="block text-xs text-slate-400">
                                            Nomor KK (Terdekripsi)
                                        </span>
                                        <span className="mt-0.5 block font-mono text-sm font-semibold text-slate-800">
                                            {sensitiveData.no_kk ||
                                                'Belum diisi'}
                                        </span>
                                    </div>
                                    <div className="sm:col-span-2">
                                        <span className="block text-xs text-slate-400">
                                            Alamat rumah lengkap
                                        </span>
                                        <span className="mt-0.5 block text-sm font-semibold text-slate-800">
                                            {sensitiveData.alamat_detail ||
                                                'Belum diisi'}
                                        </span>
                                    </div>
                                </div>
                            ) : (
                                <p className="mt-3 text-xs leading-relaxed text-slate-500">
                                    {anak.can_view_sensitive
                                        ? 'NIK, Nomor KK, dan alamat lengkap disembunyikan secara default. Klik tombol di kanan atas untuk mendekripsi.'
                                        : 'Sesuai prinsip minimisasi data UU PDP, rincian NIK, Nomor KK, dan alamat rumah hanya dapat dibuka oleh Super Admin dan admin yang berwenang.'}
                                </p>
                            )}
                        </section>

                        {/* Card 4: Dokumen & Foto Pendukung */}
                        <section className="rounded-2xl border border-[#e4eaec] bg-white p-4 shadow-2xs sm:p-6">
                            <h2 className="text-sm font-bold text-slate-800">
                                Dokumen & foto pendukung
                            </h2>
                            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                                {[
                                    {
                                        label: 'Foto Anak',
                                        meta: anak.dokumen?.foto_anak,
                                    },
                                    {
                                        label: 'Foto KK',
                                        meta: anak.dokumen?.foto_kk,
                                    },
                                    {
                                        label: 'Foto Akta Kelahiran',
                                        meta: anak.dokumen?.foto_akta_kelahiran,
                                    },
                                    {
                                        label: 'Foto Akta Kematian Ayah',
                                        meta: anak.dokumen
                                            ?.foto_akta_kematian_ayah,
                                    },
                                ].map((doc) => (
                                    <div
                                        key={doc.label}
                                        className="flex items-center justify-between gap-2 rounded-xl border border-[#e4eaec] bg-[#fbfcfc] px-4 py-3 text-xs"
                                    >
                                        <span className="min-w-0 font-medium text-slate-700">
                                            {doc.label}
                                        </span>
                                        {doc.meta?.exists ? (
                                            doc.meta.url ? (
                                                <a
                                                    href={doc.meta.url}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="shrink-0 font-semibold text-[#087f8c] underline hover:text-[#14bace]"
                                                >
                                                    Lihat Berkas
                                                </a>
                                            ) : (
                                                <span className="text-[11px] font-medium text-amber-700">
                                                    Terbatas
                                                </span>
                                            )
                                        ) : (
                                            <span className="text-[11px] text-slate-400">
                                                Belum ada
                                            </span>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </section>
                    </div>
                </div>
            </div>
        </>
    );
}

AnakYatimShow.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: '/dashboard' },
        { title: 'Pengelolaan Anak Yatim', href: '/admin/anak-yatim' },
        { title: 'Detail Anak', href: '#' },
    ],
};
