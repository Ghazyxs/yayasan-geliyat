import { useEffect, useRef, useState } from 'react';
import { Link, usePage } from '@inertiajs/react';
import { ArrowRight, Menu, X, ChevronDown, Globe } from 'lucide-react';
import { useLanguage } from '@/hooks/use-language';

interface NavItem {
    labelId: string;
    labelEn: string;
    href: string;
    match: string;
}

const navItems: NavItem[] = [
    { labelId: 'Beranda', labelEn: 'Home', href: '/', match: '/' },
    {
        labelId: 'Kegiatan',
        labelEn: 'Activities',
        href: '/kegiatan',
        match: '/kegiatan',
    },
    {
        labelId: 'Profil',
        labelEn: 'Profile',
        href: '/profil',
        match: '/profil',
    },
    {
        labelId: 'Laporan Tahunan',
        labelEn: 'Annual Report',
        href: '/laporan-tahunan',
        match: '/laporan-tahunan',
    },
];

export default function PublicNavbar() {
    const { url } = usePage();
    const { lang, setLang, t } = useLanguage();
    const navRef = useRef<HTMLElement>(null);
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const [kegiatanDropdownOpen, setKegiatanDropdownOpen] = useState(false);
    const [profilDropdownOpen, setProfilDropdownOpen] = useState(false);

    const isKegiatanActive =
        url.startsWith('/kegiatan') || url.startsWith('/berita-umum');

    const isProfilActive =
        url === '/profil' || url.startsWith('/profil-pimpinan');

    const [mobileKegiatanOpen, setMobileKegiatanOpen] =
        useState(isKegiatanActive);
    const [mobileProfilOpen, setMobileProfilOpen] = useState(isProfilActive);

    useEffect(() => {
        const handleOutsideClick = (event: MouseEvent | TouchEvent) => {
            if (
                navRef.current &&
                !navRef.current.contains(event.target as Node)
            ) {
                setKegiatanDropdownOpen(false);
                setProfilDropdownOpen(false);
                setMobileMenuOpen(false);
            }
        };

        document.addEventListener('mousedown', handleOutsideClick);
        document.addEventListener('touchstart', handleOutsideClick);
        return () => {
            document.removeEventListener('mousedown', handleOutsideClick);
            document.removeEventListener('touchstart', handleOutsideClick);
        };
    }, []);

    const isCurrent = (match: string) => {
        if (match === '/') {
            return url === '/';
        }
        return url.startsWith(match);
    };

    return (
        <header
            ref={navRef}
            className="pointer-events-none fixed inset-x-0 top-0 z-50 w-full px-3 py-2.5 sm:px-6 sm:py-3 lg:px-8"
        >
            <div className="pointer-events-auto mx-auto max-w-7xl rounded-2xl border border-[#e4eaec]/90 bg-white/92 px-3 shadow-lg shadow-[#1d2b2d]/10 backdrop-blur-md transition-all sm:rounded-3xl sm:px-6">
                <div className="flex h-14 items-center justify-between gap-2 sm:h-[68px]">
                    {/* Brand / Logo */}
                    <Link
                        href="/"
                        className="group flex min-w-0 shrink items-center gap-2 sm:gap-3"
                    >
                        <img
                            src="/images/logo.png"
                            alt="Logo Yayasan Geliyat"
                            className="size-9 shrink-0 rounded-lg object-contain transition-transform group-hover:scale-105 sm:size-11 md:size-12"
                        />
                        <div className="flex min-w-0 flex-col">
                            <span className="truncate font-poppins text-base leading-tight font-bold tracking-wide text-[#1d2b2d] sm:text-lg">
                                GELIYAT
                            </span>
                            <span className="hidden truncate font-poppins text-[9px] leading-tight font-medium tracking-[1.2px] text-[#186972] uppercase min-[400px]:block sm:text-[10px] sm:tracking-[2px]">
                                {t(
                                    'Gerakan Peduli Yatim',
                                    'Orphan Care Movement',
                                )}
                            </span>
                        </div>
                    </Link>

                    {/* Desktop Navigation Links */}
                    <nav className="hidden items-center gap-5 md:flex lg:gap-6 xl:gap-8">
                        {navItems.map((item) => {
                            const label = t(item.labelId, item.labelEn);

                            if (item.href === '/kegiatan') {
                                return (
                                    <div
                                        key={item.href}
                                        className="group relative flex flex-col items-center py-2"
                                        onMouseEnter={() =>
                                            setKegiatanDropdownOpen(true)
                                        }
                                        onMouseLeave={() =>
                                            setKegiatanDropdownOpen(false)
                                        }
                                    >
                                        <div className="flex cursor-pointer items-center gap-0.5">
                                            <Link
                                                href="/kegiatan"
                                                prefetch={false}
                                                className={`font-poppins text-sm whitespace-nowrap transition-colors duration-150 lg:text-base ${
                                                    isKegiatanActive
                                                        ? 'font-bold text-[#14bace]'
                                                        : 'font-medium text-[#1d2b2d] hover:text-[#14bace]'
                                                }`}
                                            >
                                                {label}
                                            </Link>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setKegiatanDropdownOpen(
                                                        (prev) => !prev,
                                                    );
                                                    setProfilDropdownOpen(
                                                        false,
                                                    );
                                                }}
                                                aria-label={t(
                                                    'Buka submenu Kegiatan',
                                                    'Toggle Activities submenu',
                                                )}
                                                aria-expanded={
                                                    kegiatanDropdownOpen
                                                }
                                                className="rounded p-1 transition-colors hover:bg-slate-100"
                                            >
                                                <ChevronDown
                                                    className={`size-3.5 transition-transform duration-200 ${
                                                        kegiatanDropdownOpen
                                                            ? 'rotate-180 text-[#14bace]'
                                                            : 'text-slate-400 group-hover:text-[#14bace]'
                                                    }`}
                                                />
                                            </button>
                                        </div>

                                        <span
                                            className={`absolute bottom-0 h-[3px] rounded-full transition-all duration-200 ${
                                                isKegiatanActive
                                                    ? 'w-6 bg-[#14bace] opacity-100'
                                                    : 'w-0 bg-[#14bace] opacity-0 group-hover:w-4 group-hover:opacity-60'
                                            }`}
                                        />

                                        {/* Dropdown Menu Kegiatan */}
                                        <div
                                            className={`absolute top-full left-1/2 z-50 w-60 -translate-x-1/2 pt-2 transition-all duration-150 ${
                                                kegiatanDropdownOpen
                                                    ? 'pointer-events-auto visible translate-y-0 opacity-100'
                                                    : 'pointer-events-none invisible -translate-y-1 opacity-0'
                                            }`}
                                        >
                                            <div className="rounded-2xl border border-[#e4eaec] bg-white p-2 shadow-xl ring-1 ring-black/5">
                                                <Link
                                                    href="/kegiatan"
                                                    prefetch={false}
                                                    onClick={() =>
                                                        setKegiatanDropdownOpen(
                                                            false,
                                                        )
                                                    }
                                                    className={`flex flex-col rounded-xl px-3.5 py-2.5 transition-colors ${
                                                        url.startsWith(
                                                            '/kegiatan',
                                                        )
                                                            ? 'bg-[#e8f8fa] text-[#087f8c]'
                                                            : 'text-[#1d2b2d] hover:bg-slate-50'
                                                    }`}
                                                >
                                                    <span className="font-poppins text-xs font-bold">
                                                        {t(
                                                            'Berita Kegiatan',
                                                            'Activity News',
                                                        )}
                                                    </span>
                                                    <span className="text-[11px] text-slate-500">
                                                        {t(
                                                            'Aktivitas dan program yayasan.',
                                                            'Foundation activities and programs.',
                                                        )}
                                                    </span>
                                                </Link>
                                                <div className="my-1 border-t border-slate-100" />
                                                <Link
                                                    href="/berita-umum"
                                                    prefetch={false}
                                                    onClick={() =>
                                                        setKegiatanDropdownOpen(
                                                            false,
                                                        )
                                                    }
                                                    className={`flex flex-col rounded-xl px-3.5 py-2.5 transition-colors ${
                                                        url.startsWith(
                                                            '/berita-umum',
                                                        )
                                                            ? 'bg-[#e8f8fa] text-[#087f8c]'
                                                            : 'text-[#1d2b2d] hover:bg-slate-50'
                                                    }`}
                                                >
                                                    <span className="font-poppins text-xs font-bold">
                                                        {t(
                                                            'Berita Umum',
                                                            'General News',
                                                        )}
                                                    </span>
                                                    <span className="text-[11px] text-slate-500">
                                                        {t(
                                                            'Artikel, informasi, dan pengumuman.',
                                                            'Articles, information, and announcements.',
                                                        )}
                                                    </span>
                                                </Link>
                                            </div>
                                        </div>
                                    </div>
                                );
                            }

                            if (item.href === '/profil') {
                                return (
                                    <div
                                        key={item.href}
                                        className="group relative flex flex-col items-center py-2"
                                        onMouseEnter={() =>
                                            setProfilDropdownOpen(true)
                                        }
                                        onMouseLeave={() =>
                                            setProfilDropdownOpen(false)
                                        }
                                    >
                                        <div className="flex cursor-pointer items-center gap-0.5">
                                            <Link
                                                href="/profil"
                                                prefetch={false}
                                                className={`font-poppins text-sm whitespace-nowrap transition-colors duration-150 lg:text-base ${
                                                    isProfilActive
                                                        ? 'font-bold text-[#14bace]'
                                                        : 'font-medium text-[#1d2b2d] hover:text-[#14bace]'
                                                }`}
                                            >
                                                {label}
                                            </Link>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setProfilDropdownOpen(
                                                        (prev) => !prev,
                                                    );
                                                    setKegiatanDropdownOpen(
                                                        false,
                                                    );
                                                }}
                                                aria-label={t(
                                                    'Buka submenu Profil',
                                                    'Toggle Profile submenu',
                                                )}
                                                aria-expanded={
                                                    profilDropdownOpen
                                                }
                                                className="rounded p-1 transition-colors hover:bg-slate-100"
                                            >
                                                <ChevronDown
                                                    className={`size-3.5 transition-transform duration-200 ${
                                                        profilDropdownOpen
                                                            ? 'rotate-180 text-[#14bace]'
                                                            : 'text-slate-400 group-hover:text-[#14bace]'
                                                    }`}
                                                />
                                            </button>
                                        </div>

                                        <span
                                            className={`absolute bottom-0 h-[3px] rounded-full transition-all duration-200 ${
                                                isProfilActive
                                                    ? 'w-6 bg-[#14bace] opacity-100'
                                                    : 'w-0 bg-[#14bace] opacity-0 group-hover:w-4 group-hover:opacity-60'
                                            }`}
                                        />

                                        {/* Dropdown Menu Profil */}
                                        <div
                                            className={`absolute top-full left-1/2 z-50 w-60 -translate-x-1/2 pt-2 transition-all duration-150 ${
                                                profilDropdownOpen
                                                    ? 'pointer-events-auto visible translate-y-0 opacity-100'
                                                    : 'pointer-events-none invisible -translate-y-1 opacity-0'
                                            }`}
                                        >
                                            <div className="rounded-2xl border border-[#e4eaec] bg-white p-2 shadow-xl ring-1 ring-black/5">
                                                <Link
                                                    href="/profil"
                                                    prefetch={false}
                                                    onClick={() =>
                                                        setProfilDropdownOpen(
                                                            false,
                                                        )
                                                    }
                                                    className={`flex flex-col rounded-xl px-3.5 py-2.5 transition-colors ${
                                                        url === '/profil'
                                                            ? 'bg-[#e8f8fa] text-[#087f8c]'
                                                            : 'text-[#1d2b2d] hover:bg-slate-50'
                                                    }`}
                                                >
                                                    <span className="font-poppins text-xs font-bold">
                                                        {t(
                                                            'Profil Yayasan',
                                                            'Foundation Profile',
                                                        )}
                                                    </span>
                                                    <span className="text-[11px] text-slate-500">
                                                        {t(
                                                            'Visi, misi, dan latar belakang.',
                                                            'Vision, mission, and background.',
                                                        )}
                                                    </span>
                                                </Link>
                                                <div className="my-1 border-t border-slate-100" />
                                                <Link
                                                    href="/profil-pimpinan"
                                                    prefetch={false}
                                                    onClick={() =>
                                                        setProfilDropdownOpen(
                                                            false,
                                                        )
                                                    }
                                                    className={`flex flex-col rounded-xl px-3.5 py-2.5 transition-colors ${
                                                        url.startsWith(
                                                            '/profil-pimpinan',
                                                        )
                                                            ? 'bg-[#e8f8fa] text-[#087f8c]'
                                                            : 'text-[#1d2b2d] hover:bg-slate-50'
                                                    }`}
                                                >
                                                    <span className="font-poppins text-xs font-bold">
                                                        {t(
                                                            'Profil Pimpinan',
                                                            'Leadership Profile',
                                                        )}
                                                    </span>
                                                    <span className="text-[11px] text-slate-500">
                                                        {t(
                                                            'Ketua, Sekretaris, dan Bendahara Yayasan.',
                                                            'Chairperson, Secretary, and Treasurer.',
                                                        )}
                                                    </span>
                                                </Link>
                                            </div>
                                        </div>
                                    </div>
                                );
                            }

                            const active = isCurrent(item.match);
                            return (
                                <Link
                                    key={item.href}
                                    href={item.href}
                                    prefetch={false}
                                    className="group relative flex flex-col items-center py-2 font-poppins text-sm whitespace-nowrap lg:text-base"
                                >
                                    <span
                                        className={`transition-colors duration-150 ${
                                            active
                                                ? 'font-bold text-[#14bace]'
                                                : 'font-medium text-[#1d2b2d] hover:text-[#14bace]'
                                        }`}
                                    >
                                        {label}
                                    </span>
                                    <span
                                        className={`absolute bottom-0 h-[3px] rounded-full transition-all duration-200 ${
                                            active
                                                ? 'w-6 bg-[#14bace] opacity-100'
                                                : 'w-0 bg-[#14bace] opacity-0 group-hover:w-4 group-hover:opacity-60'
                                        }`}
                                    />
                                </Link>
                            );
                        })}
                    </nav>

                    {/* Actions: Language Switcher, Auth & Donasi CTA */}
                    <div className="hidden items-center gap-2.5 md:flex">
                        {/* Language Switcher Pill */}
                        <div
                            className="inline-flex items-center rounded-lg border border-[#e4eaec] bg-[#f7fcfd] p-0.5"
                            role="group"
                            aria-label="Pilih Bahasa / Select Language"
                        >
                            <Globe className="mr-1 ml-1.5 size-3.5 text-[#087f8c]" />
                            <button
                                type="button"
                                onClick={() => setLang('id')}
                                className={`rounded-md px-2 py-1 font-poppins text-[11px] font-bold transition-all ${
                                    lang === 'id'
                                        ? 'bg-[#14bace] text-white shadow-2xs'
                                        : 'text-slate-600 hover:text-[#087f8c]'
                                }`}
                                title="Bahasa Indonesia"
                            >
                                ID
                            </button>
                            <button
                                type="button"
                                onClick={() => setLang('en')}
                                className={`rounded-md px-2 py-1 font-poppins text-[11px] font-bold transition-all ${
                                    lang === 'en'
                                        ? 'bg-[#14bace] text-white shadow-2xs'
                                        : 'text-slate-600 hover:text-[#087f8c]'
                                }`}
                                title="English"
                            >
                                EN
                            </button>
                        </div>

                        <Link
                            href="/donasi"
                            prefetch={false}
                            className="flex items-center gap-2 rounded-lg bg-[#14bace] px-5 py-2.5 font-poppins text-sm font-semibold text-white shadow-sm transition-all duration-150 hover:bg-[#087f8c] active:scale-95 lg:text-base"
                        >
                            <span>{t('Donasi', 'Donate')}</span>
                            <ArrowRight className="size-4" />
                        </Link>
                    </div>

                    {/* Mobile Hamburger & Actions */}
                    <div className="flex shrink-0 items-center gap-1.5 sm:gap-2 md:hidden">
                        {/* Mobile Language Toggle */}
                        <div className="inline-flex items-center rounded-md border border-[#e4eaec] bg-[#f7fcfd] p-0.5">
                            <button
                                type="button"
                                onClick={() => setLang('id')}
                                className={`rounded px-1.5 py-1 font-poppins text-[10px] font-bold transition ${
                                    lang === 'id'
                                        ? 'bg-[#14bace] text-white'
                                        : 'text-slate-600'
                                }`}
                            >
                                ID
                            </button>
                            <button
                                type="button"
                                onClick={() => setLang('en')}
                                className={`rounded px-1.5 py-1 font-poppins text-[10px] font-bold transition ${
                                    lang === 'en'
                                        ? 'bg-[#14bace] text-white'
                                        : 'text-slate-600'
                                }`}
                            >
                                EN
                            </button>
                        </div>

                        <Link
                            href="/donasi"
                            prefetch={false}
                            className="inline-flex min-h-[34px] items-center justify-center rounded-lg bg-[#14bace] px-2.5 py-1.5 font-poppins text-xs font-semibold whitespace-nowrap text-white shadow-2xs transition hover:bg-[#087f8c] sm:px-3"
                        >
                            <span>{t('Donasi', 'Donate')}</span>
                        </Link>
                        <button
                            type="button"
                            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                            aria-label="Toggle menu navigasi"
                            aria-expanded={mobileMenuOpen}
                            className="inline-flex size-9 items-center justify-center rounded-lg text-[#1d2b2d] transition hover:bg-gray-100"
                        >
                            {mobileMenuOpen ? (
                                <X className="size-5" />
                            ) : (
                                <Menu className="size-5" />
                            )}
                        </button>
                    </div>
                </div>
            </div>

            {/* Mobile Dropdown Menu */}
            {mobileMenuOpen && (
                <div className="pointer-events-auto mx-auto mt-2 max-h-[calc(100dvh-5.5rem)] max-w-7xl animate-in space-y-1.5 overflow-y-auto rounded-2xl border border-[#e4eaec] bg-white/95 px-4 pt-3 pb-5 shadow-xl ring-1 ring-black/5 backdrop-blur-md duration-200 slide-in-from-top-2 md:hidden">
                    {navItems.map((item) => {
                        const label = t(item.labelId, item.labelEn);

                        if (item.href === '/kegiatan') {
                            return (
                                <div key={item.href} className="space-y-1">
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setMobileKegiatanOpen(
                                                !mobileKegiatanOpen,
                                            )
                                        }
                                        className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 font-poppins text-sm transition-colors ${
                                            isKegiatanActive
                                                ? 'bg-[#e8f8fa] font-semibold text-[#087f8c]'
                                                : 'text-[#1d2b2d] hover:bg-gray-50'
                                        }`}
                                    >
                                        <span>{label}</span>
                                        <ChevronDown
                                            className={`size-4 transition-transform duration-200 ${
                                                mobileKegiatanOpen
                                                    ? 'rotate-180'
                                                    : ''
                                            }`}
                                        />
                                    </button>

                                    {mobileKegiatanOpen && (
                                        <div className="ml-3 space-y-1 border-l-2 border-[#14bace]/40 pl-3">
                                            <Link
                                                href="/kegiatan"
                                                prefetch={false}
                                                onClick={() =>
                                                    setMobileMenuOpen(false)
                                                }
                                                className={`flex items-center justify-between rounded-lg px-3 py-2 font-poppins text-xs transition-colors ${
                                                    url.startsWith('/kegiatan')
                                                        ? 'bg-[#e8f8fa] font-semibold text-[#087f8c]'
                                                        : 'text-slate-600 hover:bg-gray-50'
                                                }`}
                                            >
                                                <span>
                                                    {t(
                                                        'Berita Kegiatan',
                                                        'Activity News',
                                                    )}
                                                </span>
                                                {url.startsWith(
                                                    '/kegiatan',
                                                ) && (
                                                    <span className="size-1.5 rounded-full bg-[#14bace]" />
                                                )}
                                            </Link>
                                            <Link
                                                href="/berita-umum"
                                                prefetch={false}
                                                onClick={() =>
                                                    setMobileMenuOpen(false)
                                                }
                                                className={`flex items-center justify-between rounded-lg px-3 py-2 font-poppins text-xs transition-colors ${
                                                    url.startsWith(
                                                        '/berita-umum',
                                                    )
                                                        ? 'bg-[#e8f8fa] font-semibold text-[#087f8c]'
                                                        : 'text-slate-600 hover:bg-gray-50'
                                                }`}
                                            >
                                                <span>
                                                    {t(
                                                        'Berita Umum',
                                                        'General News',
                                                    )}
                                                </span>
                                                {url.startsWith(
                                                    '/berita-umum',
                                                ) && (
                                                    <span className="size-1.5 rounded-full bg-[#14bace]" />
                                                )}
                                            </Link>
                                        </div>
                                    )}
                                </div>
                            );
                        }

                        if (item.href === '/profil') {
                            return (
                                <div key={item.href} className="space-y-1">
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setMobileProfilOpen(
                                                !mobileProfilOpen,
                                            )
                                        }
                                        className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 font-poppins text-sm transition-colors ${
                                            isProfilActive
                                                ? 'bg-[#e8f8fa] font-semibold text-[#087f8c]'
                                                : 'text-[#1d2b2d] hover:bg-gray-50'
                                        }`}
                                    >
                                        <span>{label}</span>
                                        <ChevronDown
                                            className={`size-4 transition-transform duration-200 ${
                                                mobileProfilOpen
                                                    ? 'rotate-180'
                                                    : ''
                                            }`}
                                        />
                                    </button>

                                    {mobileProfilOpen && (
                                        <div className="ml-3 space-y-1 border-l-2 border-[#14bace]/40 pl-3">
                                            <Link
                                                href="/profil"
                                                prefetch={false}
                                                onClick={() =>
                                                    setMobileMenuOpen(false)
                                                }
                                                className={`flex items-center justify-between rounded-lg px-3 py-2 font-poppins text-xs transition-colors ${
                                                    url === '/profil'
                                                        ? 'bg-[#e8f8fa] font-semibold text-[#087f8c]'
                                                        : 'text-slate-600 hover:bg-gray-50'
                                                }`}
                                            >
                                                <span>
                                                    {t(
                                                        'Profil Yayasan',
                                                        'Foundation Profile',
                                                    )}
                                                </span>
                                                {url === '/profil' && (
                                                    <span className="size-1.5 rounded-full bg-[#14bace]" />
                                                )}
                                            </Link>
                                            <Link
                                                href="/profil-pimpinan"
                                                prefetch={false}
                                                onClick={() =>
                                                    setMobileMenuOpen(false)
                                                }
                                                className={`flex items-center justify-between rounded-lg px-3 py-2 font-poppins text-xs transition-colors ${
                                                    url.startsWith(
                                                        '/profil-pimpinan',
                                                    )
                                                        ? 'bg-[#e8f8fa] font-semibold text-[#087f8c]'
                                                        : 'text-slate-600 hover:bg-gray-50'
                                                }`}
                                            >
                                                <span>
                                                    {t(
                                                        'Profil Pimpinan',
                                                        'Leadership Profile',
                                                    )}
                                                </span>
                                                {url.startsWith(
                                                    '/profil-pimpinan',
                                                ) && (
                                                    <span className="size-1.5 rounded-full bg-[#14bace]" />
                                                )}
                                            </Link>
                                        </div>
                                    )}
                                </div>
                            );
                        }

                        const active = isCurrent(item.match);
                        return (
                            <Link
                                key={item.href}
                                href={item.href}
                                prefetch={false}
                                onClick={() => setMobileMenuOpen(false)}
                                className={`flex items-center justify-between rounded-lg px-3 py-2.5 font-poppins text-sm transition-colors ${
                                    active
                                        ? 'bg-[#e8f8fa] font-semibold text-[#087f8c]'
                                        : 'text-[#1d2b2d] hover:bg-gray-50'
                                }`}
                            >
                                <span>{label}</span>
                                {active && (
                                    <span className="size-2 rounded-full bg-[#14bace]" />
                                )}
                            </Link>
                        );
                    })}
                </div>
            )}
        </header>
    );
}
