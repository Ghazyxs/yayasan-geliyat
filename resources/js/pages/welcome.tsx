import { Head, Link } from '@inertiajs/react';
import {
    ArrowRight,
    Calendar,
    ChevronLeft,
    ChevronRight,
    Newspaper,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
    ScrollDownDivider,
    SectionWatermark,
} from '@/components/public/page-decorations';
import { ProtectedImage } from '@/components/public/protected-image';
import PublicLayout from '@/layouts/public-layout';
import { useLanguage } from '@/hooks/use-language';
import { getBidangImagePosition, type BidangItem } from './public/bidang';
import { type KegiatanData } from './public/kegiatan';

interface HeroSlideItem {
    key: string;
    tipe: 'kegiatan' | 'berita';
    judul: string;
    tanggal: string;
    ringkasan: string;
    gambar: string | null;
    href: string;
}

interface WelcomeProps {
    bidangList?: BidangItem[];
    kegiatanTerbaru?: KegiatanData[];
    heroSlides?: HeroSlideItem[];
}

const bidangRevealDirection: Partial<Record<string, 'left' | 'right'>> = {
    pendidikan: 'left',
    kemanusiaan: 'left',
    keagamaan: 'right',
    ekonomi: 'right',
};

export default function Welcome({
    bidangList = [],
    kegiatanTerbaru = [],
    heroSlides = [],
}: WelcomeProps) {
    const { t, translateBidang, translateCategory } = useLanguage();
    const [activeSlide, setActiveSlide] = useState(0);
    const [isPaused, setIsPaused] = useState(false);
    const touchStartXRef = useRef<number | null>(null);
    const bidangListRef = useRef<HTMLDivElement>(null);
    const kegiatanRef = useRef<HTMLDivElement>(null);
    const kegiatanCarouselRef = useRef<HTMLDivElement>(null);
    const [canScrollKegiatanPrev, setCanScrollKegiatanPrev] = useState(false);
    const [canScrollKegiatanNext, setCanScrollKegiatanNext] = useState(false);

    const slideCount = heroSlides.length;
    const currentSlide = slideCount > 0 ? activeSlide % slideCount : 0;
    const hasKegiatan = kegiatanTerbaru.length > 0;

    const goToPrev = () => {
        if (slideCount <= 1) return;
        setActiveSlide((prev) => (prev - 1 + slideCount) % slideCount);
    };

    const goToNext = () => {
        if (slideCount <= 1) return;
        setActiveSlide((prev) => (prev + 1) % slideCount);
    };

    useEffect(() => {
        if (slideCount <= 1 || isPaused) {
            return;
        }

        const timer = window.setInterval(() => {
            setActiveSlide((prev) => (prev + 1) % slideCount);
        }, 3000);

        return () => window.clearInterval(timer);
    }, [slideCount, isPaused]);

    useEffect(() => {
        if (
            typeof IntersectionObserver === 'undefined' ||
            window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ) {
            return;
        }

        const kegiatan = kegiatanRef.current;
        const kegiatanTrigger = kegiatan?.querySelector(
            '[data-kegiatan-trigger]',
        );

        const observer = new IntersectionObserver(
            (entries) => {
                for (const entry of entries) {
                    if (entry.isIntersecting) {
                        const reveal =
                            entry.target === kegiatanTrigger
                                ? kegiatan
                                : entry.target;
                        reveal?.setAttribute('data-welcome-entered', '');
                        observer.unobserve(entry.target);
                    }
                }
            },
            { threshold: 0.18, rootMargin: '0px 0px -60px 0px' },
        );

        bidangListRef.current
            ?.querySelectorAll(
                '[data-bidang-reveal]:not([data-welcome-entered])',
            )
            .forEach((block) => observer.observe(block));

        if (
            kegiatanTrigger &&
            !kegiatan?.hasAttribute('data-welcome-entered')
        ) {
            observer.observe(kegiatanTrigger);
        }

        return () => observer.disconnect();
    }, [bidangList, hasKegiatan]);

    useEffect(() => {
        const el = kegiatanCarouselRef.current;
        if (!el) {
            return;
        }

        const updateScrollButtons = () => {
            setCanScrollKegiatanPrev(el.scrollLeft > 4);
            setCanScrollKegiatanNext(
                el.scrollLeft + el.clientWidth < el.scrollWidth - 4,
            );
        };

        updateScrollButtons();
        el.addEventListener('scroll', updateScrollButtons, { passive: true });
        window.addEventListener('resize', updateScrollButtons);

        return () => {
            el.removeEventListener('scroll', updateScrollButtons);
            window.removeEventListener('resize', updateScrollButtons);
        };
    }, [kegiatanTerbaru.length]);

    const scrollKegiatanCarousel = (direction: 'prev' | 'next') => {
        const el = kegiatanCarouselRef.current;
        if (!el) {
            return;
        }

        const step = Math.max(300, Math.round(el.clientWidth * 0.75));
        el.scrollBy({
            left: direction === 'next' ? step : -step,
            behavior: 'smooth',
        });
    };

    return (
        <PublicLayout overlayHeader>
            <Head
                title={t(
                    'Yayasan Geliyat Mahdiesa Nahate - Gerakan Peduli Yatim',
                    'Yayasan Geliyat Mahdiesa Nahate - Orphan Care Movement',
                )}
            />

            {/* Mobile Hero Cover Slider (tanpa background default, hanya judul & deskripsi kegiatan) */}
            <section
                className="relative overflow-hidden bg-[#0d2a2e] lg:hidden"
                onTouchStart={(e) => {
                    touchStartXRef.current = e.touches[0]?.clientX ?? null;
                }}
                onTouchEnd={(e) => {
                    const startX = touchStartXRef.current;
                    touchStartXRef.current = null;
                    const endX = e.changedTouches[0]?.clientX ?? null;
                    if (startX === null || endX === null) {
                        return;
                    }
                    const delta = startX - endX;
                    if (Math.abs(delta) > 40) {
                        if (delta > 0) {
                            goToNext();
                        } else {
                            goToPrev();
                        }
                    }
                }}
            >
                {slideCount > 0 ? (
                    <div className="relative">
                        <div
                            className="flex transition-transform duration-500 ease-out"
                            style={{
                                transform: `translateX(-${currentSlide * 100}%)`,
                            }}
                        >
                            {heroSlides.map((slide, index) => (
                                <div
                                    key={`mobile-${slide.key}`}
                                    className="relative flex min-h-[520px] w-full shrink-0 flex-col justify-end overflow-hidden sm:min-h-[580px]"
                                >
                                    {slide.gambar ? (
                                        <img
                                            src={slide.gambar}
                                            alt={slide.judul}
                                            fetchPriority={
                                                index === 0 ? 'high' : undefined
                                            }
                                            loading={
                                                index === 0 ? undefined : 'lazy'
                                            }
                                            decoding="async"
                                            className="absolute inset-0 size-full object-cover"
                                        />
                                    ) : (
                                        <div className="absolute inset-0 bg-gradient-to-br from-[#0d2a2e] via-[#12454c] to-[#186972]" />
                                    )}
                                    <div className="absolute inset-0 bg-gradient-to-t from-[#091c1f]/95 via-[#0d2a2e]/55 to-[#091c1f]/40" />

                                    <div className="relative z-10 px-5 pt-28 pb-14 sm:px-8 sm:pt-32 sm:pb-16">
                                        <h2 className="line-clamp-2 font-poppins text-2xl leading-snug font-bold text-white drop-shadow-sm sm:text-3xl">
                                            {slide.judul}
                                        </h2>
                                        <p className="mt-2.5 line-clamp-3 font-sans text-sm leading-relaxed text-white/90 sm:text-base">
                                            {slide.ringkasan}
                                        </p>
                                        <Link
                                            href={slide.href}
                                            prefetch={false}
                                            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#14bace] px-5 py-2.5 font-poppins text-sm font-semibold text-white shadow-lg shadow-black/25 transition hover:bg-[#0fa4b7] active:scale-95"
                                        >
                                            <span>
                                                {t(
                                                    'Lihat Selengkapnya',
                                                    'Read More',
                                                )}
                                            </span>
                                            <ArrowRight className="size-4" />
                                        </Link>
                                    </div>
                                </div>
                            ))}
                        </div>

                        {slideCount > 1 && (
                            <>
                                <button
                                    type="button"
                                    onClick={goToPrev}
                                    aria-label={t(
                                        'Slide sebelumnya',
                                        'Previous slide',
                                    )}
                                    className="absolute top-1/2 left-3 z-20 flex size-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/35 text-white backdrop-blur-xs transition hover:bg-black/55"
                                >
                                    <ChevronLeft className="size-5" />
                                </button>
                                <button
                                    type="button"
                                    onClick={goToNext}
                                    aria-label={t(
                                        'Slide berikutnya',
                                        'Next slide',
                                    )}
                                    className="absolute top-1/2 right-3 z-20 flex size-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/35 text-white backdrop-blur-xs transition hover:bg-black/55"
                                >
                                    <ChevronRight className="size-5" />
                                </button>
                                <div className="absolute inset-x-0 bottom-5 z-20 flex items-center justify-center gap-2">
                                    {heroSlides.map((slide, index) => (
                                        <button
                                            key={`mobile-dot-${slide.key}`}
                                            type="button"
                                            onClick={() =>
                                                setActiveSlide(index)
                                            }
                                            aria-label={`${t('Pilih slide', 'Select slide')} ${index + 1}`}
                                            aria-current={
                                                currentSlide === index
                                                    ? 'true'
                                                    : undefined
                                            }
                                            className={`h-2 rounded-full transition-all duration-300 ${
                                                currentSlide === index
                                                    ? 'w-6 bg-[#3ce0f0]'
                                                    : 'w-2 bg-white/55 hover:bg-white/85'
                                            }`}
                                        />
                                    ))}
                                </div>
                            </>
                        )}
                    </div>
                ) : (
                    <div className="relative flex min-h-[420px] flex-col justify-end bg-gradient-to-br from-[#0d2a2e] via-[#12454c] to-[#186972] px-5 pt-28 pb-10">
                        <h2 className="font-poppins text-2xl font-bold text-white">
                            {t(
                                'Belum Ada Kegiatan Terbaru',
                                'No Recent Activities Yet',
                            )}
                        </h2>
                        <p className="mt-2 font-sans text-sm leading-relaxed text-white/85">
                            {t(
                                'Dokumentasi kegiatan terbaru Yayasan Geliyat Mahdiesa Nahate akan tampil di sini setelah dipublikasikan.',
                                'Documentation of the latest activities of Yayasan Geliyat Mahdiesa Nahate will appear here once published.',
                            )}
                        </p>
                    </div>
                )}
            </section>

            {/* Desktop Hero Section */}
            <section className="relative hidden overflow-hidden border-b border-[#e4eaec] bg-[#0d2a2e] pt-28 pb-12 sm:pt-36 sm:pb-20 lg:block lg:pt-40 lg:pb-24">
                {/* Full-bleed Cover Background */}
                <img
                    src="/images/hero-cover.jpg"
                    alt="Keluarga Besar Yayasan Geliyat Mahdiesa Nahate"
                    fetchPriority="high"
                    className="absolute inset-0 size-full object-cover object-[center_62%]"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-[#0b2327]/90 via-[#0d2a2e]/75 to-[#0d2a2e]/45" />

                <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                    <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
                        {/* Text Content */}
                        <div className="flex flex-col items-start lg:col-span-7">
                            <h1 className="font-poppins text-3xl leading-[1.15] font-bold tracking-tight text-white drop-shadow-sm sm:text-5xl lg:text-6xl">
                                {t('Bersama untuk', 'Together for')} <br />
                                <span className="text-[#3ce0f0]">
                                    {t('Masa Depan', 'Their Future')}
                                </span>{' '}
                                {t('Mereka', '')}
                            </h1>

                            <p className="mt-4 max-w-xl font-sans text-sm leading-relaxed text-white/90 sm:mt-6 sm:text-lg">
                                {t(
                                    'Yayasan Geliyat Mahdiesa Nahate hadir sebagai gerakan kepedulian untuk membina dan memberdayakan anak yatim serta ibu yatim secara amanah, profesional, dan berkelanjutan di Kota Bandung.',
                                    'Yayasan Geliyat Mahdiesa Nahate is a caring movement dedicated to mentoring and empowering orphans and mothers of orphans in a trustworthy, professional, and sustainable manner in Bandung City.',
                                )}
                            </p>

                            <div className="mt-6 flex w-full flex-col gap-3 sm:mt-8 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
                                <Link
                                    href="/donasi"
                                    prefetch={false}
                                    className="flex w-full items-center justify-center gap-2.5 rounded-xl bg-[#14bace] px-5 py-3 font-poppins text-sm font-semibold text-white shadow-lg shadow-black/20 transition-all duration-150 hover:bg-[#0fa4b7] active:scale-95 sm:w-auto sm:px-6 sm:py-3.5 sm:text-base"
                                >
                                    <span>
                                        {t('Donasi Sekarang', 'Donate Now')}
                                    </span>
                                    <ArrowRight className="size-4" />
                                </Link>

                                <Link
                                    href="/profil"
                                    prefetch={false}
                                    className="flex w-full items-center justify-center rounded-xl border border-white/30 bg-white/95 px-5 py-3 font-poppins text-sm font-medium text-[#1d2b2d] shadow-md transition-colors duration-150 hover:bg-white sm:w-auto sm:px-6 sm:py-3.5 sm:text-base"
                                >
                                    <span>
                                        {t(
                                            'Lihat Profil Kami',
                                            'View Our Profile',
                                        )}
                                    </span>
                                </Link>
                            </div>
                        </div>

                        {/* Right Visual Card: Slider Kegiatan & Berita Terbaru */}
                        <div className="flex justify-center lg:col-span-5">
                            <div
                                className="relative w-full max-w-md"
                                onMouseEnter={() => setIsPaused(true)}
                                onMouseLeave={() => setIsPaused(false)}
                                onFocusCapture={() => setIsPaused(true)}
                                onBlurCapture={() => setIsPaused(false)}
                                onTouchStart={(e) => {
                                    touchStartXRef.current =
                                        e.touches[0]?.clientX ?? null;
                                }}
                                onTouchEnd={(e) => {
                                    const startX = touchStartXRef.current;
                                    touchStartXRef.current = null;
                                    const endX =
                                        e.changedTouches[0]?.clientX ?? null;
                                    if (startX === null || endX === null) {
                                        return;
                                    }
                                    const delta = startX - endX;
                                    if (Math.abs(delta) > 40) {
                                        if (delta > 0) {
                                            goToNext();
                                        } else {
                                            goToPrev();
                                        }
                                    }
                                }}
                            >
                                <div className="absolute -inset-1 rounded-3xl bg-gradient-to-r from-[#14bace] to-[#186972] opacity-20 blur-xl"></div>
                                <div className="relative overflow-hidden rounded-2xl border border-[#e4eaec] bg-white shadow-xl">
                                    {slideCount > 0 ? (
                                        <>
                                            <div
                                                className="flex transition-transform duration-500 ease-out"
                                                style={{
                                                    transform: `translateX(-${currentSlide * 100}%)`,
                                                }}
                                            >
                                                {heroSlides.map(
                                                    (slide, index) => (
                                                        <div
                                                            key={slide.key}
                                                            className="w-full shrink-0"
                                                        >
                                                            <div className="aspect-[16/10] w-full overflow-hidden bg-gray-100">
                                                                {slide.gambar ? (
                                                                    <img
                                                                        src={
                                                                            slide.gambar
                                                                        }
                                                                        alt={
                                                                            slide.judul
                                                                        }
                                                                        fetchPriority={
                                                                            index ===
                                                                            0
                                                                                ? 'high'
                                                                                : undefined
                                                                        }
                                                                        loading={
                                                                            index ===
                                                                            0
                                                                                ? undefined
                                                                                : 'lazy'
                                                                        }
                                                                        decoding="async"
                                                                        className="h-full w-full object-cover"
                                                                    />
                                                                ) : (
                                                                    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#e8f8fa] via-[#f2fbfc] to-[#d9f3f7] text-[#186972]">
                                                                        <Newspaper className="size-12 opacity-70" />
                                                                    </div>
                                                                )}
                                                            </div>
                                                            <div className="p-4 sm:p-6">
                                                                <div className="flex items-center justify-between gap-2">
                                                                    <p className="font-poppins text-xs font-semibold tracking-wider text-[#186972] uppercase">
                                                                        {slide.tipe ===
                                                                        'berita'
                                                                            ? t(
                                                                                  'Berita Terbaru',
                                                                                  'Latest News',
                                                                              )
                                                                            : t(
                                                                                  'Kegiatan Terbaru',
                                                                                  'Latest Activity',
                                                                              )}
                                                                    </p>
                                                                    {slideCount >
                                                                        1 && (
                                                                        <span className="font-poppins text-[11px] font-medium text-gray-400">
                                                                            {index +
                                                                                1}{' '}
                                                                            /{' '}
                                                                            {
                                                                                slideCount
                                                                            }
                                                                        </span>
                                                                    )}
                                                                </div>
                                                                <h3 className="mt-1.5 line-clamp-2 min-h-[3.1rem] font-poppins text-lg leading-snug font-bold text-[#1d2b2d]">
                                                                    {
                                                                        slide.judul
                                                                    }
                                                                </h3>
                                                                <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-500">
                                                                    <span className="inline-flex items-center gap-1.5">
                                                                        <Calendar className="size-3.5 text-[#14bace]" />
                                                                        {
                                                                            slide.tanggal
                                                                        }
                                                                    </span>
                                                                </div>
                                                                <p className="mt-3 line-clamp-3 min-h-[4.25rem] text-sm leading-relaxed text-gray-600">
                                                                    {
                                                                        slide.ringkasan
                                                                    }
                                                                </p>
                                                                <Link
                                                                    href={
                                                                        slide.href
                                                                    }
                                                                    prefetch={
                                                                        false
                                                                    }
                                                                    className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#14bace] py-3 font-poppins text-sm font-semibold text-white transition hover:bg-[#087f8c]"
                                                                >
                                                                    <span>
                                                                        {t(
                                                                            'Lihat Selengkapnya',
                                                                            'Read More',
                                                                        )}
                                                                    </span>
                                                                    <ArrowRight className="size-4" />
                                                                </Link>
                                                            </div>
                                                        </div>
                                                    ),
                                                )}
                                            </div>

                                            {slideCount > 1 && (
                                                <>
                                                    <button
                                                        type="button"
                                                        onClick={goToPrev}
                                                        aria-label={t(
                                                            'Slide sebelumnya',
                                                            'Previous slide',
                                                        )}
                                                        className="absolute top-[23%] left-3 z-10 flex size-8 -translate-y-1/2 items-center justify-center rounded-full bg-white/85 text-[#1d2b2d] shadow-md backdrop-blur-xs transition hover:bg-white hover:text-[#087f8c]"
                                                    >
                                                        <ChevronLeft className="size-4" />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={goToNext}
                                                        aria-label={t(
                                                            'Slide berikutnya',
                                                            'Next slide',
                                                        )}
                                                        className="absolute top-[23%] right-3 z-10 flex size-8 -translate-y-1/2 items-center justify-center rounded-full bg-white/85 text-[#1d2b2d] shadow-md backdrop-blur-xs transition hover:bg-white hover:text-[#087f8c]"
                                                    >
                                                        <ChevronRight className="size-4" />
                                                    </button>
                                                </>
                                            )}
                                        </>
                                    ) : (
                                        <div className="p-8 text-center">
                                            <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-full bg-[#e8f8fa] text-[#186972]">
                                                <Newspaper className="size-7" />
                                            </div>
                                            <p className="font-poppins text-xs font-semibold tracking-wider text-[#186972] uppercase">
                                                {t(
                                                    'Kegiatan Terbaru',
                                                    'Latest Activity',
                                                )}
                                            </p>
                                            <h3 className="mt-2 font-poppins text-lg font-bold text-[#1d2b2d]">
                                                {t(
                                                    'Belum Ada Kegiatan Terbaru',
                                                    'No Recent Activities Yet',
                                                )}
                                            </h3>
                                            <p className="mt-2 text-sm leading-relaxed text-gray-600">
                                                {t(
                                                    'Dokumentasi kegiatan terbaru Yayasan Geliyat Mahdiesa Nahate akan tampil di sini setelah dipublikasikan.',
                                                    'Documentation of the latest activities of Yayasan Geliyat Mahdiesa Nahate will appear here once published.',
                                                )}
                                            </p>
                                            <Link
                                                href="/kegiatan"
                                                prefetch={false}
                                                className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl border border-[#14bace] bg-white py-2.5 font-poppins text-sm font-semibold text-[#186972] transition hover:bg-[#e8f8fa]"
                                            >
                                                <span>
                                                    {t(
                                                        'Lihat Arsip Kegiatan',
                                                        'View Activity Archive',
                                                    )}
                                                </span>
                                                <ArrowRight className="size-4" />
                                            </Link>
                                        </div>
                                    )}
                                </div>

                                {slideCount > 1 && (
                                    <div className="relative mt-4 flex items-center justify-center gap-2">
                                        {heroSlides.map((slide, index) => (
                                            <button
                                                key={slide.key}
                                                type="button"
                                                onClick={() =>
                                                    setActiveSlide(index)
                                                }
                                                aria-label={`${t('Pilih slide', 'Select slide')} ${index + 1}`}
                                                aria-current={
                                                    currentSlide === index
                                                        ? 'true'
                                                        : undefined
                                                }
                                                className={`h-2 rounded-full transition-all duration-300 ${
                                                    currentSlide === index
                                                        ? 'w-6 bg-[#3ce0f0]'
                                                        : 'w-2 bg-white/55 hover:bg-white/85'
                                                }`}
                                            />
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* Scroll Down Editorial Divider */}
            <ScrollDownDivider href="#bidang" />

            {/* Bidang Yayasan Section */}
            <section
                id="bidang"
                className="relative overflow-hidden border-b border-[#e4eaec] bg-white py-12 sm:py-20"
            >
                <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                    <div className="relative mx-auto mb-10 max-w-2xl py-3 text-center sm:mb-14 sm:py-4">
                        <SectionWatermark text={t('BIDANG', 'DIVISIONS')} />
                        <h2 className="relative z-10 font-poppins text-2xl font-bold text-[#1d2b2d] sm:text-3xl">
                            {t(
                                'Empat Bidang di Geliyat',
                                'Four Divisions at Geliyat',
                            )}
                        </h2>
                        <div className="relative z-10 mx-auto mt-3 h-1 w-16 rounded-full bg-[#14bace]"></div>
                    </div>

                    <div
                        ref={bidangListRef}
                        className="space-y-10 sm:space-y-16"
                    >
                        {bidangList.map((rawBidang, idx) => {
                            const bidang = translateBidang(rawBidang);
                            const detailHref = `/bidang/${bidang.kode}`;

                            return (
                                <div
                                    key={bidang.id}
                                    data-bidang-reveal={
                                        bidangRevealDirection[bidang.kode]
                                    }
                                    className="grid grid-cols-1 items-center gap-6 rounded-3xl border border-transparent p-1 transition-colors sm:p-2 lg:grid-cols-12 lg:gap-10"
                                >
                                    {/* Image side */}
                                    <div
                                        className={`lg:col-span-5 ${idx % 2 === 1 ? 'lg:order-2' : ''}`}
                                    >
                                        <Link
                                            href={detailHref}
                                            prefetch={false}
                                            className="group relative block overflow-hidden rounded-2xl border border-[#e4eaec] shadow-md focus:ring-2 focus:ring-[#14bace] focus:outline-hidden sm:rounded-3xl"
                                        >
                                            <img
                                                src={bidang.gambar}
                                                alt={bidang.nama}
                                                loading="lazy"
                                                decoding="async"
                                                className={`aspect-[4/3] w-full object-cover transition-transform duration-300 group-hover:scale-105 lg:h-80 ${getBidangImagePosition(bidang.kode)}`}
                                            />
                                            <div className="absolute inset-0 bg-gradient-to-t from-[#1d2b2d]/40 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
                                            <div className="absolute right-4 bottom-4 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3.5 py-1.5 font-poppins text-xs font-semibold text-[#1d2b2d] opacity-0 shadow-sm transition-all duration-300 group-hover:opacity-100">
                                                <span>
                                                    {t(
                                                        'Lihat Detail',
                                                        'View Details',
                                                    )}
                                                </span>
                                                <ArrowRight className="size-3.5 text-[#14bace]" />
                                            </div>
                                        </Link>
                                    </div>

                                    {/* Details side */}
                                    <div
                                        className={`flex flex-col items-start lg:col-span-7 ${idx % 2 === 1 ? 'lg:order-1' : ''}`}
                                    >
                                        <Link
                                            href={detailHref}
                                            prefetch={false}
                                            className="group"
                                        >
                                            <h2 className="font-poppins text-2xl font-bold text-[#1d2b2d] transition-colors group-hover:text-[#14bace] sm:text-3xl">
                                                {bidang.nama}
                                            </h2>
                                        </Link>

                                        <p className="mt-1 font-poppins text-xs font-semibold text-[#186972] sm:text-sm">
                                            {bidang.subjudul}
                                        </p>
                                        <p className="mt-3 font-sans text-sm leading-relaxed text-gray-600">
                                            {bidang.deskripsi_lengkap ||
                                                bidang.deskripsi}
                                        </p>

                                        {/* Programs sub-list */}
                                        {bidang.program_kerja.length > 0 && (
                                            <div className="mt-6 w-full border-t border-gray-100 pt-4">
                                                <p className="font-poppins text-xs font-bold tracking-wider text-gray-400 uppercase">
                                                    {t(
                                                        'Program Kerja Utama:',
                                                        'Key Work Programs:',
                                                    )}
                                                </p>
                                                <ol className="mt-2.5 list-decimal space-y-1.5 pl-4 font-sans text-xs text-gray-700 sm:text-sm">
                                                    {bidang.program_kerja.map(
                                                        (prog) => (
                                                            <li key={prog.nama}>
                                                                {prog.nama}
                                                            </li>
                                                        ),
                                                    )}
                                                </ol>
                                            </div>
                                        )}

                                        <div className="mt-8 flex flex-wrap items-center gap-3">
                                            <Link
                                                href={detailHref}
                                                prefetch={false}
                                                className="inline-flex items-center gap-2 rounded-xl bg-[#14bace] px-5 py-2.5 font-poppins text-xs font-semibold text-white shadow-sm transition hover:bg-[#087f8c] sm:text-sm"
                                            >
                                                <span>
                                                    {t(
                                                        'Lihat Detail Bidang',
                                                        'View Division Details',
                                                    )}
                                                </span>
                                                <ArrowRight className="size-3.5" />
                                            </Link>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </section>

            {/* Kegiatan Terbaru Section */}
            <section className="relative overflow-hidden bg-[#fbfdfd] py-12 sm:py-20 lg:py-24">
                <div
                    ref={kegiatanRef}
                    data-kegiatan-reveal=""
                    className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8"
                >
                    <div className="relative mb-8 flex flex-col justify-between gap-3 sm:mb-12 sm:flex-row sm:items-end sm:gap-4">
                        <div className="relative">
                            <span
                                aria-hidden="true"
                                className="watermark-stroke-soft pointer-events-none absolute -top-5 left-0 font-poppins text-[2.5rem] leading-none font-extrabold tracking-[0.2em] whitespace-nowrap uppercase select-none sm:-top-7 sm:text-[4rem]"
                            >
                                {t('KEGIATAN', 'ACTIVITIES')}
                            </span>
                            <h2 className="relative z-10 font-poppins text-2xl font-bold text-[#1d2b2d] sm:text-3xl">
                                {t('Kegiatan Terbaru', 'Latest Activities')}
                            </h2>
                        </div>
                        <Link
                            href="/kegiatan"
                            prefetch={false}
                            className="inline-flex items-center gap-2 text-sm font-semibold text-[#14bace] transition-colors hover:text-[#087f8c]"
                        >
                            <span>
                                {t(
                                    'Lihat Semua Kegiatan',
                                    'View All Activities',
                                )}
                            </span>
                            <ArrowRight className="size-4" />
                        </Link>
                    </div>

                    {!hasKegiatan ? (
                        <div
                            data-kegiatan-trigger=""
                            className="rounded-2xl border border-[#e4eaec] bg-[#fbfdfd] p-8 text-center text-sm text-gray-500"
                        >
                            {t(
                                'Belum ada kegiatan terbaru yang dipublikasikan.',
                                'No recent activities have been published yet.',
                            )}
                        </div>
                    ) : (
                        <div className="relative">
                            {kegiatanTerbaru.length > 1 && (
                                <>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            scrollKegiatanCarousel('prev')
                                        }
                                        disabled={!canScrollKegiatanPrev}
                                        aria-label={t(
                                            'Geser kegiatan ke kiri',
                                            'Scroll activities left',
                                        )}
                                        className="absolute top-1/2 -left-4 z-10 hidden size-10 -translate-y-1/2 items-center justify-center rounded-full border border-[#d6e2e5] bg-white/95 text-[#1d2b2d] shadow-md backdrop-blur-xs transition hover:border-[#14bace] hover:text-[#087f8c] disabled:pointer-events-none disabled:opacity-0 sm:flex"
                                    >
                                        <ChevronLeft className="size-5" />
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            scrollKegiatanCarousel('next')
                                        }
                                        disabled={!canScrollKegiatanNext}
                                        aria-label={t(
                                            'Geser kegiatan ke kanan',
                                            'Scroll activities right',
                                        )}
                                        className="absolute top-1/2 -right-4 z-10 hidden size-10 -translate-y-1/2 items-center justify-center rounded-full border border-[#d6e2e5] bg-white/95 text-[#1d2b2d] shadow-md backdrop-blur-xs transition hover:border-[#14bace] hover:text-[#087f8c] disabled:pointer-events-none disabled:opacity-0 sm:flex"
                                    >
                                        <ChevronRight className="size-5" />
                                    </button>
                                </>
                            )}

                            <div
                                ref={kegiatanCarouselRef}
                                data-kegiatan-trigger=""
                                className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth px-4 pb-2 sm:mx-0 sm:gap-5 sm:px-0 lg:gap-6"
                            >
                                {kegiatanTerbaru.map((act) => (
                                    <Link
                                        key={act.id}
                                        href={`/kegiatan/${act.id}`}
                                        prefetch={false}
                                        className="group flex w-[80vw] max-w-[300px] shrink-0 snap-start flex-col overflow-hidden rounded-2xl border border-[#e4eaec] bg-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-[#14bace]/50 hover:shadow-xl sm:w-[300px] sm:max-w-none lg:w-[320px]"
                                    >
                                        <div className="relative aspect-[16/10] w-full overflow-hidden bg-gray-100">
                                            <ProtectedImage
                                                src={act.gambar}
                                                alt={act.judul}
                                                loading="lazy"
                                                decoding="async"
                                                className="size-full object-cover transition-transform duration-300 group-hover:scale-105"
                                            />
                                            <span className="absolute top-3 left-3 z-[2] rounded-md bg-white/90 px-2.5 py-1 text-[10px] font-bold tracking-wider text-[#087f8c] uppercase shadow-xs">
                                                {translateCategory(
                                                    act.kategori,
                                                )}
                                            </span>
                                        </div>
                                        <div className="flex flex-1 flex-col justify-between p-5">
                                            <div>
                                                <div className="mb-1.5 flex items-center gap-1.5 text-[11px] text-gray-400">
                                                    <Calendar className="size-3 text-[#14bace]" />
                                                    <span>
                                                        {act.tanggal_kegiatan}
                                                    </span>
                                                </div>
                                                <h3 className="line-clamp-2 font-poppins text-base font-bold text-[#1d2b2d] transition-colors group-hover:text-[#14bace]">
                                                    {act.judul}
                                                </h3>
                                                <p className="mt-2 line-clamp-3 font-sans text-xs leading-relaxed text-gray-600">
                                                    {act.ringkasan ||
                                                        act.deskripsi}
                                                </p>
                                            </div>
                                        </div>
                                    </Link>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            </section>
        </PublicLayout>
    );
}
