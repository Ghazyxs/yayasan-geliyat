<?php

namespace App\Http\Controllers;

use App\Models\AnakYatim;
use App\Models\Donasi;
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

            $trenAnakYatim = $this->hitungTrenAnakYatim();
            $trenDonasiMasuk = $this->hitungTrenDonasiMasuk($user);
            $trenKeuanganOperasional = $this->hitungTrenKeuanganOperasional();
            $sebaranKelurahan = $this->hitungSebaranKelurahan();

            return Inertia::render('dashboard', [
                'isSuperAdmin' => true,
                'ringkasanKeuangan' => $ringkasanKeuangan,
                'totalAnakYatim' => $totalAnakYatim,
                'totalDonasiMasuk' => $ringkasanKeuangan['donasi']['masuk'],
                'trenAnakYatim' => $trenAnakYatim,
                'trenDonasiMasuk' => $trenDonasiMasuk,
                'trenKeuanganOperasional' => $trenKeuanganOperasional,
                'sebaranKelurahan' => $sebaranKelurahan,
            ]);
        }

        // --- SCOPED DASHBOARD UNTUK ADMIN BIDANG ---
        // Menjaga agar tidak membocorkan data keuangan global maupun data bidang lain
        $bidang = $user->bidang;

        $totalAnakYatim = $bidang !== null
            ? $bidang->anakYatim()->where('status_binaan', 'aktif')->count()
            : 0;

        $trenAnakYatim = $this->hitungTrenAnakYatim($bidang?->id);
        $totalDonasiMasuk = Donasi::totalTerverifikasi($user);
        $trenDonasiMasuk = $this->hitungTrenDonasiMasuk($user);
        $sebaranKelurahan = $this->hitungSebaranKelurahan($bidang?->id);

        return Inertia::render('dashboard', [
            'isSuperAdmin' => false,
            'ringkasanKeuangan' => null, // Dilarang membocorkan ringkasan kas ke admin biasa
            'totalAnakYatim' => $totalAnakYatim,
            'totalDonasiMasuk' => $totalDonasiMasuk,
            'trenAnakYatim' => $trenAnakYatim,
            'trenDonasiMasuk' => $trenDonasiMasuk,
            'trenKeuanganOperasional' => [],
            'sebaranKelurahan' => $sebaranKelurahan,
            'namaBidang' => $bidang->nama ?? 'Unit Kerja',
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
    private function hitungTrenDonasiMasuk(User $user): array
    {
        $buckets = $this->rentangEnamBulanTerakhir();
        $awal = $buckets[0]['start'];
        $perBulan = array_fill_keys(array_column($buckets, 'key'), 0);

        $donasiList = Donasi::query()
            ->visibleTo($user)
            ->where('status_verifikasi', Donasi::STATUS_TERVERIFIKASI)
            ->where(function ($q) use ($awal) {
                $q->where('verified_at', '>=', $awal)
                    ->orWhere(function ($sub) use ($awal) {
                        $sub->whereNull('verified_at')
                            ->where('created_at', '>=', $awal);
                    });
            })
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

        if ($user->isSuperAdmin()) {
            // Penerimaan donasi manual lama yang tidak memiliki pasangan di tabel donasi.
            $akhir = $buckets[count($buckets) - 1]['end'];
            $legacy = TransaksiKeuangan::query()->valid()->pemasukan()
                ->whereNull('donasi_id')->where('sumber_dana', TransaksiKeuangan::SUMBER_DONASI)
                ->whereBetween('tanggal_transaksi', [$awal->toDateString(), $akhir->toDateTimeString()])
                ->get(['tanggal_transaksi', 'nominal']);

            foreach ($legacy as $item) {
                $perBulan[$item->tanggal_transaksi->format('Y-m')] += $item->nominal;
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
            ->sumberOperasional()
            ->whereBetween('tanggal_transaksi', [$awal->toDateString(), $akhir->toDateTimeString()])
            ->get(['tanggal_transaksi', 'tipe', 'nominal']);

        foreach ($transaksi as $item) {
            $key = $item->tanggal_transaksi->format('Y-m');
            if (! array_key_exists($key, $perBulan)) {
                continue;
            }

            if ($item->tipe === TransaksiKeuangan::TIPE_PEMASUKAN) {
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
}
