<?php

namespace App\Http\Controllers;

use App\Models\AnakYatim;
use App\Models\Donasi;
use App\Models\Kegiatan;
use App\Models\RekeningYayasan;
use App\Models\TransaksiKeuangan;
use App\Models\User;
use Carbon\Carbon;
use Carbon\CarbonInterface;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    /**
     * Daftar 5 kelurahan binaan utama Yayasan Geliyat.
     *
     * @var array<int, string>
     */
    private const DEFAULT_KELURAHAN = [
        'Cigending',
        'Pasanggrahan',
        'Pasir Endah',
        'Pasirjati',
        'Pasirwangi',
    ];

    /**
     * Nama bulan singkat Bahasa Indonesia untuk label grafik.
     *
     * @var array<int, string>
     */
    private const BULAN_SINGKAT = [
        1 => 'Jan',
        2 => 'Feb',
        3 => 'Mar',
        4 => 'Apr',
        5 => 'Mei',
        6 => 'Jun',
        7 => 'Jul',
        8 => 'Agu',
        9 => 'Sep',
        10 => 'Okt',
        11 => 'Nov',
        12 => 'Des',
    ];

    /**
     * Tampilkan halaman dashboard utama aplikasi.
     * Super Admin: Agregasi keuangan global (pemisahan Dana Donasi vs Kas Operasional) & tren 6 bulan.
     * Admin Biasa: Hanya data binaan, kegiatan, dan sebaran kelurahan sesuai batas kewenangan bidangnya.
     */
    public function index(Request $request): Response
    {
        $user = $request->user();
        $isSuperAdmin = $user->isSuperAdmin();

        if ($isSuperAdmin) {
            $ringkasanKeuangan = TransaksiKeuangan::ringkasanKeuangan();

            $totalAnakYatim = AnakYatim::query()
                ->where('status_binaan', 'aktif')
                ->count();

            $donasiMenungguCount = Donasi::query()
                ->where('status_verifikasi', Donasi::STATUS_MENUNGGU)
                ->count();

            $donasiMenungguNominal = (int) Donasi::query()
                ->where('status_verifikasi', Donasi::STATUS_MENUNGGU)
                ->sum('nominal');

            $rekeningAktifCount = RekeningYayasan::query()
                ->aktif()
                ->count();

            $distribusiPendidikan = $this->hitungDistribusiPendidikan();
            $trenAnakYatim = $this->hitungTrenAnakYatim();
            $trenDonasiMasuk = $this->hitungTrenDonasiMasuk();
            $trenKeuanganOperasional = $this->hitungTrenKeuanganOperasional();
            $sebaranKelurahan = $this->hitungSebaranKelurahan();

            return Inertia::render('dashboard', [
                'isSuperAdmin' => true,
                'ringkasanKeuangan' => $ringkasanKeuangan,
                'totalAnakYatim' => $totalAnakYatim,
                'totalDonasiMasuk' => $ringkasanKeuangan['donasi']['masuk'],
                'donasiMenungguCount' => $donasiMenungguCount,
                'donasiMenungguNominal' => $donasiMenungguNominal,
                'rekeningAktifCount' => $rekeningAktifCount,
                'distribusiPendidikan' => $distribusiPendidikan,
                'trenAnakYatim' => $trenAnakYatim,
                'trenDonasiMasuk' => $trenDonasiMasuk,
                'trenKeuanganOperasional' => $trenKeuanganOperasional,
                'sebaranKelurahan' => $sebaranKelurahan,
                'appEnv' => config('app.env'),
            ]);
        }

        // --- SCOPED DASHBOARD UNTUK ADMIN BIDANG ---
        // Menjaga agar tidak membocorkan data keuangan global maupun data bidang lain
        $bidang = $user->bidang;

        $totalAnakYatim = $bidang !== null
            ? $bidang->anakYatim()->where('status_binaan', 'aktif')->count()
            : 0;

        $kegiatanBidangCount = $bidang !== null
            ? Kegiatan::query()->where('bidang_id', $bidang->id)->count()
            : 0;

        $donasiMenungguCount = $bidang !== null
            ? Donasi::query()
                ->where('status_verifikasi', Donasi::STATUS_MENUNGGU)
                ->whereHas('anakYatim.bidang', fn ($q) => $q->where('bidang.id', $bidang->id))
                ->count()
            : 0;

        $distribusiPendidikan = $this->hitungDistribusiPendidikan($bidang?->id);
        $trenAnakYatim = $this->hitungTrenAnakYatim($bidang?->id);
        $totalDonasiMasuk = Donasi::totalTerverifikasi($user);
        $trenDonasiMasuk = $this->hitungTrenDonasiMasukBidang($user);
        $sebaranKelurahan = $this->hitungSebaranKelurahan($bidang?->id);

        return Inertia::render('dashboard', [
            'isSuperAdmin' => false,
            'ringkasanKeuangan' => null, // Dilarang membocorkan ringkasan kas ke admin biasa
            'totalAnakYatim' => $totalAnakYatim,
            'totalDonasiMasuk' => $totalDonasiMasuk,
            'kegiatanBidangCount' => $kegiatanBidangCount,
            'donasiMenungguCount' => $donasiMenungguCount,
            'donasiMenungguNominal' => 0,
            'rekeningAktifCount' => 0,
            'distribusiPendidikan' => $distribusiPendidikan,
            'trenAnakYatim' => $trenAnakYatim,
            'trenDonasiMasuk' => $trenDonasiMasuk,
            'trenKeuanganOperasional' => [],
            'sebaranKelurahan' => $sebaranKelurahan,
            'namaBidang' => $bidang->nama ?? 'Unit Kerja',
            'appEnv' => config('app.env'),
        ]);
    }

    /**
     * Menghasilkan daftar 6 bulan terakhir (berakhir pada bulan berjalan).
     *
     * @return array<int, array{key: string, label: string, fullLabel: string, start: CarbonInterface, end: CarbonInterface}>
     */
    private function rentangEnamBulanTerakhir(): array
    {
        $buckets = [];
        $bulanAwal = now()->startOfMonth()->subMonths(5);

        for ($i = 0; $i < 6; $i++) {
            $cursor = $bulanAwal->copy()->addMonths($i);
            $namaBulan = self::BULAN_SINGKAT[$cursor->month] ?? $cursor->format('M');

            $buckets[] = [
                'key' => $cursor->format('Y-m'),
                'label' => $namaBulan,
                'fullLabel' => "{$namaBulan} {$cursor->year}",
                'start' => $cursor->copy()->startOfMonth(),
                'end' => $cursor->copy()->endOfMonth(),
            ];
        }

        return $buckets;
    }

    /**
     * Hitung tren kumulatif anak yatim binaan aktif per bulan selama 6 bulan terakhir.
     *
     * @return array<int, array{bulan: string, label: string, fullLabel: string, total: int}>
     */
    private function hitungTrenAnakYatim(?int $bidangId = null): array
    {
        $buckets = $this->rentangEnamBulanTerakhir();

        $query = AnakYatim::query()->where('status_binaan', 'aktif');
        if ($bidangId !== null) {
            $query->whereHas('bidang', fn ($q) => $q->where('bidang.id', $bidangId));
        }

        $timestamps = $query->toBase()
            ->pluck('created_at')
            ->filter()
            ->map(fn ($value) => Carbon::parse((string) $value));

        $result = [];
        foreach ($buckets as $bulan) {
            $total = $timestamps
                ->filter(fn (Carbon $dt) => $dt->lte($bulan['end']))
                ->count();

            $result[] = [
                'bulan' => $bulan['key'],
                'label' => $bulan['label'],
                'fullLabel' => $bulan['fullLabel'],
                'total' => $total,
            ];
        }

        return $result;
    }

    /**
     * Hitung tren pemasukan donasi terverifikasi per bulan selama 6 bulan terakhir.
     *
     * @return array<int, array{bulan: string, label: string, fullLabel: string, total: int}>
     */
    private function hitungTrenDonasiMasuk(): array
    {
        $buckets = $this->rentangEnamBulanTerakhir();
        $awal = $buckets[0]['start'];
        $akhir = $buckets[count($buckets) - 1]['end'];

        $perBulan = array_fill_keys(array_column($buckets, 'key'), 0);

        $transaksi = TransaksiKeuangan::query()
            ->valid()
            ->pemasukan()
            ->sumberDonasi()
            ->whereBetween('tanggal_transaksi', [$awal->toDateString(), $akhir->toDateString()])
            ->get(['tanggal_transaksi', 'nominal']);

        foreach ($transaksi as $item) {
            $key = $item->tanggal_transaksi->format('Y-m');
            if (array_key_exists($key, $perBulan)) {
                $perBulan[$key] += (int) $item->nominal;
            }
        }

        return array_map(fn (array $bulan) => [
            'bulan' => $bulan['key'],
            'label' => $bulan['label'],
            'fullLabel' => $bulan['fullLabel'],
            'total' => $perBulan[$bulan['key']],
        ], $buckets);
    }

    /**
     * Hitung tren donasi terverifikasi masuk yang terlihat oleh Admin Bidang selama 6 bulan terakhir.
     *
     * @return array<int, array{bulan: string, label: string, fullLabel: string, total: int}>
     */
    private function hitungTrenDonasiMasukBidang(User $user): array
    {
        $buckets = $this->rentangEnamBulanTerakhir();
        $perBulan = array_fill_keys(array_column($buckets, 'key'), 0);

        $donasiList = Donasi::query()
            ->visibleTo($user)
            ->where('status_verifikasi', Donasi::STATUS_TERVERIFIKASI)
            ->get(['nominal', 'verified_at', 'created_at']);

        foreach ($donasiList as $item) {
            $tanggal = $item->verified_at ?? $item->created_at;
            if ($tanggal === null) {
                continue;
            }

            $key = $tanggal->format('Y-m');
            if (array_key_exists($key, $perBulan)) {
                $perBulan[$key] += (int) $item->nominal;
            }
        }

        return array_map(fn (array $bulan) => [
            'bulan' => $bulan['key'],
            'label' => $bulan['label'],
            'fullLabel' => $bulan['fullLabel'],
            'total' => $perBulan[$bulan['key']],
        ], $buckets);
    }

    /**
     * Hitung tren pemasukan vs pengeluaran keuangan operasional yayasan (non-donasi) selama 6 bulan terakhir.
     *
     * @return array<int, array{bulan: string, label: string, fullLabel: string, pemasukan: int, pengeluaran: int}>
     */
    private function hitungTrenKeuanganOperasional(): array
    {
        $buckets = $this->rentangEnamBulanTerakhir();
        $awal = $buckets[0]['start'];
        $akhir = $buckets[count($buckets) - 1]['end'];

        $perBulan = [];
        foreach ($buckets as $bulan) {
            $perBulan[$bulan['key']] = ['pemasukan' => 0, 'pengeluaran' => 0];
        }

        $transaksi = TransaksiKeuangan::query()
            ->valid()
            ->where('sumber_dana', TransaksiKeuangan::SUMBER_OPERASIONAL)
            ->whereBetween('tanggal_transaksi', [$awal->toDateString(), $akhir->toDateString()])
            ->get(['tanggal_transaksi', 'tipe', 'donasi_id', 'nominal']);

        foreach ($transaksi as $item) {
            $key = $item->tanggal_transaksi->format('Y-m');
            if (! array_key_exists($key, $perBulan)) {
                continue;
            }

            if ($item->tipe === TransaksiKeuangan::TIPE_PEMASUKAN && $item->donasi_id === null) {
                $perBulan[$key]['pemasukan'] += (int) $item->nominal;
            } elseif ($item->tipe === TransaksiKeuangan::TIPE_PENGELUARAN) {
                $perBulan[$key]['pengeluaran'] += (int) $item->nominal;
            }
        }

        return array_map(fn (array $bulan) => [
            'bulan' => $bulan['key'],
            'label' => $bulan['label'],
            'fullLabel' => $bulan['fullLabel'],
            'pemasukan' => $perBulan[$bulan['key']]['pemasukan'],
            'pengeluaran' => $perBulan[$bulan['key']]['pengeluaran'],
        ], $buckets);
    }

    /**
     * Hitung sebaran anak binaan aktif pada 5 kelurahan utama (untuk Spider Chart).
     *
     * @return array{items: array<int, array{kelurahan: string, count: int, percent: string}>, lainnya: int, total: int}
     */
    private function hitungSebaranKelurahan(?int $bidangId = null): array
    {
        $query = AnakYatim::query()->where('status_binaan', 'aktif');
        if ($bidangId !== null) {
            $query->whereHas('bidang', fn ($q) => $q->where('bidang.id', $bidangId));
        }

        $rows = $query->toBase()
            ->selectRaw('kelurahan, COUNT(*) as aggregate_total')
            ->groupBy('kelurahan')
            ->get();

        $lookupCanonical = [];
        $counts = [];
        foreach (self::DEFAULT_KELURAHAN as $kelurahan) {
            $lookupCanonical[mb_strtolower($kelurahan)] = $kelurahan;
            $counts[$kelurahan] = 0;
        }

        $lainnya = 0;
        $total = 0;
        foreach ($rows as $row) {
            $count = (int) $row->aggregate_total;
            $total += $count;
            $normalized = mb_strtolower(trim((string) $row->kelurahan));

            if (isset($lookupCanonical[$normalized])) {
                $counts[$lookupCanonical[$normalized]] += $count;
            } else {
                $lainnya += $count;
            }
        }

        $items = [];
        foreach (self::DEFAULT_KELURAHAN as $kelurahan) {
            $count = $counts[$kelurahan];
            $percent = $total > 0 ? (string) round(($count / $total) * 100).'%' : '0%';

            $items[] = [
                'kelurahan' => $kelurahan,
                'count' => $count,
                'percent' => $percent,
            ];
        }

        return [
            'items' => $items,
            'lainnya' => $lainnya,
            'total' => $total,
        ];
    }

    /**
     * Hitung persentase jenjang pendidikan anak yatim secara live dari database.
     *
     * @return array<int, array{label: string, count: int, percent: string, color: string}>
     */
    private function hitungDistribusiPendidikan(?int $bidangId = null): array
    {
        $query = AnakYatim::query()->where('status_binaan', 'aktif');

        if ($bidangId !== null) {
            $query->whereHas('bidang', fn ($q) => $q->where('bidang.id', $bidangId));
        }

        $total = (clone $query)->count();

        $jenjangConfigs = [
            ['key' => 'SD', 'label' => 'Anak SD', 'color' => 'bg-[#14bace]'],
            ['key' => 'SMP', 'label' => 'Anak SMP', 'color' => 'bg-[#087f8c]'],
            ['key' => 'SMA/SMK', 'label' => 'Anak SMA/SMK', 'color' => 'bg-amber-400'],
            ['key' => 'Perguruan Tinggi', 'label' => 'Perguruan Tinggi', 'color' => 'bg-purple-500'],
            ['key' => 'Lainnya', 'label' => 'Lainnya', 'color' => 'bg-slate-400'],
        ];

        return array_map(function ($item) use ($query, $total) {
            $count = (clone $query)->where('jenjang', $item['key'])->count();
            $percent = $total > 0 ? (string) round(($count / $total) * 100).'%' : '0%';

            return [
                'label' => $item['label'],
                'count' => $count,
                'percent' => $percent,
                'color' => $item['color'],
            ];
        }, $jenjangConfigs);
    }
}
