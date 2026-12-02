import { Head, Link, usePage } from '@inertiajs/react';
import {
    DualAreaChart,
    KelurahanSpiderChart,
    SingleAreaChart,
    type MonthlyFinancePoint,
    type MonthlyTotalPoint,
    type SebaranKelurahanData,
} from '@/components/dashboard-charts';
import type { User } from '@/types';

interface RingkasanPos {
    masuk: number;
    keluar: number;
    saldo: number;
}

interface RingkasanKonsolidasi {
    total_pemasukan: number;
    total_pengeluaran: number;
    saldo_bersih: number;
    belum_terklasifikasi: number;
}

interface RingkasanKeuangan {
    donasi: RingkasanPos;
    operasional: RingkasanPos;
    konsolidasi: RingkasanKonsolidasi;
}

interface DashboardProps {
    isSuperAdmin?: boolean;
    ringkasanKeuangan?: RingkasanKeuangan | null;
    totalAnakYatim?: number;
    totalDonasiMasuk?: number;
    trenAnakYatim?: MonthlyTotalPoint[];
    trenDonasiMasuk?: MonthlyTotalPoint[];
    trenKeuanganOperasional?: MonthlyFinancePoint[];
    sebaranKelurahan?: SebaranKelurahanData;
    namaBidang?: string;
}

const DEFAULT_KELURAHAN_DATA: SebaranKelurahanData = {
    items: [
        { kelurahan: 'Cigending', count: 0, percent: '0%' },
        { kelurahan: 'Pasanggrahan', count: 0, percent: '0%' },
        { kelurahan: 'Pasir Endah', count: 0, percent: '0%' },
        { kelurahan: 'Pasirjati', count: 0, percent: '0%' },
        { kelurahan: 'Pasirwangi', count: 0, percent: '0%' },
    ],
    lainnya: 0,
    total: 0,
};

export default function Dashboard({
    isSuperAdmin: serverIsSuperAdmin,
    ringkasanKeuangan = null,
    totalAnakYatim = 0,
    totalDonasiMasuk = 0,
    trenAnakYatim = [],
    trenDonasiMasuk = [],
    trenKeuanganOperasional = [],
    sebaranKelurahan = DEFAULT_KELURAHAN_DATA,
}: DashboardProps) {
    const { auth, appEnv } = usePage().props as unknown as {
        auth: { user: User };
        appEnv?: string;
    };
    const user = auth?.user;
    const isSuperAdmin = serverIsSuperAdmin ?? user?.role === 'super_admin';
    const isLocalEnv = (appEnv ?? 'production') === 'local';

    const formatRupiah = (val: number) => {
        const prefix = val < 0 ? '-Rp' : 'Rp';
        return prefix + new Intl.NumberFormat('id-ID').format(Math.abs(val));
    };

    return (
        <div className="flex min-h-screen flex-col gap-6 bg-[#f7f9fa] p-4 font-poppins text-[#1d2b2d] sm:gap-8 sm:p-6 md:p-8">
            <Head
                title={`Dashboard - ${isSuperAdmin ? 'Super Admin' : 'Admin Bidang'}`}
            />

            {/* Top Greeting Header */}
            <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
                <div className="min-w-0">
                    <h1 className="text-xl font-bold tracking-tight text-[#1b2929] sm:text-3xl">
                        Selamat datang, {user?.name || 'Pengurus'}.
                    </h1>
                    <p className="mt-1.5 text-xs text-[#718083] sm:text-sm">
                        {isSuperAdmin
                            ? 'Pantau perkembangan anak binaan, amanah donasi, dan arus kas yayasan secara terpadu.'
                            : 'Pantau perkembangan anak binaan dan donasi masuk sebagai Admin Bidang secara terpadu.'}
                    </p>
                </div>

                {/* Role Switcher & User Account Card */}
                <div className="flex flex-wrap items-center gap-2">
                    {isLocalEnv && (
                        <div
                            className="flex flex-wrap items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 p-1 text-xs shadow-xs"
                            title="Dev only — tidak tampil di production"
                        >
                            <span className="px-2 text-[10px] font-medium text-amber-500">
                                Uji Peran:
                            </span>
                            <a
                                href="/switch-role/super_admin"
                                className={`rounded-lg px-2.5 py-1 font-medium transition-colors ${
                                    isSuperAdmin
                                        ? 'bg-[#14bace] font-semibold text-white'
                                        : 'text-gray-600 hover:bg-gray-100'
                                }`}
                                title="Beralih ke Super Admin (Ketua)"
                            >
                                Super Admin
                            </a>
                            <a
                                href="/switch-role/admin"
                                className={`rounded-lg px-2.5 py-1 font-medium transition-colors ${
                                    !isSuperAdmin
                                        ? 'bg-[#14bace] font-semibold text-white'
                                        : 'text-gray-600 hover:bg-gray-100'
                                }`}
                                title="Beralih ke Admin Bidang"
                            >
                                Admin Bidang
                            </a>
                        </div>
                    )}

                    <div className="flex max-w-full min-w-0 items-center gap-2.5 rounded-xl border border-[#e4eaec] bg-white px-3 py-1.5 shadow-2xs sm:gap-3">
                        <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#e8f8fa] font-bold text-[#087f8c]">
                            {user?.name ? user.name.charAt(0) : 'U'}
                        </div>
                        <div className="min-w-0 text-left text-xs">
                            <span className="block truncate font-semibold text-[#1b2929]">
                                {user?.name}
                            </span>
                            <span className="text-[10px] text-gray-500">
                                {isSuperAdmin ? 'Super Admin' : 'Admin Bidang'}
                            </span>
                        </div>
                        <Link
                            href="/logout"
                            method="post"
                            as="button"
                            className="ml-1 shrink-0 rounded-lg px-2 py-1 text-[11px] font-semibold text-rose-500 transition-colors hover:bg-rose-50 hover:text-rose-700 sm:ml-2"
                            title="Keluar Akun"
                        >
                            Keluar
                        </Link>
                    </div>
                </div>
            </div>

            {/* SUPER ADMIN VIEW */}
            {isSuperAdmin && ringkasanKeuangan ? (
                <>
                    {/* Row 1: Total Anak Yatim Binaan + Total Donasi Masuk (dengan Grafik 6 Bulan) */}
                    <div className="grid grid-cols-1 gap-5 sm:gap-6 lg:grid-cols-2">
                        {/* Card 1: Total Anak Yatim Binaan */}
                        <div className="flex flex-col justify-between rounded-2xl border border-[#e4eaec] bg-white p-4 shadow-xs sm:p-6">
                            <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0 flex-1">
                                    <span className="block text-[11px] font-semibold tracking-wider text-[#718083] uppercase">
                                        Total Anak Yatim Binaan
                                    </span>
                                    <div className="mt-1 flex flex-wrap items-baseline gap-2">
                                        <span className="text-2xl font-bold text-[#1b2929] sm:text-3xl">
                                            {totalAnakYatim}
                                        </span>
                                        <span className="text-xs font-medium text-[#087f8c]">
                                            Anak binaan aktif
                                        </span>
                                    </div>
                                </div>
                                <Link
                                    href="/admin/anak-yatim"
                                    className="inline-flex items-center rounded-xl border border-[#cbebf0] bg-[#e8f8fa] px-3 py-1.5 text-xs font-semibold text-[#087f8c] transition-colors hover:bg-[#d5f2f6]"
                                >
                                    <span>Detail</span>
                                </Link>
                            </div>

                            <div className="mt-5 border-t border-[#f0f4f5] pt-4">
                                <p className="mb-2 text-[11px] font-medium text-slate-400">
                                    Pertumbuhan kumulatif 6 bulan terakhir
                                </p>
                                <SingleAreaChart
                                    data={trenAnakYatim}
                                    accentColor="#14bace"
                                    valueLabel="Total Anak"
                                    formatValue={(val) => `${val} anak`}
                                />
                            </div>
                        </div>

                        {/* Card 2: Total Donasi Masuk */}
                        <div className="flex flex-col justify-between rounded-2xl border border-[#e4eaec] bg-white p-4 shadow-xs sm:p-6">
                            <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0 flex-1">
                                    <span className="block text-[11px] font-semibold tracking-wider text-emerald-700 uppercase">
                                        Total Donasi Masuk
                                    </span>
                                    <div className="mt-1 flex flex-wrap items-baseline gap-2">
                                        <span className="text-2xl font-bold break-words text-emerald-700 sm:text-3xl">
                                            {formatRupiah(
                                                ringkasanKeuangan.donasi.masuk,
                                            )}
                                        </span>
                                        <span className="text-xs font-medium text-emerald-600">
                                            Donasi terverifikasi
                                        </span>
                                    </div>
                                </div>
                                <Link
                                    href="/admin/donasi"
                                    className="inline-flex shrink-0 items-center rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-100"
                                >
                                    <span>Detail</span>
                                </Link>
                            </div>

                            <div className="mt-5 border-t border-[#f0f4f5] pt-4">
                                <p className="mb-2 text-[11px] font-medium text-slate-400">
                                    Arus donasi masuk 6 bulan terakhir
                                </p>
                                <SingleAreaChart
                                    data={trenDonasiMasuk}
                                    accentColor="#10b981"
                                    valueLabel="Donasi Masuk"
                                    formatValue={formatRupiah}
                                />
                            </div>
                        </div>
                    </div>

                    {/* Alert Transaksi Belum Terklasifikasi (sumber_dana = NULL) jika ada */}
                    {ringkasanKeuangan.konsolidasi.belum_terklasifikasi > 0 && (
                        <div className="rounded-2xl border border-amber-300 bg-amber-50/80 p-4 text-xs text-amber-800 shadow-xs">
                            <div>
                                <span className="font-semibold">
                                    Pemberitahuan Transaksi Belum
                                    Terklasifikasi:
                                </span>
                                <p className="mt-0.5">
                                    Terdapat transaksi valid senilai{' '}
                                    <strong>
                                        {formatRupiah(
                                            ringkasanKeuangan.konsolidasi
                                                .belum_terklasifikasi,
                                        )}
                                    </strong>{' '}
                                    dengan sumber dana belum ditentukan (
                                    <code>sumber_dana = NULL</code>). Nilai ini{' '}
                                    <strong>tidak dimasukkan</strong> ke dalam
                                    saldo Dana Donasi maupun Keuangan
                                    Operasional sampai diklasifikasikan.
                                </p>
                            </div>
                        </div>
                    )}

                    {/* Row 2: Keuangan Operasional Yayasan (Non-Donasi) + Grafik Pemasukan & Pengeluaran */}
                    <div className="rounded-2xl border border-[#e4eaec] bg-white p-4 shadow-xs sm:p-6">
                        <div className="flex flex-col gap-2 border-b border-[#f0f4f5] pb-4 sm:flex-row sm:items-center sm:justify-between">
                            <div>
                                <h2 className="text-base font-bold text-[#1b2929]">
                                    Keuangan Operasional Yayasan
                                </h2>
                                <p className="mt-0.5 text-xs text-[#718083]">
                                    Ringkasan pemasukan, pengeluaran, dan total
                                    keuangan operasional yayasan di luar dana
                                    donasi.
                                </p>
                            </div>
                            <span className="w-fit shrink-0 rounded-full border border-[#cbebf0] bg-[#e8f8fa] px-3 py-1 text-[11px] font-semibold text-[#087f8c]">
                                Operasional Non-Donasi
                            </span>
                        </div>

                        <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
                            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4">
                                <span className="block text-[11px] font-medium text-slate-500">
                                    Pemasukan
                                </span>
                                <p className="mt-1 text-xl font-bold text-emerald-600">
                                    {formatRupiah(
                                        ringkasanKeuangan.operasional.masuk,
                                    )}
                                </p>
                                <span className="text-[10px] text-slate-400">
                                    Pemasukan operasional non-donasi
                                </span>
                            </div>

                            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4">
                                <span className="block text-[11px] font-medium text-slate-500">
                                    Pengeluaran
                                </span>
                                <p className="mt-1 text-xl font-bold text-rose-600">
                                    {formatRupiah(
                                        ringkasanKeuangan.operasional.keluar,
                                    )}
                                </p>
                                <span className="text-[10px] text-slate-400">
                                    Biaya operasional yayasan
                                </span>
                            </div>

                            <div className="rounded-xl border border-[#cbebf0] bg-[#e8f8fa]/70 p-4">
                                <span className="block text-[11px] font-semibold text-[#087f8c]">
                                    Total Keuangan Yayasan
                                </span>
                                <p className="mt-1 text-xl font-bold text-[#087f8c]">
                                    {formatRupiah(
                                        ringkasanKeuangan.operasional.saldo,
                                    )}
                                </p>
                                <span className="text-[10px] text-[#087f8c]">
                                    Saldo bersih operasional (non-donasi)
                                </span>
                            </div>
                        </div>

                        <div className="mt-6 border-t border-[#f0f4f5] pt-5">
                            <DualAreaChart
                                data={trenKeuanganOperasional}
                                formatCurrency={formatRupiah}
                            />
                        </div>
                    </div>

                    {/* Row 3: Spider Chart Sebaran 5 Kelurahan */}
                    <div className="rounded-2xl border border-[#e4eaec] bg-white p-6 shadow-xs">
                        <div className="mb-6 flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                            <div>
                                <h3 className="text-base font-semibold text-[#1b2929]">
                                    Sebaran Anak Binaan Aktif per Kelurahan
                                </h3>
                                <p className="mt-0.5 text-xs text-[#718083]">
                                    Distribusi {sebaranKelurahan.total} anak
                                    binaan aktif pada 5 kelurahan binaan utama
                                </p>
                            </div>
                        </div>

                        <KelurahanSpiderChart data={sebaranKelurahan} />
                    </div>
                </>
            ) : (
                /* REGULAR ADMIN BIDANG VIEW: Strictly scoped without global operational finance figures */
                <>
                    {/* Row 1: Total Anak Yatim Binaan + Total Donasi Masuk (Scoped per Bidang) */}
                    <div className="grid grid-cols-1 gap-5 sm:gap-6 lg:grid-cols-2">
                        {/* Card 1: Total Anak Yatim Binaan */}
                        <div className="flex flex-col justify-between rounded-2xl border border-[#e4eaec] bg-white p-4 shadow-xs sm:p-6">
                            <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0 flex-1">
                                    <span className="block text-[11px] font-semibold tracking-wider text-[#718083] uppercase">
                                        Total Anak Yatim Binaan
                                    </span>
                                    <div className="mt-1 flex flex-wrap items-baseline gap-2">
                                        <span className="text-2xl font-bold text-[#1b2929] sm:text-3xl">
                                            {totalAnakYatim}
                                        </span>
                                        <span className="text-xs font-medium text-[#087f8c]">
                                            Anak binaan aktif
                                        </span>
                                    </div>
                                </div>
                                <Link
                                    href="/admin/anak-yatim"
                                    className="inline-flex shrink-0 items-center rounded-xl border border-[#cbebf0] bg-[#e8f8fa] px-3 py-1.5 text-xs font-semibold text-[#087f8c] transition-colors hover:bg-[#d5f2f6]"
                                >
                                    <span>Detail</span>
                                </Link>
                            </div>

                            <div className="mt-5 border-t border-[#f0f4f5] pt-4">
                                <p className="mb-2 text-[11px] font-medium text-slate-400">
                                    Pertumbuhan kumulatif 6 bulan terakhir
                                </p>
                                <SingleAreaChart
                                    data={trenAnakYatim}
                                    accentColor="#14bace"
                                    valueLabel="Total Anak"
                                    formatValue={(val) => `${val} anak`}
                                />
                            </div>
                        </div>

                        {/* Card 2: Total Donasi Masuk */}
                        <div className="flex flex-col justify-between rounded-2xl border border-[#e4eaec] bg-white p-4 shadow-xs sm:p-6">
                            <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0 flex-1">
                                    <span className="block text-[11px] font-semibold tracking-wider text-emerald-700 uppercase">
                                        Total Donasi Masuk
                                    </span>
                                    <div className="mt-1 flex flex-wrap items-baseline gap-2">
                                        <span className="text-2xl font-bold break-words text-emerald-700 sm:text-3xl">
                                            {formatRupiah(totalDonasiMasuk)}
                                        </span>
                                        <span className="text-xs font-medium text-emerald-600">
                                            Donasi terverifikasi
                                        </span>
                                    </div>
                                </div>
                                <Link
                                    href="/admin/donasi"
                                    className="inline-flex shrink-0 items-center rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-100"
                                >
                                    <span>Detail</span>
                                </Link>
                            </div>

                            <div className="mt-5 border-t border-[#f0f4f5] pt-4">
                                <p className="mb-2 text-[11px] font-medium text-slate-400">
                                    Arus donasi masuk 6 bulan terakhir
                                </p>
                                <SingleAreaChart
                                    data={trenDonasiMasuk}
                                    accentColor="#10b981"
                                    valueLabel="Donasi Masuk"
                                    formatValue={formatRupiah}
                                />
                            </div>
                        </div>
                    </div>

                    {/* Spider Chart Sebaran 5 Kelurahan (Scoped Bidang) */}
                    <div className="rounded-2xl border border-[#e4eaec] bg-white p-6 shadow-xs">
                        <div className="mb-6">
                            <h3 className="text-base font-semibold text-[#1b2929]">
                                Sebaran Anak Binaan Aktif per Kelurahan
                            </h3>
                            <p className="mt-0.5 text-xs text-[#718083]">
                                Distribusi {sebaranKelurahan.total} anak binaan
                                aktif pada 5 kelurahan binaan utama
                            </p>
                        </div>

                        <KelurahanSpiderChart data={sebaranKelurahan} />
                    </div>
                </>
            )}
        </div>
    );
}

Dashboard.layout = {
    breadcrumbs: [{ title: 'Dashboard', href: '/dashboard' }],
};
