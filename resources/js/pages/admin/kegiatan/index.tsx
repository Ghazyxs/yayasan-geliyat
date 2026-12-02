import { Head, Link, router, usePage } from '@inertiajs/react';
import { FormEvent, useEffect, useState } from 'react';
import { BrandSelect } from '@/components/admin/brand-select';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    type BidangOption,
    type ContentItem,
    decodePaginationLabel,
    KATEGORI_LIST,
    type PaginatedItems,
} from './types';

interface KegiatanPageProps {
    items?: PaginatedItems;
    stats?: {
        total: number;
        berita_kegiatan: number;
        berita_umum: number;
        tahun_ini: number;
    };
    filters?: {
        search: string;
        jenis: string;
        kategori: string;
        tahun: string;
    };
    tahunList?: number[];
    permissions?: {
        is_super_admin: boolean;
        can_create: boolean;
        user_bidang: BidangOption | null;
    };
    flash?: {
        success?: string | null;
        error?: string | null;
    };
    [key: string]: unknown;
}

const DEFAULT_PAGINATION: PaginatedItems = {
    data: [],
    current_page: 1,
    last_page: 1,
    per_page: 10,
    total: 0,
    from: null,
    to: null,
    links: [],
};

const DEFAULT_STATS = {
    total: 0,
    berita_kegiatan: 0,
    berita_umum: 0,
    tahun_ini: 0,
};

const DEFAULT_FILTERS = {
    search: '',
    jenis: '',
    kategori: '',
    tahun: '',
};

export default function KegiatanAdmin({
    items = DEFAULT_PAGINATION,
    stats = DEFAULT_STATS,
    filters = DEFAULT_FILTERS,
    tahunList = [],
    permissions = {
        is_super_admin: false,
        can_create: false,
        user_bidang: null,
    },
}: KegiatanPageProps) {
    const pageProps = usePage<{
        flash?: { success?: string | null; error?: string | null };
    }>().props;

    // Filter state
    const [searchInput, setSearchInput] = useState(filters.search ?? '');
    const [jenisFilter, setJenisFilter] = useState(filters.jenis ?? '');
    const [kategoriFilter, setKategoriFilter] = useState(
        filters.kategori ?? '',
    );
    const [tahunFilter, setTahunFilter] = useState(filters.tahun ?? '');

    // Delete modal
    const [deletingItem, setDeletingItem] = useState<ContentItem | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    useEffect(() => {
        setSearchInput(filters.search ?? '');
        setJenisFilter(filters.jenis ?? '');
        setKategoriFilter(filters.kategori ?? '');
        setTahunFilter(filters.tahun ?? '');
    }, [filters]);

    const applyFilters = (
        overrides: Partial<{
            search: string;
            jenis: string;
            kategori: string;
            tahun: string;
        }> = {},
    ) => {
        const next = {
            search: overrides.search ?? searchInput,
            jenis: overrides.jenis ?? jenisFilter,
            kategori: overrides.kategori ?? kategoriFilter,
            tahun: overrides.tahun ?? tahunFilter,
        };

        const query: Record<string, string> = {};
        Object.entries(next).forEach(([key, val]) => {
            if (val && val.trim() !== '') {
                query[key] = val.trim();
            }
        });

        router.get('/admin/kegiatan', query, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    };

    const handleSearchSubmit = (e: FormEvent) => {
        e.preventDefault();
        applyFilters({ search: searchInput });
    };

    const handleResetFilters = () => {
        setSearchInput('');
        setJenisFilter('');
        setKategoriFilter('');
        setTahunFilter('');
        router.get(
            '/admin/kegiatan',
            {},
            {
                preserveState: true,
                preserveScroll: true,
                replace: true,
            },
        );
    };

    const hasActiveFilters = Boolean(
        searchInput || jenisFilter || kategoriFilter || tahunFilter,
    );

    const handleConfirmDelete = () => {
        if (!deletingItem) return;
        setIsDeleting(true);

        const deleteUrl =
            deletingItem.jenis_konten === 'berita_umum'
                ? `/admin/berita-umum/${deletingItem.id}`
                : `/admin/kegiatan/${deletingItem.id}`;

        router.delete(deleteUrl, {
            preserveScroll: true,
            onFinish: () => {
                setIsDeleting(false);
                setDeletingItem(null);
            },
        });
    };

    return (
        <>
            <Head title="Pengelolaan Kegiatan & Berita" />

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

                {/* Header Section */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight text-slate-800 sm:text-3xl">
                            Pengelolaan Kegiatan & Berita
                        </h1>
                        <p className="mt-1 text-sm text-slate-500">
                            Publikasikan berita kegiatan dan berita umum yang
                            otomatis terhubung ke halaman utama serta Rekap
                            Kegiatan Tahunan.
                        </p>
                    </div>

                    {permissions.can_create && (
                        <Link
                            href="/admin/kegiatan/create"
                            className="inline-flex h-9 w-fit items-center justify-center rounded-md bg-[#14bace] px-4 text-xs font-semibold text-white shadow-xs transition hover:bg-[#0fa0ae]"
                        >
                            + Tambah Kegiatan
                        </Link>
                    )}
                </div>

                {/* Stat Cards */}
                <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
                    <div className="rounded-xl border border-t-4 border-[#e4eaec] border-t-[#14bace] bg-white p-3.5 shadow-2xs sm:p-4">
                        <span className="text-xs font-medium text-slate-500">
                            Total Publikasi
                        </span>
                        <p className="mt-1.5 text-xl font-bold text-slate-800 sm:mt-2 sm:text-2xl">
                            {stats.total}
                        </p>
                        <p className="mt-1 hidden text-[11px] text-slate-400 sm:block">
                            Seluruh berita kegiatan & berita umum
                        </p>
                    </div>

                    <div className="rounded-xl border border-t-4 border-[#e4eaec] border-t-[#087f8c] bg-white p-3.5 shadow-2xs sm:p-4">
                        <span className="text-xs font-medium text-slate-500">
                            Berita Kegiatan
                        </span>
                        <p className="mt-1.5 text-xl font-bold text-slate-800 sm:mt-2 sm:text-2xl">
                            {stats.berita_kegiatan}
                        </p>
                        <p className="mt-1 hidden text-[11px] text-[#087f8c] sm:block">
                            Terhubung ke Beranda & Laporan Tahunan
                        </p>
                    </div>

                    <div className="rounded-xl border border-t-4 border-[#e4eaec] border-t-sky-500 bg-white p-3.5 shadow-2xs sm:p-4">
                        <span className="text-xs font-medium text-slate-500">
                            Berita Umum
                        </span>
                        <p className="mt-1.5 text-xl font-bold text-slate-800 sm:mt-2 sm:text-2xl">
                            {stats.berita_umum}
                        </p>
                        <p className="mt-1 hidden text-[11px] text-slate-400 sm:block">
                            Artikel, pengumuman & informasi yayasan
                        </p>
                    </div>

                    <div className="rounded-xl border border-t-4 border-[#e4eaec] border-t-emerald-500 bg-white p-3.5 shadow-2xs sm:p-4">
                        <span className="text-xs font-medium text-slate-500">
                            Kegiatan Tahun Ini
                        </span>
                        <p className="mt-1.5 text-xl font-bold text-slate-800 sm:mt-2 sm:text-2xl">
                            {stats.tahun_ini}
                        </p>
                        <p className="mt-1 hidden text-[11px] text-emerald-700 sm:block">
                            Masuk ke Rekap Kegiatan Tahunan berjalan
                        </p>
                    </div>
                </div>

                {/* Filter & Search Bar */}
                <div className="rounded-xl border border-[#e4eaec] bg-white p-4 shadow-2xs">
                    <form
                        onSubmit={handleSearchSubmit}
                        className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12"
                    >
                        <div className="flex gap-2 sm:col-span-2 lg:col-span-5">
                            <input
                                type="text"
                                value={searchInput}
                                onChange={(e) => setSearchInput(e.target.value)}
                                placeholder="Cari judul kegiatan, lokasi, atau isi berita..."
                                className="h-9 w-full rounded-lg border border-[#cbebf0] bg-white px-3 text-xs text-slate-800 placeholder:text-slate-400 focus:border-[#14bace] focus:ring-2 focus:ring-[#14bace]/20 focus:outline-hidden"
                            />
                            <Button
                                type="submit"
                                className="h-9 shrink-0 bg-[#087f8c] px-4 text-xs font-semibold text-white shadow-none hover:bg-[#066570]"
                            >
                                Cari
                            </Button>
                        </div>

                        <div className="lg:col-span-2">
                            <BrandSelect
                                ariaLabel="Filter Jenis Konten"
                                value={jenisFilter}
                                onValueChange={(val) => {
                                    setJenisFilter(val);
                                    applyFilters({ jenis: val });
                                }}
                                options={[
                                    { value: '', label: 'Semua Jenis' },
                                    {
                                        value: 'berita_kegiatan',
                                        label: 'Berita Kegiatan',
                                    },
                                    {
                                        value: 'berita_umum',
                                        label: 'Berita Umum',
                                    },
                                ]}
                            />
                        </div>

                        <div className="lg:col-span-2">
                            <BrandSelect
                                ariaLabel="Filter Kategori Bidang"
                                value={kategoriFilter}
                                onValueChange={(val) => {
                                    setKategoriFilter(val);
                                    applyFilters({ kategori: val });
                                }}
                                options={[
                                    { value: '', label: 'Semua Bidang' },
                                    ...KATEGORI_LIST.map((k) => ({
                                        value: k,
                                        label: k,
                                    })),
                                ]}
                            />
                        </div>

                        <div className="flex items-center gap-2 sm:col-span-2 lg:col-span-3">
                            <div className="flex-1">
                                <BrandSelect
                                    ariaLabel="Filter Tahun"
                                    value={tahunFilter}
                                    onValueChange={(val) => {
                                        setTahunFilter(val);
                                        applyFilters({ tahun: val });
                                    }}
                                    options={[
                                        { value: '', label: 'Semua Tahun' },
                                        ...tahunList.map((yr) => ({
                                            value: String(yr),
                                            label: `Tahun ${yr}`,
                                        })),
                                    ]}
                                />
                            </div>

                            {hasActiveFilters && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={handleResetFilters}
                                    className="h-9 shrink-0 border-[#cbebf0] bg-[#f7fcfd] px-3 text-xs font-medium text-[#087f8c] shadow-none hover:bg-[#e8f8fa]"
                                >
                                    Reset
                                </Button>
                            )}
                        </div>
                    </form>
                </div>

                {/* Data Table */}
                <div className="overflow-hidden rounded-xl border border-[#e4eaec] bg-white shadow-2xs">
                    <div className="overflow-x-auto">
                        <table className="w-full min-w-[780px] border-collapse text-left text-xs">
                            <thead>
                                <tr className="border-b border-[#e4eaec] bg-[#f8fafb] text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                                    <th className="px-4 py-3.5">
                                        Judul & Ringkasan
                                    </th>
                                    <th className="px-4 py-3.5">
                                        Jenis & Kategori
                                    </th>
                                    <th className="px-4 py-3.5">
                                        Tanggal & Lokasi
                                    </th>
                                    <th className="px-4 py-3.5">Dokumentasi</th>
                                    <th className="px-4 py-3.5 text-right">
                                        Aksi
                                    </th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[#e4eaec]">
                                {items.data.length === 0 ? (
                                    <tr>
                                        <td
                                            colSpan={5}
                                            className="px-4 py-12 text-center text-sm text-slate-500"
                                        >
                                            <div className="mx-auto flex max-w-sm flex-col items-center gap-2">
                                                <p className="font-semibold text-slate-700">
                                                    Belum ada data kegiatan atau
                                                    berita
                                                </p>
                                                <p className="text-xs text-slate-400">
                                                    Klik tombol &ldquo;Tambah
                                                    Kegiatan&rdquo; untuk
                                                    mempublikasikan Berita
                                                    Kegiatan maupun Berita Umum.
                                                </p>
                                            </div>
                                        </td>
                                    </tr>
                                ) : (
                                    items.data.map((item) => {
                                        const detailHref =
                                            item.jenis_konten === 'berita_umum'
                                                ? `/admin/berita-umum/${item.id}`
                                                : `/admin/kegiatan/${item.id}`;
                                        const editHref = `${detailHref}/edit`;

                                        return (
                                            <tr
                                                key={item.uid}
                                                className="transition hover:bg-slate-50/70"
                                            >
                                                {/* Judul & Thumbnail */}
                                                <td className="px-4 py-3.5 align-top">
                                                    <div className="flex items-start gap-3">
                                                        {item.gambar_url ? (
                                                            <img
                                                                src={
                                                                    item.gambar_url
                                                                }
                                                                alt={item.judul}
                                                                className="size-12 shrink-0 rounded-lg border border-[#e4eaec] object-cover"
                                                            />
                                                        ) : (
                                                            <div className="flex size-12 shrink-0 items-center justify-center rounded-lg border border-[#e4eaec] bg-[#f7fcfd] text-[10px] font-semibold text-[#087f8c]">
                                                                Foto
                                                            </div>
                                                        )}
                                                        <div className="min-w-0">
                                                            <div className="font-semibold text-slate-800">
                                                                {item.judul}
                                                            </div>
                                                            <p className="mt-0.5 line-clamp-2 max-w-md text-[11px] text-slate-500">
                                                                {item.ringkasan}
                                                            </p>
                                                        </div>
                                                    </div>
                                                </td>

                                                {/* Jenis & Kategori */}
                                                <td className="px-4 py-3.5 align-top">
                                                    <div className="flex flex-col gap-1">
                                                        <span
                                                            className={`inline-flex w-fit items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                                                                item.jenis_konten ===
                                                                'berita_kegiatan'
                                                                    ? 'border-[#cbebf0] bg-[#e8f8fa] text-[#087f8c]'
                                                                    : 'border-sky-200 bg-sky-50 text-sky-700'
                                                            }`}
                                                        >
                                                            {item.jenis_konten ===
                                                            'berita_kegiatan'
                                                                ? 'Berita Kegiatan'
                                                                : 'Berita Umum'}
                                                        </span>
                                                        <span className="text-[11px] font-medium text-slate-600">
                                                            {item.bidang
                                                                ?.nama ||
                                                                item.kategori}
                                                        </span>
                                                    </div>
                                                </td>

                                                {/* Tanggal & Lokasi */}
                                                <td className="px-4 py-3.5 align-top">
                                                    <div className="font-medium text-slate-800">
                                                        {item.tanggal_formatted}
                                                    </div>
                                                    {item.lokasi ? (
                                                        <div className="mt-0.5 max-w-[200px] truncate text-[11px] text-slate-500">
                                                            {item.lokasi}
                                                        </div>
                                                    ) : (
                                                        <div className="mt-0.5 text-[11px] text-slate-400">
                                                            Publikasi Informasi
                                                        </div>
                                                    )}
                                                </td>

                                                {/* Dokumentasi */}
                                                <td className="px-4 py-3.5 align-top">
                                                    {item.jenis_konten ===
                                                    'berita_kegiatan' ? (
                                                        <span className="inline-flex items-center rounded-md border border-[#e4eaec] bg-[#f8fafb] px-2 py-0.5 text-[11px] font-medium text-slate-600">
                                                            {
                                                                item.dokumentasi
                                                                    .length
                                                            }{' '}
                                                            foto galeri
                                                        </span>
                                                    ) : (
                                                        <span className="text-[11px] text-slate-400">
                                                            {item.gambar_url
                                                                ? '1 foto utama'
                                                                : 'Tanpa foto'}
                                                        </span>
                                                    )}
                                                </td>

                                                {/* Aksi */}
                                                <td className="px-4 py-3.5 text-right align-top">
                                                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                                                        <Link
                                                            href={detailHref}
                                                            className="inline-flex h-7 items-center justify-center rounded-md border border-[#cbebf0] bg-[#f7fcfd] px-2.5 text-[11px] font-medium text-[#087f8c] shadow-none transition hover:bg-[#e8f8fa]"
                                                        >
                                                            Detail
                                                        </Link>

                                                        {item.can_update && (
                                                            <Link
                                                                href={editHref}
                                                                className="inline-flex h-7 items-center justify-center rounded-md border border-[#e4eaec] bg-white px-2.5 text-[11px] font-medium text-slate-700 shadow-none transition hover:bg-slate-50"
                                                            >
                                                                Edit
                                                            </Link>
                                                        )}

                                                        {item.can_delete && (
                                                            <Button
                                                                type="button"
                                                                variant="outline"
                                                                size="sm"
                                                                onClick={() =>
                                                                    setDeletingItem(
                                                                        item,
                                                                    )
                                                                }
                                                                className="h-7 border-rose-200 bg-white px-2.5 text-[11px] font-medium text-rose-600 shadow-none hover:bg-rose-50 hover:text-rose-700"
                                                            >
                                                                Hapus
                                                            </Button>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>

                    {/* Pagination Footer */}
                    {items.total > 0 && (
                        <div className="flex flex-col items-center justify-between gap-3 border-t border-[#e4eaec] bg-[#f8fafb] px-4 py-3 text-xs text-slate-500 sm:flex-row">
                            <div>
                                Menampilkan{' '}
                                <span className="font-semibold text-slate-700">
                                    {items.from ?? 0}
                                </span>{' '}
                                –{' '}
                                <span className="font-semibold text-slate-700">
                                    {items.to ?? 0}
                                </span>{' '}
                                dari{' '}
                                <span className="font-semibold text-slate-700">
                                    {items.total}
                                </span>{' '}
                                publikasi
                            </div>

                            {items.last_page > 1 && (
                                <div className="flex flex-wrap items-center gap-1">
                                    {items.links.map((link, idx) => {
                                        const label = decodePaginationLabel(
                                            link.label,
                                        );
                                        if (!link.url) {
                                            return (
                                                <span
                                                    key={idx}
                                                    className="rounded-lg border border-[#e4eaec] bg-slate-50 px-2.5 py-1 text-xs text-slate-300"
                                                >
                                                    {label}
                                                </span>
                                            );
                                        }

                                        return (
                                            <button
                                                key={idx}
                                                type="button"
                                                onClick={() =>
                                                    router.get(
                                                        link.url!,
                                                        {},
                                                        {
                                                            preserveState: true,
                                                            preserveScroll: true,
                                                        },
                                                    )
                                                }
                                                className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                                                    link.active
                                                        ? 'border-[#14bace] bg-[#14bace] text-white'
                                                        : 'border-[#cbebf0] bg-[#f7fcfd] text-[#087f8c] hover:bg-[#e8f8fa]'
                                                }`}
                                            >
                                                {label}
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>

            {/* MODAL KONFIRMASI HAPUS */}
            <Dialog
                open={deletingItem !== null}
                onOpenChange={(open) => !open && setDeletingItem(null)}
            >
                <DialogContent className="max-h-[90vh] overflow-y-auto border-[#e4eaec] bg-white font-poppins text-slate-800 sm:max-w-md">
                    {deletingItem && (
                        <>
                            <DialogHeader>
                                <DialogTitle className="text-base font-bold text-slate-800">
                                    Hapus{' '}
                                    {deletingItem.jenis_konten === 'berita_umum'
                                        ? 'Berita Umum'
                                        : 'Berita Kegiatan'}
                                    ?
                                </DialogTitle>
                                <DialogDescription className="text-xs text-slate-600">
                                    Anda akan menghapus{' '}
                                    <strong className="font-semibold text-slate-800">
                                        {deletingItem.judul}
                                    </strong>
                                    . Publikasi ini juga akan dihapus dari
                                    halaman publik website dan Rekap Tahunan.
                                </DialogDescription>
                            </DialogHeader>

                            <DialogFooter className="gap-2 pt-2">
                                <Button
                                    type="button"
                                    variant="outline"
                                    disabled={isDeleting}
                                    onClick={() => setDeletingItem(null)}
                                    className="border-[#e4eaec] bg-white text-xs font-medium text-slate-600 shadow-none hover:bg-slate-50"
                                >
                                    Batal
                                </Button>
                                <Button
                                    type="button"
                                    disabled={isDeleting}
                                    onClick={handleConfirmDelete}
                                    className="bg-rose-600 text-xs font-semibold text-white shadow-none hover:bg-rose-700"
                                >
                                    {isDeleting
                                        ? 'Menghapus...'
                                        : 'Ya, Hapus Data'}
                                </Button>
                            </DialogFooter>
                        </>
                    )}
                </DialogContent>
            </Dialog>
        </>
    );
}

KegiatanAdmin.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: '/dashboard' },
        { title: 'Pengelolaan Kegiatan', href: '/admin/kegiatan' },
    ],
};
