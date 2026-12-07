import { useState } from 'react';
import { Head } from '@inertiajs/react';
import { Calendar, Download, Eye, FileText } from 'lucide-react';
import { PdfCoverThumbnail } from '@/components/pdf-cover-thumbnail';
import { HeroWatermark } from '@/components/public/page-decorations';
import PublicLayout from '@/layouts/public-layout';
import { useLanguage } from '@/hooks/use-language';

interface LaporanTahunanDoc {
    id: number;
    tahun: number;
    judul: string;
    ringkasan: string | null;
    tanggal_penerbitan: string;
    file_name: string | null;
    file_size: string | null;
    preview_url: string;
    download_url: string;
}

interface LaporanTahunanProps {
    availableYears: number[];
    laporanList: LaporanTahunanDoc[];
}

export default function LaporanTahunanPage({
    availableYears,
    laporanList,
}: LaporanTahunanProps) {
    const { t } = useLanguage();
    const [filterYear, setFilterYear] = useState<number | 'all'>('all');

    const filteredReports =
        filterYear === 'all'
            ? laporanList
            : laporanList.filter((doc) => doc.tahun === filterYear);

    return (
        <PublicLayout overlayHeader>
            <Head
                title={t(
                    'Laporan Kegiatan Tahunan - Yayasan Geliyat Mahdiesa Nahate',
                    'Annual Activity Report - Yayasan Geliyat Mahdiesa Nahate',
                )}
            />

            {/* Banner Header */}
            <div className="relative overflow-hidden border-b border-[#e4eaec] bg-gradient-to-r from-[#d1f6fa]/60 via-[#e8f8fa] to-[#f7fcfd] pt-24 pb-8 sm:pt-32 sm:pb-12">
                <HeroWatermark text={t('LAPORAN', 'REPORTS')} />
                <div className="relative z-10 mx-auto max-w-7xl px-4 text-center sm:px-6 lg:px-8">
                    <div className="mx-auto max-w-3xl">
                        <h1 className="font-poppins text-2xl font-extrabold tracking-tight text-[#1d2b2d] sm:text-3xl lg:text-4xl">
                            {t(
                                'Laporan Tahunan Yayasan Geliyat',
                                'Annual Report of Yayasan Geliyat',
                            )}
                        </h1>

                        <p className="mt-2.5 font-sans text-xs leading-relaxed text-slate-600 sm:mt-3 sm:text-base">
                            {t(
                                'Arsip dokumen resmi laporan tahunan Yayasan Geliyat Mahdiesa Nahate yang dapat diakses dan diunduh secara terbuka oleh masyarakat dan donatur.',
                                'Official archive of annual reports published by Yayasan Geliyat Mahdiesa Nahate, openly accessible for viewing and download.',
                            )}
                        </p>
                    </div>
                </div>
            </div>

            {/* Konten Arsip Dokumen Laporan */}
            <main className="bg-[#f8fafb] py-8 sm:py-14 lg:py-16">
                <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
                    {/* Filter Pilihan Tahun (hanya tampil jika sudah ada laporan) */}
                    {availableYears.length > 0 && (
                        <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-[#e4eaec] bg-white p-4 shadow-xs sm:mb-8 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                            <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 sm:text-sm">
                                <Calendar className="size-4 text-[#087f8c]" />
                                <span>
                                    {t(
                                        'Pilih Tahun Laporan:',
                                        'Select Report Year:',
                                    )}
                                </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => setFilterYear('all')}
                                    className={`rounded-xl px-3 py-1.5 font-poppins text-xs font-bold transition sm:px-4 sm:py-2 ${
                                        filterYear === 'all'
                                            ? 'bg-[#087f8c] text-white shadow-xs'
                                            : 'border border-[#e4eaec] bg-slate-50 text-slate-600 hover:bg-white hover:text-[#087f8c]'
                                    }`}
                                >
                                    {t('Semua Tahun', 'All Years')} (
                                    {laporanList.length})
                                </button>
                                {availableYears.map((year) => (
                                    <button
                                        key={year}
                                        type="button"
                                        onClick={() => setFilterYear(year)}
                                        className={`rounded-xl px-3 py-1.5 font-poppins text-xs font-bold transition sm:px-4 sm:py-2 ${
                                            filterYear === year
                                                ? 'bg-[#087f8c] text-white shadow-xs'
                                                : 'border border-[#e4eaec] bg-slate-50 text-slate-600 hover:bg-white hover:text-[#087f8c]'
                                        }`}
                                    >
                                        {t(`Tahun ${year}`, `Year ${year}`)}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Daftar Dokumen Laporan Resmi */}
                    {filteredReports.length > 0 ? (
                        <div className="space-y-5 sm:space-y-6">
                            {filteredReports.map((doc) => (
                                <article
                                    key={doc.id}
                                    className="group relative rounded-2xl border border-[#e4eaec] bg-white p-4 shadow-xs transition hover:border-[#14bace]/50 hover:shadow-md sm:rounded-3xl sm:p-6 lg:p-8"
                                >
                                    <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
                                        {/* Kolom Kiri: Sampul Halaman Depan & Informasi Dokumen */}
                                        <div className="flex min-w-0 items-start gap-4 sm:items-center sm:gap-5">
                                            <PdfCoverThumbnail
                                                src={doc.preview_url}
                                                href={doc.preview_url}
                                                title={doc.judul}
                                                hoverLabel={t(
                                                    'Lihat PDF',
                                                    'View PDF',
                                                )}
                                                className="w-24 shrink-0 sm:w-32 lg:w-36"
                                            />

                                            <div className="min-w-0 space-y-2">
                                                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                                                    <span className="rounded-full bg-[#e8f8fa] px-2.5 py-0.5 font-poppins text-[11px] font-bold text-[#087f8c]">
                                                        {t(
                                                            `Tahun ${doc.tahun}`,
                                                            `Year ${doc.tahun}`,
                                                        )}
                                                    </span>
                                                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-poppins text-[11px] font-medium text-slate-600">
                                                        {doc.file_size
                                                            ? `PDF • ${doc.file_size}`
                                                            : t(
                                                                  'Dokumen PDF',
                                                                  'PDF Document',
                                                              )}
                                                    </span>
                                                </div>

                                                <h2 className="font-poppins text-base font-bold text-slate-800 transition group-hover:text-[#087f8c] sm:text-xl">
                                                    {doc.judul}
                                                </h2>

                                                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-500">
                                                    <div className="flex items-center gap-1.5">
                                                        <Calendar className="size-3.5 shrink-0 text-slate-400" />
                                                        <span>
                                                            {t(
                                                                'Dipublikasikan:',
                                                                'Published:',
                                                            )}{' '}
                                                            {
                                                                doc.tanggal_penerbitan
                                                            }
                                                        </span>
                                                    </div>
                                                </div>

                                                {doc.ringkasan && (
                                                    <p className="line-clamp-3 pt-1 font-sans text-xs leading-relaxed text-slate-600 sm:text-sm">
                                                        {doc.ringkasan}
                                                    </p>
                                                )}
                                            </div>
                                        </div>

                                        {/* Kolom Kanan: Tombol Aksi PDF */}
                                        <div className="grid shrink-0 grid-cols-2 gap-2 sm:flex sm:flex-col sm:items-end sm:gap-2.5">
                                            <a
                                                href={doc.preview_url}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#087f8c] bg-white px-3 py-2.5 font-poppins text-xs font-bold text-[#087f8c] shadow-xs transition hover:bg-[#e8f8fa] active:scale-95 sm:w-36 sm:gap-2 sm:px-4"
                                            >
                                                <Eye className="size-4 shrink-0" />
                                                <span>
                                                    {t('Lihat PDF', 'View PDF')}
                                                </span>
                                            </a>

                                            <a
                                                href={doc.download_url}
                                                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#087f8c] px-3 py-2.5 font-poppins text-xs font-bold text-white shadow-xs transition hover:bg-[#066570] active:scale-95 sm:w-36 sm:gap-2 sm:px-4"
                                            >
                                                <Download className="size-4 shrink-0" />
                                                <span>
                                                    {t(
                                                        'Unduh PDF',
                                                        'Download PDF',
                                                    )}
                                                </span>
                                            </a>
                                        </div>
                                    </div>
                                </article>
                            ))}
                        </div>
                    ) : (
                        <div className="rounded-3xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center shadow-xs">
                            <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                                <FileText className="size-7" />
                            </div>
                            <h2 className="mt-4 font-poppins text-base font-bold text-slate-700 sm:text-lg">
                                {t(
                                    'Belum Ada Laporan Tahunan Dipublikasikan',
                                    'No Annual Reports Published Yet',
                                )}
                            </h2>
                            <p className="mx-auto mt-1.5 max-w-md font-sans text-xs leading-relaxed text-slate-500 sm:text-sm">
                                {t(
                                    'Dokumen laporan tahunan resmi Yayasan Geliyat Mahdiesa Nahate akan tersedia di halaman ini setelah diunggah oleh pengurus.',
                                    'Official annual report documents from Yayasan Geliyat Mahdiesa Nahate will appear here once uploaded by the foundation board.',
                                )}
                            </p>
                        </div>
                    )}
                </div>
            </main>
        </PublicLayout>
    );
}
