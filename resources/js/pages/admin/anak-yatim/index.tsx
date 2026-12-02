import { Head, Link, router, usePage } from '@inertiajs/react';
import { FormEvent, useEffect, useState } from 'react';
import { toast } from 'sonner';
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
import { Input } from '@/components/ui/input';
import {
    type AnakYatimItem,
    type BidangItem,
    countUploadedDocs,
    formatTanggalIndo,
    hitungUsia,
    jenjangBadgeColor,
    type PaginatedAnakYatim,
} from './types';

interface PageProps {
    anakYatim: PaginatedAnakYatim;
    stats: {
        sd: number;
        smp: number;
        sma: number;
        perguruan_tinggi: number;
        lainnya: number;
    };
    filters: {
        search: string;
        jenis_kelamin: string;
        jenjang: string;
        kelurahan: string;
    };
    jenjangList: string[];
    kelurahanList: string[];
    permissions: {
        is_super_admin: boolean;
        can_create: boolean;
        user_bidang: BidangItem | null;
    };
    flash?: {
        success?: string | null;
        error?: string | null;
    };
    [key: string]: unknown;
}

export default function AnakYatimAdmin() {
    const {
        anakYatim,
        stats,
        filters,
        jenjangList,
        kelurahanList,
        permissions,
        flash,
    } = usePage<PageProps>().props;

    // Filter state
    const [search, setSearch] = useState(filters.search || '');
    const [jenisKelamin, setJenisKelamin] = useState(
        filters.jenis_kelamin || '',
    );
    const [jenjang, setJenjang] = useState(filters.jenjang || '');
    const [kelurahan, setKelurahan] = useState(filters.kelurahan || '');
    const [isFiltering, setIsFiltering] = useState(false);

    // Delete modal state
    const [deletingItem, setDeletingItem] = useState<AnakYatimItem | null>(
        null,
    );
    const [isDeleting, setIsDeleting] = useState(false);

    // Flash notification banner
    const [bannerMessage, setBannerMessage] = useState<{
        type: 'success' | 'error';
        text: string;
    } | null>(null);

    useEffect(() => {
        if (flash?.success) {
            toast.success(flash.success);
            setBannerMessage({ type: 'success', text: flash.success });
        } else if (flash?.error) {
            toast.error(flash.error);
            setBannerMessage({ type: 'error', text: flash.error });
        }
    }, [flash]);

    const applyFilters = (overrides?: Partial<typeof filters>) => {
        const params: Record<string, string> = {
            search: overrides?.search !== undefined ? overrides.search : search,
            jenis_kelamin:
                overrides?.jenis_kelamin !== undefined
                    ? overrides.jenis_kelamin
                    : jenisKelamin,
            jenjang:
                overrides?.jenjang !== undefined ? overrides.jenjang : jenjang,
            kelurahan:
                overrides?.kelurahan !== undefined
                    ? overrides.kelurahan
                    : kelurahan,
        };

        Object.keys(params).forEach((key) => {
            if (!params[key]) {
                delete params[key];
            }
        });

        setIsFiltering(true);
        router.get('/admin/anak-yatim', params, {
            preserveState: true,
            preserveScroll: true,
            onFinish: () => setIsFiltering(false),
        });
    };

    const handleSearchSubmit = (e: FormEvent) => {
        e.preventDefault();
        applyFilters();
    };

    const handleResetFilters = () => {
        setSearch('');
        setJenisKelamin('');
        setJenjang('');
        setKelurahan('');
        setIsFiltering(true);
        router.get(
            '/admin/anak-yatim',
            {},
            {
                preserveState: true,
                preserveScroll: true,
                onFinish: () => setIsFiltering(false),
            },
        );
    };

    const hasActiveFilters = Boolean(
        search || jenisKelamin || jenjang || kelurahan,
    );

    const handleConfirmDelete = () => {
        if (!deletingItem) return;
        setIsDeleting(true);
        router.delete(`/admin/anak-yatim/${deletingItem.id}`, {
            preserveScroll: true,
            onFinish: () => {
                setIsDeleting(false);
                setDeletingItem(null);
            },
        });
    };

    return (
        <>
            <Head title="Pengelolaan Anak Yatim" />
            <div className="flex min-h-screen flex-col gap-6 bg-[#f8fafb] p-4 font-poppins text-slate-800 sm:p-6 lg:p-8">
                {/* Header Section */}
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight text-slate-800 sm:text-3xl">
                            Pengelolaan Data Anak Yatim
                        </h1>
                        <p className="mt-1 text-sm text-slate-500">
                            Kelola profil identitas, pendidikan, keluarga, dan
                            berkas dokumen anak binaan secara privat dan
                            terenkripsi.
                        </p>
                    </div>
                    {permissions.can_create && (
                        <Link
                            href="/admin/anak-yatim/create"
                            className="inline-flex h-9 w-fit items-center justify-center rounded-md bg-[#14bace] px-4 text-xs font-semibold text-white shadow-none transition hover:bg-[#0fa0ae] focus-visible:ring-2 focus-visible:ring-[#14bace]/30"
                        >
                            + Tambah Data Anak
                        </Link>
                    )}
                </div>

                {/* Flash Alert Banner */}
                {bannerMessage && (
                    <div
                        className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm transition-all ${
                            bannerMessage.type === 'success'
                                ? 'border-emerald-200 bg-emerald-50/80 text-emerald-800'
                                : 'border-rose-200 bg-rose-50/80 text-rose-800'
                        }`}
                    >
                        <span className="font-medium">
                            {bannerMessage.text}
                        </span>
                        <button
                            type="button"
                            onClick={() => setBannerMessage(null)}
                            className="rounded-md border border-current/20 px-2 py-0.5 text-xs font-medium hover:bg-black/5"
                        >
                            Tutup
                        </button>
                    </div>
                )}

                {/* Summary Cards berdasarkan Jenjang Pendidikan */}
                <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-5">
                    <div className="rounded-xl border border-t-4 border-[#e4eaec] border-t-[#14bace] bg-white p-3.5 shadow-2xs sm:p-5">
                        <span className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase sm:text-xs">
                            Anak SD
                        </span>
                        <p className="mt-1.5 text-xl font-bold text-slate-800 sm:mt-2 sm:text-2xl">
                            {stats.sd}
                        </p>
                    </div>

                    <div className="rounded-xl border border-t-4 border-[#e4eaec] border-t-[#087f8c] bg-white p-3.5 shadow-2xs sm:p-5">
                        <span className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase sm:text-xs">
                            Anak SMP
                        </span>
                        <p className="mt-1.5 text-xl font-bold text-slate-800 sm:mt-2 sm:text-2xl">
                            {stats.smp}
                        </p>
                    </div>

                    <div className="rounded-xl border border-t-4 border-[#e4eaec] border-t-indigo-500 bg-white p-3.5 shadow-2xs sm:p-5">
                        <span className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase sm:text-xs">
                            Anak SMA
                        </span>
                        <p className="mt-1.5 text-xl font-bold text-slate-800 sm:mt-2 sm:text-2xl">
                            {stats.sma}
                        </p>
                    </div>

                    <div className="rounded-xl border border-t-4 border-[#e4eaec] border-t-cyan-700 bg-white p-3.5 shadow-2xs sm:p-5">
                        <span className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase sm:text-xs">
                            Perguruan Tinggi
                        </span>
                        <p className="mt-1.5 text-xl font-bold text-slate-800 sm:mt-2 sm:text-2xl">
                            {stats.perguruan_tinggi}
                        </p>
                    </div>

                    <div className="col-span-2 rounded-xl border border-t-4 border-[#e4eaec] border-t-slate-400 bg-white p-3.5 shadow-2xs sm:p-5 lg:col-span-1">
                        <span className="text-[11px] font-semibold tracking-wide text-slate-500 uppercase sm:text-xs">
                            Lainnya
                        </span>
                        <p className="mt-1.5 text-xl font-bold text-slate-800 sm:mt-2 sm:text-2xl">
                            {stats.lainnya}
                        </p>
                    </div>
                </div>

                {/* Filter & Search Bar */}
                <div className="rounded-xl border border-[#e4eaec] bg-white p-4 shadow-2xs">
                    <form
                        onSubmit={handleSearchSubmit}
                        className="flex flex-col gap-3 lg:flex-row lg:items-center"
                    >
                        <div className="flex flex-1 items-center gap-2">
                            <Input
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Cari nama anak, ibu kandung, wali, telepon, atau kelurahan..."
                                className="h-9 border-[#cbebf0] bg-white text-xs text-slate-800 shadow-none placeholder:text-slate-400 focus-visible:border-[#14bace] focus-visible:ring-2 focus-visible:ring-[#14bace]/20"
                            />
                            <Button
                                type="submit"
                                disabled={isFiltering}
                                className="h-9 shrink-0 bg-[#087f8c] px-4 text-xs font-semibold text-white shadow-none hover:bg-[#066570]"
                            >
                                {isFiltering ? 'Mencari...' : 'Cari'}
                            </Button>
                        </div>

                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 xl:flex xl:flex-wrap xl:items-center">
                            <div className="min-w-0 xl:min-w-[165px]">
                                <BrandSelect
                                    ariaLabel="Filter Jenis Kelamin"
                                    value={jenisKelamin}
                                    onValueChange={(val) => {
                                        setJenisKelamin(val);
                                        applyFilters({ jenis_kelamin: val });
                                    }}
                                    options={[
                                        {
                                            value: '',
                                            label: 'Semua Jenis Kelamin',
                                        },
                                        { value: 'L', label: 'Laki-laki' },
                                        { value: 'P', label: 'Perempuan' },
                                    ]}
                                />
                            </div>

                            <div className="min-w-0 xl:min-w-[160px]">
                                <BrandSelect
                                    ariaLabel="Filter Jenjang Pendidikan"
                                    value={jenjang}
                                    onValueChange={(val) => {
                                        setJenjang(val);
                                        applyFilters({ jenjang: val });
                                    }}
                                    options={[
                                        { value: '', label: 'Semua Jenjang' },
                                        ...jenjangList.map((j) => ({
                                            value: j,
                                            label: j,
                                        })),
                                    ]}
                                />
                            </div>

                            <div className="min-w-0 xl:min-w-[165px]">
                                <BrandSelect
                                    ariaLabel="Filter Kelurahan"
                                    value={kelurahan}
                                    onValueChange={(val) => {
                                        setKelurahan(val);
                                        applyFilters({ kelurahan: val });
                                    }}
                                    options={[
                                        {
                                            value: '',
                                            label: 'Semua Kelurahan',
                                        },
                                        ...kelurahanList.map((k) => ({
                                            value: k,
                                            label: `Kel. ${k}`,
                                        })),
                                    ]}
                                />
                            </div>

                            {hasActiveFilters && (
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={handleResetFilters}
                                    className="h-9 border border-[#cbebf0] bg-[#f7fcfd] px-3 text-xs font-medium text-[#087f8c] shadow-none hover:bg-[#e8f8fa]"
                                >
                                    Reset Filter
                                </Button>
                            )}
                        </div>
                    </form>
                </div>

                {/* Data Table Card */}
                <div className="overflow-hidden rounded-xl border border-[#e4eaec] bg-white shadow-2xs">
                    {anakYatim.data.length === 0 ? (
                        <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
                            <h3 className="text-base font-semibold text-slate-800">
                                {hasActiveFilters
                                    ? 'Tidak ada data anak yang sesuai filter'
                                    : 'Belum ada data anak yatim binaan'}
                            </h3>
                            <p className="mt-1 max-w-md text-xs text-slate-500">
                                {hasActiveFilters
                                    ? 'Coba ubah kata kunci pencarian atau atur ulang filter untuk melihat data lainnya.'
                                    : 'Tambahkan data anak binaan baru untuk mulai mengelola pendataan secara aman.'}
                            </p>
                            <div className="mt-4 flex items-center gap-2">
                                {hasActiveFilters && (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={handleResetFilters}
                                        className="border border-[#cbebf0] bg-[#f7fcfd] text-xs font-medium text-[#087f8c] hover:bg-[#e8f8fa]"
                                    >
                                        Atur Ulang Filter
                                    </Button>
                                )}
                                {permissions.can_create && (
                                    <Link
                                        href="/admin/anak-yatim/create"
                                        className="inline-flex h-9 items-center justify-center rounded-md bg-[#14bace] px-4 text-xs font-semibold text-white shadow-none transition hover:bg-[#0fa0ae]"
                                    >
                                        + Tambah Data Anak
                                    </Link>
                                )}
                            </div>
                        </div>
                    ) : (
                        <>
                            <div className="overflow-x-auto">
                                <table className="w-full min-w-[780px] text-left text-sm text-slate-800">
                                    <thead className="border-b border-[#e4eaec] bg-[#f8fafb] text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
                                        <tr>
                                            <th className="px-5 py-3.5">
                                                Profil Anak
                                            </th>
                                            <th className="px-5 py-3.5">
                                                Pendidikan
                                            </th>
                                            <th className="px-5 py-3.5">
                                                Domisili & Keluarga
                                            </th>
                                            <th className="px-5 py-3.5">
                                                Status Santunan
                                            </th>
                                            <th className="px-5 py-3.5">
                                                Dokumen
                                            </th>
                                            <th className="px-5 py-3.5 text-right">
                                                Aksi
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-[#f0f4f5]">
                                        {anakYatim.data.map((item) => {
                                            const totalDocs = countUploadedDocs(
                                                item.dokumen,
                                            );
                                            return (
                                                <tr
                                                    key={item.id}
                                                    className="transition-colors hover:bg-[#f8fcfe]"
                                                >
                                                    <td className="px-5 py-4 align-top">
                                                        <div className="font-semibold text-slate-800">
                                                            {item.nama_lengkap}
                                                        </div>
                                                        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                                                            {item.anak_ke && (
                                                                <span className="font-medium text-[#087f8c]">
                                                                    Anak ke-
                                                                    {
                                                                        item.anak_ke
                                                                    }
                                                                </span>
                                                            )}
                                                            <span>•</span>
                                                            <span>
                                                                {item.jenis_kelamin ===
                                                                'L'
                                                                    ? 'Laki-laki'
                                                                    : 'Perempuan'}
                                                            </span>
                                                        </div>
                                                        <div className="mt-0.5 text-[11px] text-slate-500">
                                                            {item.tempat_lahir ||
                                                                '-'}
                                                            ,{' '}
                                                            {formatTanggalIndo(
                                                                item.tanggal_lahir,
                                                            )}
                                                            {hitungUsia(
                                                                item.tanggal_lahir,
                                                            ) &&
                                                                ` (${hitungUsia(item.tanggal_lahir)})`}
                                                        </div>
                                                    </td>

                                                    <td className="px-5 py-4 align-top">
                                                        <span
                                                            className={`inline-flex items-center rounded-md border px-2.5 py-0.5 text-[11px] font-semibold ${jenjangBadgeColor[item.jenjang] || 'border-slate-200 bg-slate-50 text-slate-700'}`}
                                                        >
                                                            {item.jenjang}
                                                        </span>
                                                    </td>

                                                    <td className="px-5 py-4 align-top">
                                                        <div className="text-xs font-semibold text-slate-800">
                                                            Kel.{' '}
                                                            {item.kelurahan}
                                                        </div>
                                                        {item.nama_ibu_kandung && (
                                                            <div className="mt-1 text-xs text-slate-600">
                                                                Ibu:{' '}
                                                                {
                                                                    item.nama_ibu_kandung
                                                                }
                                                            </div>
                                                        )}
                                                        <div className="mt-0.5 text-xs text-slate-500">
                                                            Wali:{' '}
                                                            {item.nama_wali}
                                                        </div>
                                                        {(item.no_telepon ||
                                                            item.no_telepon_wali) && (
                                                            <div className="mt-0.5 text-[11px] text-slate-500">
                                                                Telp:{' '}
                                                                {item.no_telepon ||
                                                                    item.no_telepon_wali}
                                                            </div>
                                                        )}
                                                    </td>

                                                    <td className="px-5 py-4 align-top">
                                                        <span
                                                            className={`inline-flex w-fit items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold capitalize ${
                                                                item.status_santunan ===
                                                                'menerima'
                                                                    ? 'border-teal-200 bg-[#e8f8fa] text-[#087f8c]'
                                                                    : 'border-amber-200 bg-amber-50 text-amber-700'
                                                            }`}
                                                        >
                                                            {item.status_santunan ===
                                                            'menerima'
                                                                ? 'Menerima'
                                                                : 'Menunggu'}
                                                        </span>
                                                    </td>

                                                    <td className="px-5 py-4 align-top">
                                                        <span
                                                            className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium ${
                                                                totalDocs === 4
                                                                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                                                                    : totalDocs >
                                                                        0
                                                                      ? 'border-[#cbebf0] bg-[#f7fcfd] text-[#087f8c]'
                                                                      : 'border-slate-200 bg-slate-50 text-slate-500'
                                                            }`}
                                                        >
                                                            {totalDocs}/4 berkas
                                                        </span>
                                                    </td>

                                                    <td className="px-5 py-4 text-right align-top">
                                                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                                                            <Link
                                                                href={`/admin/anak-yatim/${item.id}`}
                                                                className="inline-flex h-8 items-center justify-center rounded-md border border-[#cbebf0] bg-[#f7fcfd] px-2.5 text-xs font-medium text-[#087f8c] shadow-none transition hover:border-[#14bace] hover:bg-[#e8f8fa]"
                                                            >
                                                                Detail
                                                            </Link>

                                                            {item.can_update && (
                                                                <Link
                                                                    href={`/admin/anak-yatim/${item.id}/edit`}
                                                                    className="inline-flex h-8 items-center justify-center rounded-md border border-[#e4eaec] bg-white px-2.5 text-xs font-medium text-slate-700 shadow-none transition hover:bg-slate-50"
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
                                                                    className="h-8 border border-rose-200 bg-white px-2.5 text-xs font-medium text-rose-600 shadow-none hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
                                                                >
                                                                    Hapus
                                                                </Button>
                                                            )}
                                                        </div>
                                                    </td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>

                            {/* Pagination Footer */}
                            {anakYatim.last_page > 1 && (
                                <div className="flex flex-col items-center justify-between gap-3 border-t border-[#e4eaec] bg-white px-5 py-3.5 sm:flex-row">
                                    <span className="text-xs text-slate-500">
                                        Menampilkan{' '}
                                        <strong className="font-semibold text-slate-800">
                                            {anakYatim.from ?? 0}–
                                            {anakYatim.to ?? 0}
                                        </strong>{' '}
                                        dari{' '}
                                        <strong className="font-semibold text-slate-800">
                                            {anakYatim.total}
                                        </strong>{' '}
                                        data anak
                                    </span>

                                    <div className="flex flex-wrap items-center justify-center gap-1.5">
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            disabled={
                                                anakYatim.current_page <= 1
                                            }
                                            onClick={() => {
                                                const prevLink =
                                                    anakYatim.links[0]?.url;
                                                if (prevLink) {
                                                    router.get(
                                                        prevLink,
                                                        {},
                                                        {
                                                            preserveState: true,
                                                            preserveScroll: true,
                                                        },
                                                    );
                                                }
                                            }}
                                            className="h-8 border border-[#cbebf0] bg-[#f7fcfd] px-3 text-xs font-medium text-[#087f8c] shadow-none hover:bg-[#e8f8fa] disabled:opacity-40"
                                        >
                                            Sebelumnya
                                        </Button>

                                        <span className="px-3 text-xs font-medium text-slate-700">
                                            Hal. {anakYatim.current_page} /{' '}
                                            {anakYatim.last_page}
                                        </span>

                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            disabled={
                                                anakYatim.current_page >=
                                                anakYatim.last_page
                                            }
                                            onClick={() => {
                                                const nextLink =
                                                    anakYatim.links[
                                                        anakYatim.links.length -
                                                            1
                                                    ]?.url;
                                                if (nextLink) {
                                                    router.get(
                                                        nextLink,
                                                        {},
                                                        {
                                                            preserveState: true,
                                                            preserveScroll: true,
                                                        },
                                                    );
                                                }
                                            }}
                                            className="h-8 border border-[#cbebf0] bg-[#f7fcfd] px-3 text-xs font-medium text-[#087f8c] shadow-none hover:bg-[#e8f8fa] disabled:opacity-40"
                                        >
                                            Berikutnya
                                        </Button>
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                </div>
            </div>

            {/* Modal Konfirmasi Penghapusan */}
            <Dialog
                open={Boolean(deletingItem)}
                onOpenChange={(open) => {
                    if (!open) setDeletingItem(null);
                }}
            >
                <DialogContent className="max-h-[90vh] overflow-y-auto border border-[#e4eaec] bg-white font-poppins text-slate-800 shadow-xl sm:max-w-md">
                    {deletingItem && (
                        <>
                            <DialogHeader>
                                <DialogTitle className="text-base font-bold text-slate-800">
                                    Hapus Data Anak Binaan?
                                </DialogTitle>
                                <DialogDescription className="text-xs text-slate-600">
                                    Anda akan menghapus data{' '}
                                    <strong className="font-semibold text-slate-800">
                                        {deletingItem.nama_lengkap}
                                    </strong>
                                    .
                                </DialogDescription>
                            </DialogHeader>

                            {(deletingItem.donasi_count ?? 0) > 0 && (
                                <div className="rounded-lg border border-amber-200 bg-amber-50/80 p-3 text-xs text-amber-800">
                                    <strong>Perhatian Audit:</strong> Anak ini
                                    memiliki{' '}
                                    <strong>{deletingItem.donasi_count}</strong>{' '}
                                    riwayat donasi tercatat. Demi keutuhan audit
                                    keuangan, penghapusan fisik akan ditolak
                                    oleh sistem.
                                </div>
                            )}

                            <DialogFooter className="gap-2 pt-2">
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => setDeletingItem(null)}
                                    disabled={isDeleting}
                                    className="border border-[#e4eaec] bg-white text-xs font-medium text-slate-600 shadow-none hover:bg-slate-50 hover:text-slate-800"
                                >
                                    Batal
                                </Button>
                                <Button
                                    type="button"
                                    onClick={handleConfirmDelete}
                                    disabled={isDeleting}
                                    className="bg-rose-600 text-xs font-medium text-white shadow-none hover:bg-rose-700 focus-visible:ring-2 focus-visible:ring-rose-200"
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

AnakYatimAdmin.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: '/dashboard' },
        { title: 'Pengelolaan Anak Yatim', href: '/admin/anak-yatim' },
    ],
};
