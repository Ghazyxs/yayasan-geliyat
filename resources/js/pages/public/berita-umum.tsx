import { useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import { ArrowRight, Calendar, Newspaper, Search } from 'lucide-react';
import { HeroWatermark } from '@/components/public/page-decorations';
import { ProtectedImage } from '@/components/public/protected-image';
import PublicLayout from '@/layouts/public-layout';
import { useLanguage } from '@/hooks/use-language';

export interface BeritaUmumItem {
    id: number;
    judul: string;
    slug: string;
    kategori: string;
    ringkasan: string;
    isi?: string;
    gambar_url: string | null;
    tanggal_publikasi: string | null;
    tanggal_publikasi_formatted: string;
    penulis: string | null;
}

interface BeritaUmumPageProps {
    beritaList: BeritaUmumItem[];
}

export default function BeritaUmumPage({ beritaList }: BeritaUmumPageProps) {
    const { t, translateCategory } = useLanguage();
    const [searchQuery, setSearchQuery] = useState('');

    const filteredBerita = beritaList.filter((item) => {
        const query = searchQuery.toLowerCase().trim();

        return (
            query === '' ||
            item.judul.toLowerCase().includes(query) ||
            item.ringkasan.toLowerCase().includes(query) ||
            item.kategori.toLowerCase().includes(query)
        );
    });

    return (
        <PublicLayout overlayHeader>
            <Head
                title={t(
                    'Berita Umum - Yayasan Geliyat Mahdiesa Nahate',
                    'General News - Yayasan Geliyat Mahdiesa Nahate',
                )}
            />

            {/* Banner Header */}
            <div className="relative overflow-hidden border-b border-[#e4eaec] bg-gradient-to-r from-[#d1f6fa]/60 via-[#e8f8fa] to-[#f7fcfd] pt-24 pb-8 sm:pt-32 sm:pb-12">
                <HeroWatermark text={t('BERITA', 'NEWS')} />
                <div className="relative z-10 mx-auto max-w-7xl px-4 text-center sm:px-6 lg:px-8">
                    <h1 className="font-poppins text-2xl font-bold text-[#1d2b2d] sm:text-3xl lg:text-4xl">
                        {t('Berita Umum', 'General News')}
                    </h1>
                    <p className="mx-auto mt-2.5 max-w-2xl text-xs leading-relaxed text-gray-600 sm:mt-3 sm:text-base">
                        {t(
                            'Pengumuman dan informasi resmi dari Yayasan Geliyat Mahdiesa Nahate.',
                            'Official announcements and information from Yayasan Geliyat Mahdiesa Nahate.',
                        )}
                    </p>
                </div>
            </div>

            {/* Filter & Content */}
            <section className="py-7 sm:py-12">
                <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                    {/* Search Bar */}
                    <div className="mb-6 flex justify-end sm:mb-8">
                        <div className="relative w-full lg:w-72">
                            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-gray-400" />
                            <input
                                type="text"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder={t(
                                    'Cari berita atau pengumuman...',
                                    'Search news or announcements...',
                                )}
                                className="w-full rounded-lg border border-[#e4eaec] bg-white py-2 pr-4 pl-10 text-base text-[#1d2b2d] placeholder:text-gray-400 focus:border-[#14bace] focus:ring-2 focus:ring-[#14bace]/20 focus:outline-none sm:text-sm"
                            />
                        </div>
                    </div>

                    {/* Grid / Empty State */}
                    {filteredBerita.length === 0 ? (
                        <div className="rounded-2xl border border-dashed border-[#c8dce0] bg-[#f7fcfd] px-6 py-16 text-center">
                            <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-full bg-[#e8f8fa] text-[#186972]">
                                <Newspaper className="size-7" />
                            </div>
                            <h2 className="font-poppins text-lg font-semibold text-[#1d2b2d]">
                                {beritaList.length === 0
                                    ? t(
                                          'Belum Ada Berita Umum',
                                          'No General News Yet',
                                      )
                                    : t(
                                          'Berita Tidak Ditemukan',
                                          'No News Found',
                                      )}
                            </h2>
                            <p className="mx-auto mt-2 max-w-md text-sm text-gray-600">
                                {beritaList.length === 0
                                    ? t(
                                          'Saat ini belum ada informasi atau pengumuman yang dipublikasikan oleh Yayasan Geliyat Mahdiesa Nahate.',
                                          'There are currently no announcements or information published by Yayasan Geliyat Mahdiesa Nahate.',
                                      )
                                    : t(
                                          'Tidak ada berita yang sesuai dengan kata kunci yang dicari.',
                                          'No news items match the search keyword.',
                                      )}
                            </p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                            {filteredBerita.map((item) => (
                                <article
                                    key={item.id}
                                    className="group flex flex-col overflow-hidden rounded-2xl border border-[#e4eaec] bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-[#14bace]/50 hover:shadow-md"
                                >
                                    {item.gambar_url ? (
                                        <div className="aspect-[16/10] w-full overflow-hidden bg-gray-100">
                                            <ProtectedImage
                                                src={item.gambar_url}
                                                alt={item.judul}
                                                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                                            />
                                        </div>
                                    ) : (
                                        <div className="flex aspect-[16/10] w-full items-center justify-center bg-gradient-to-br from-[#e8f8fa] to-[#f4fbfc] text-[#186972]/50">
                                            <Newspaper className="size-12" />
                                        </div>
                                    )}

                                    <div className="flex flex-1 flex-col p-4 sm:p-6">
                                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-gray-500">
                                            <span className="font-semibold text-[#186972]">
                                                {translateCategory(
                                                    item.kategori,
                                                )}
                                            </span>
                                            <span className="inline-flex items-center gap-1.5">
                                                <Calendar className="size-3.5 text-[#14bace]" />
                                                {
                                                    item.tanggal_publikasi_formatted
                                                }
                                            </span>
                                        </div>

                                        <h2 className="font-poppins text-lg font-bold text-[#1d2b2d] transition-colors group-hover:text-[#186972]">
                                            <Link
                                                href={`/berita-umum/${item.slug}`}
                                                prefetch={false}
                                            >
                                                {item.judul}
                                            </Link>
                                        </h2>

                                        <p className="mt-2.5 line-clamp-3 flex-1 text-sm leading-relaxed text-gray-600">
                                            {item.ringkasan}
                                        </p>

                                        <div className="mt-5 border-t border-gray-100 pt-4">
                                            <Link
                                                href={`/berita-umum/${item.slug}`}
                                                prefetch={false}
                                                className="inline-flex items-center gap-1.5 font-poppins text-sm font-semibold text-[#186972] transition-colors hover:text-[#14bace]"
                                            >
                                                {t(
                                                    'Baca Selengkapnya',
                                                    'Read More',
                                                )}
                                                <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
                                            </Link>
                                        </div>
                                    </div>
                                </article>
                            ))}
                        </div>
                    )}
                </div>
            </section>
        </PublicLayout>
    );
}
