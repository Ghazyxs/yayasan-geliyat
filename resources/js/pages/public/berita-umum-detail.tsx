import { Link } from '@inertiajs/react';
import { ArrowLeft, Calendar, User } from 'lucide-react';
import { ProtectedImage } from '@/components/public/protected-image';
import PublicLayout from '@/layouts/public-layout';
import { useLanguage } from '@/hooks/use-language';
import type { BeritaUmumItem } from './berita-umum';

interface BeritaUmumDetailProps {
    berita: BeritaUmumItem & { isi: string };
    beritaLainnya: BeritaUmumItem[];
}

export default function BeritaUmumDetail({
    berita,
    beritaLainnya,
}: BeritaUmumDetailProps) {
    const { t, translateCategory } = useLanguage();
    const paragraphs = (berita.isi || '')
        .split(/\r?\n\s*\r?\n|\r?\n/)
        .map((p) => p.trim())
        .filter(Boolean);

    return (
        <PublicLayout
            englishTitle={`${berita.judul} - General News - Yayasan Geliyat Mahdiesa Nahate`}
        >
            {/* Article Content */}
            <section className="py-8 sm:py-14">
                <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-10">
                        <article className="lg:col-span-8">
                            <div className="mb-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-gray-600 sm:mb-4 sm:gap-x-4 sm:text-sm">
                                <span className="font-poppins font-semibold text-[#186972]">
                                    {translateCategory(berita.kategori)}
                                </span>
                                <span className="inline-flex items-center gap-1.5">
                                    <Calendar className="size-3.5 text-[#14bace] sm:size-4" />
                                    {berita.tanggal_publikasi_formatted}
                                </span>
                                {berita.penulis && (
                                    <span className="inline-flex items-center gap-1.5">
                                        <User className="size-3.5 text-[#14bace] sm:size-4" />
                                        {berita.penulis}
                                    </span>
                                )}
                            </div>

                            <h1
                                lang="id"
                                className="font-poppins text-xl leading-snug font-bold text-[#1d2b2d] sm:text-3xl lg:text-4xl"
                            >
                                {berita.judul}
                            </h1>

                            {berita.gambar_url && (
                                <div className="mt-5 overflow-hidden rounded-2xl border border-[#e4eaec] bg-gray-50 sm:mt-6">
                                    <ProtectedImage
                                        src={berita.gambar_url}
                                        alt={berita.judul}
                                        wrapperClassName="relative w-full"
                                        className="max-h-[260px] w-full object-cover sm:max-h-[400px] lg:max-h-[460px]"
                                    />
                                </div>
                            )}

                            <div
                                lang="id"
                                className="mt-6 space-y-4 text-sm leading-relaxed text-gray-700 sm:mt-8 sm:text-base"
                            >
                                {paragraphs.map((paragraph, index) => (
                                    <p key={index}>{paragraph}</p>
                                ))}
                            </div>

                            <div className="mt-8 border-t border-[#e4eaec] pt-5 sm:mt-10 sm:pt-6">
                                <Link
                                    href="/berita-umum"
                                    prefetch={false}
                                    className="inline-flex items-center gap-2 font-poppins text-sm font-semibold text-[#186972] transition-colors hover:text-[#14bace]"
                                >
                                    <ArrowLeft className="size-4" />
                                    {t(
                                        'Kembali ke Berita Umum',
                                        'Back to General News',
                                    )}
                                </Link>
                            </div>
                        </article>

                        {/* Sidebar: Berita Lainnya */}
                        <aside className="lg:col-span-4">
                            <div className="rounded-2xl border border-[#e4eaec] bg-[#f7fcfd] p-4 sm:p-6">
                                <h2 className="font-poppins text-lg font-bold text-[#1d2b2d]">
                                    {t(
                                        'Berita Umum Lainnya',
                                        'Other General News',
                                    )}
                                </h2>
                                <div className="mt-1 h-0.5 w-12 bg-[#14bace]" />

                                {beritaLainnya.length === 0 ? (
                                    <p className="mt-4 text-sm text-gray-500">
                                        {t(
                                            'Belum ada berita umum lainnya.',
                                            'No other general news yet.',
                                        )}
                                    </p>
                                ) : (
                                    <div className="mt-5 divide-y divide-[#e4eaec]">
                                        {beritaLainnya.map((item) => (
                                            <Link
                                                key={item.id}
                                                href={`/berita-umum/${item.slug}`}
                                                prefetch={false}
                                                className="group block py-3.5 first:pt-0 last:pb-0"
                                            >
                                                <span className="text-xs font-medium text-[#186972]">
                                                    {translateCategory(
                                                        item.kategori,
                                                    )}{' '}
                                                    •{' '}
                                                    {
                                                        item.tanggal_publikasi_formatted
                                                    }
                                                </span>
                                                <h3 className="mt-1 font-poppins text-sm font-semibold text-[#1d2b2d] transition-colors group-hover:text-[#14bace]">
                                                    {item.judul}
                                                </h3>
                                            </Link>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </aside>
                    </div>
                </div>
            </section>
        </PublicLayout>
    );
}
