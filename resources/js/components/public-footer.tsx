import { Link } from '@inertiajs/react';
import {
    ExternalLink,
    Facebook,
    Heart,
    Instagram,
    Mail,
    MapPin,
    Phone,
} from 'lucide-react';
import { useLanguage } from '@/hooks/use-language';

const GOOGLE_MAPS_URL = 'https://maps.app.goo.gl/RC676A8qRhjLXm1N6';
const GOOGLE_MAPS_EMBED_URL =
    'https://maps.google.com/maps?q=-6.9122644,107.7010533&z=16&output=embed';

export default function PublicFooter() {
    const { t } = useLanguage();

    return (
        <footer className="w-full border-t border-[#293236] bg-[#1b2124] pt-12 pb-8 text-white sm:pt-16 print:hidden">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                {/* Main Row */}
                <div className="grid grid-cols-1 gap-8 border-b border-[#2e373b] pb-10 sm:gap-10 sm:pb-12 md:grid-cols-2 lg:grid-cols-12">
                    {/* Brand Column */}
                    <div className="flex flex-col gap-4 lg:col-span-5">
                        <div className="flex items-center gap-3">
                            <img
                                src="/images/logo.png"
                                alt="Logo Yayasan Geliyat"
                                loading="lazy"
                                decoding="async"
                                className="size-11 rounded-lg object-contain"
                            />
                            <span className="font-poppins text-lg font-bold tracking-wide text-white">
                                Yayasan Geliyat Mahdiesa Nahate
                            </span>
                        </div>
                        <p className="max-w-md font-sans text-sm leading-relaxed text-gray-300">
                            {t(
                                'Amanah, profesional, dan berkelanjutan dalam membina serta memberdayakan anak yatim dan ibu yatim agar tumbuh menjadi generasi yang beriman, berilmu, mandiri, dan bermanfaat bagi masyarakat.',
                                'Trustworthy, professional, and sustainable in mentoring and empowering orphans and mothers of orphans to grow into a faithful, knowledgeable, independent, and beneficial generation for society.',
                            )}
                        </p>
                        <div className="flex items-center gap-2 pt-2 text-xs font-medium text-[#14bace]">
                            <Heart className="size-4 fill-current text-[#14bace]" />
                            <span>
                                {t(
                                    'Sebaik-baiknya manusia adalah yang paling bermanfaat bagi orang lain',
                                    'The best of people are those who bring the most benefit to others',
                                )}
                            </span>
                        </div>
                    </div>

                    {/* Column 1: Tentang Kami */}
                    <div className="flex flex-col gap-4 lg:col-span-3">
                        <h4 className="font-poppins text-xs font-bold tracking-wider text-[#14bace] uppercase">
                            {t('Tentang Kami', 'About Us')}
                        </h4>
                        <ul className="flex flex-col gap-2.5 text-sm text-gray-300">
                            <li>
                                <Link
                                    href="/profil"
                                    className="transition-colors hover:text-white hover:underline"
                                >
                                    {t(
                                        'Profil, Visi & Misi',
                                        'Profile, Vision & Mission',
                                    )}
                                </Link>
                            </li>
                            <li>
                                <Link
                                    href="/#bidang"
                                    className="transition-colors hover:text-white hover:underline"
                                >
                                    {t('Empat Bidang', 'Four Divisions')}
                                </Link>
                            </li>
                            <li>
                                <Link
                                    href="/kegiatan"
                                    className="transition-colors hover:text-white hover:underline"
                                >
                                    {t(
                                        'Kegiatan Yayasan',
                                        'Foundation Activities',
                                    )}
                                </Link>
                            </li>
                            <li>
                                <Link
                                    href="/laporan-tahunan"
                                    className="transition-colors hover:text-white hover:underline"
                                >
                                    {t('Laporan Tahunan', 'Annual Report')}
                                </Link>
                            </li>
                        </ul>
                    </div>

                    {/* Column 3: Hubungi Kami */}
                    <div className="flex flex-col gap-4 lg:col-span-4">
                        <h4 className="font-poppins text-xs font-bold tracking-wider text-[#14bace] uppercase">
                            {t('Hubungi Kami', 'Contact Us')}
                        </h4>
                        <div className="flex flex-col gap-3 text-sm text-gray-300">
                            <div className="flex items-center gap-2.5">
                                <Mail className="size-4 shrink-0 text-[#14bace]" />
                                <a
                                    href="mailto:admin@geliyat.or.id"
                                    className="text-xs transition-colors hover:text-[#14bace] hover:underline"
                                >
                                    admin@geliyat.or.id (Humas Geliyat)
                                </a>
                            </div>
                            <div className="flex items-start gap-2.5">
                                <Phone className="mt-0.5 size-4 shrink-0 text-[#14bace]" />
                                <div className="flex flex-col gap-1 text-xs">
                                    <a
                                        href="tel:+6282126854485"
                                        className="transition-colors hover:text-[#14bace] hover:underline"
                                    >
                                        +62 821-2685-4485 (Ibu Nina Mahdiah,
                                        S.Ag., M.Sos.)
                                    </a>
                                    <a
                                        href="tel:+6285797243161"
                                        className="transition-colors hover:text-[#14bace] hover:underline"
                                    >
                                        +62 857-9724-3161 (Juaningsih)
                                    </a>
                                </div>
                            </div>

                            <div className="flex items-start gap-2.5">
                                <MapPin className="mt-0.5 size-4 shrink-0 text-[#14bace]" />
                                <a
                                    href={GOOGLE_MAPS_URL}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-xs leading-relaxed transition-colors hover:text-[#14bace] hover:underline"
                                >
                                    Jl. Kampung Baru RT/RW 02/05 No.42, Kel.
                                    Cigending, Kec. Ujungberung, Kota Bandung,
                                    40611.
                                </a>
                            </div>

                            {/* Visual Google Maps Preview (Clickable) */}
                            <a
                                href={GOOGLE_MAPS_URL}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={t(
                                    'Buka lokasi Yayasan Geliyat di Google Maps',
                                    'Open Yayasan Geliyat location in Google Maps',
                                )}
                                className="group relative block overflow-hidden rounded-xl border border-[#2e373b] bg-[#232b2f] transition-colors hover:border-[#14bace]"
                            >
                                <iframe
                                    src={GOOGLE_MAPS_EMBED_URL}
                                    title={t(
                                        'Peta Lokasi Yayasan Geliyat Mahdiesa Nahate',
                                        'Location Map of Yayasan Geliyat Mahdiesa Nahate',
                                    )}
                                    loading="lazy"
                                    referrerPolicy="no-referrer-when-downgrade"
                                    tabIndex={-1}
                                    className="pointer-events-none h-36 w-full border-0 transition-transform duration-300 group-hover:scale-[1.02]"
                                />
                                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#1b2124]/60 via-transparent to-transparent transition-opacity group-hover:from-[#1b2124]/40" />
                                <span className="absolute right-2.5 bottom-2.5 inline-flex items-center gap-1.5 rounded-lg bg-[#1b2124]/90 px-2.5 py-1 font-poppins text-[11px] font-semibold text-white shadow-sm ring-1 ring-white/15 backdrop-blur-xs transition-colors group-hover:bg-[#14bace]">
                                    <span>
                                        {t(
                                            'Buka di Google Maps',
                                            'Open in Google Maps',
                                        )}
                                    </span>
                                    <ExternalLink className="size-3" />
                                </span>
                            </a>

                            {/* Social Media Links */}
                            <div className="flex flex-wrap items-center gap-2 pt-2">
                                <a
                                    href="https://www.instagram.com/geliyatmahdiesa/"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    aria-label="Instagram Yayasan Geliyat Mahdiesa"
                                    className="inline-flex items-center gap-2 rounded-lg bg-[#273034] px-3.5 py-2 text-xs font-medium text-gray-200 transition-colors hover:bg-[#14bace] hover:text-white"
                                >
                                    <Instagram className="size-4" />
                                    <span>@geliyatmahdiesa</span>
                                </a>
                                <a
                                    href="https://www.facebook.com/share/1CaiTZLVCn/"
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    aria-label="Facebook Yayasan Geliyat Mahdiesa"
                                    className="inline-flex items-center gap-2 rounded-lg bg-[#273034] px-3.5 py-2 text-xs font-medium text-gray-200 transition-colors hover:bg-[#14bace] hover:text-white"
                                >
                                    <Facebook className="size-4" />
                                    <span>Facebook</span>
                                </a>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Bottom Row */}
                <div className="flex flex-col items-center justify-between gap-3 pt-6 text-center text-xs text-gray-400 sm:flex-row sm:gap-4 sm:text-left">
                    <p>
                        {t(
                            '© 2026 Yayasan Geliyat Mahdiesa Nahate. Hak Cipta Dilindungi Undang-Undang.',
                            '© 2026 Yayasan Geliyat Mahdiesa Nahate. All Rights Reserved.',
                        )}
                    </p>
                    <p className="font-poppins font-semibold tracking-wider text-[#14bace]">
                        {t(
                            'BERSAMA PEDULI YATIM',
                            'TOGETHER CARING FOR ORPHANS',
                        )}
                    </p>
                </div>
            </div>
        </footer>
    );
}
