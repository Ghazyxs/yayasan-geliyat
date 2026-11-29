<?php

namespace App\Http\Controllers;

use App\Models\BeritaUmum;
use App\Models\Bidang;
use App\Models\Kegiatan;
use Inertia\Inertia;
use Inertia\Response;

class PublicHomeController extends Controller
{
    /**
     * Urutan tampilan bidang pada beranda.
     *
     * @var array<string, int>
     */
    private const DISPLAY_ORDER = [
        Bidang::PENDIDIKAN => 1,
        Bidang::KEAGAMAAN => 2,
        Bidang::KEMANUSIAAN => 3,
        Bidang::EKONOMI => 4,
    ];

    /**
     * Tampilkan beranda publik beserta daftar bidang dan kegiatan terbaru dari database.
     */
    public function index(): Response
    {
        $bidangList = Bidang::query()
            ->withCount(['kegiatan', 'anakYatim'])
            ->get()
            ->sortBy(fn (Bidang $b) => self::DISPLAY_ORDER[$b->kode] ?? (100 + $b->id))
            ->values()
            ->map(fn (Bidang $bidang) => PublicBidangController::transformBidang($bidang));

        $kegiatanRecords = Kegiatan::query()
            ->with(['bidang:id,kode,nama'])
            ->orderByDesc('tanggal_kegiatan')
            ->orderByDesc('id')
            ->limit(5)
            ->get();

        $kegiatanTerbaru = $kegiatanRecords
            ->take(4)
            ->map(fn (Kegiatan $kegiatan) => PublicKegiatanController::transformKegiatan($kegiatan))
            ->values();

        $kegiatanHero = $kegiatanRecords->map(function (Kegiatan $kegiatan): array {
            $transformed = PublicKegiatanController::transformKegiatan($kegiatan);

            return [
                'key' => 'kegiatan-'.$kegiatan->id,
                'tipe' => 'kegiatan',
                'judul' => (string) $transformed['judul'],
                'tanggal' => (string) $transformed['tanggal_kegiatan'],
                'ringkasan' => (string) ($transformed['ringkasan'] ?: $transformed['deskripsi']),
                'gambar' => is_string($transformed['gambar']) ? $transformed['gambar'] : null,
                'href' => '/kegiatan/'.$kegiatan->id,
                '_sort_date' => $kegiatan->tanggal_kegiatan->format('Y-m-d'),
                '_sort_ts' => $kegiatan->created_at?->getTimestamp() ?? 0,
                '_sort_id' => $kegiatan->id,
            ];
        });

        $beritaHero = BeritaUmum::query()
            ->with('pembuat:id,name')
            ->where('is_published', true)
            ->orderByDesc('tanggal_publikasi')
            ->orderByDesc('id')
            ->limit(5)
            ->get()
            ->map(function (BeritaUmum $berita): array {
                $transformed = PublicBeritaUmumController::transform($berita);
                $sortDate = ($berita->tanggal_publikasi ?? $berita->created_at)?->format('Y-m-d') ?? '0000-00-00';

                return [
                    'key' => 'berita-'.$berita->id,
                    'tipe' => 'berita',
                    'judul' => (string) $transformed['judul'],
                    'tanggal' => (string) $transformed['tanggal_publikasi_formatted'],
                    'ringkasan' => (string) $transformed['ringkasan'],
                    'gambar' => is_string($transformed['gambar_url']) ? $transformed['gambar_url'] : null,
                    'href' => '/berita-umum/'.$berita->slug,
                    '_sort_date' => $sortDate,
                    '_sort_ts' => $berita->created_at?->getTimestamp() ?? 0,
                    '_sort_id' => $berita->id,
                ];
            });

        $heroSlides = collect()
            ->concat($kegiatanHero)
            ->concat($beritaHero)
            ->sort(function (array $a, array $b): int {
                return [$b['_sort_date'], $b['_sort_ts'], $b['_sort_id']]
                    <=> [$a['_sort_date'], $a['_sort_ts'], $a['_sort_id']];
            })
            ->take(5)
            ->map(fn (array $slide): array => [
                'key' => $slide['key'],
                'tipe' => $slide['tipe'],
                'judul' => $slide['judul'],
                'tanggal' => $slide['tanggal'],
                'ringkasan' => $slide['ringkasan'],
                'gambar' => $slide['gambar'],
                'href' => $slide['href'],
            ])
            ->values();

        return Inertia::render('welcome', [
            'bidangList' => $bidangList,
            'kegiatanTerbaru' => $kegiatanTerbaru,
            'heroSlides' => $heroSlides,
        ]);
    }
}
