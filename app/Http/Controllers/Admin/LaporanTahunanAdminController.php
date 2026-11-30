<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Controllers\PublicLaporanTahunanController;
use App\Models\Kegiatan;
use App\Models\LaporanTahunan;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class LaporanTahunanAdminController extends Controller
{
    /**
     * Tampilkan halaman pengelolaan laporan tahunan admin.
     */
    public function index(): Response
    {
        Gate::authorize('viewAny', Kegiatan::class);

        $kegiatanDates = Kegiatan::query()
            ->whereNotNull('tanggal_kegiatan')
            ->toBase()
            ->pluck('tanggal_kegiatan');

        $kegiatanCountByYear = [];
        foreach ($kegiatanDates as $tanggal) {
            $year = (int) substr((string) $tanggal, 0, 4);
            if ($year > 0) {
                $kegiatanCountByYear[$year] = ($kegiatanCountByYear[$year] ?? 0) + 1;
            }
        }

        $kegiatanYears = collect(array_keys($kegiatanCountByYear));
        $laporanYears = LaporanTahunan::query()->pluck('tahun');

        $years = $kegiatanYears->concat($laporanYears)
            ->unique()
            ->sortDesc()
            ->values()
            ->all();

        if (empty($years)) {
            $years = [(int) now()->year];
        }

        $laporanMap = LaporanTahunan::query()
            ->whereIn('tahun', $years)
            ->get()
            ->keyBy('tahun');

        $laporanList = collect($years)->map(function ($thn) use ($laporanMap, $kegiatanCountByYear) {
            $tahunInt = (int) $thn;
            $laporan = $laporanMap->get($tahunInt) ?? LaporanTahunan::buildDefault($tahunInt);

            return [
                'id' => $laporan->id,
                'tahun' => $tahunInt,
                'judul' => $laporan->judul,
                'nomor_dokumen' => $laporan->nomor_dokumen,
                'tanggal_penerbitan' => $laporan->tanggal_penerbitan?->format('Y-m-d'),
                'tanggal_formatted' => $laporan->tanggal_penerbitan ? $laporan->tanggal_penerbitan->translatedFormat('d F Y') : "31 Desember {$tahunInt}",
                'jumlah_kegiatan' => $kegiatanCountByYear[$tahunInt] ?? 0,
                'penandatangan_ketua' => $laporan->penandatangan_ketua,
                'penandatangan_sekretaris' => $laporan->penandatangan_sekretaris,
                'is_published' => $laporan->is_published,
                'latar_belakang' => $laporan->latar_belakang,
                'tujuan_laporan' => $laporan->tujuan_laporan,
                'kesimpulan' => $laporan->kesimpulan,
                'harapan_evaluasi' => $laporan->harapan_evaluasi,
                'preview_url' => route('admin.laporan.preview', $tahunInt),
                'download_url' => route('admin.laporan.download', $tahunInt),
            ];
        })->values()->all();

        return Inertia::render('admin/laporan/index', [
            'laporanList' => $laporanList,
        ]);
    }

    /**
     * Perbarui narasi dan metadata laporan tahunan oleh admin.
     */
    public function update(Request $request, int $tahun): RedirectResponse
    {
        Gate::authorize('create', Kegiatan::class);

        $validated = $request->validate([
            'judul' => ['required', 'string', 'max:255'],
            'nomor_dokumen' => ['nullable', 'string', 'max:100'],
            'tanggal_penerbitan' => ['nullable', 'date'],
            'latar_belakang' => ['nullable', 'string'],
            'tujuan_laporan' => ['nullable', 'string'],
            'kesimpulan' => ['nullable', 'string'],
            'harapan_evaluasi' => ['nullable', 'string'],
            'penandatangan_ketua' => ['required', 'string', 'max:255'],
            'penandatangan_sekretaris' => ['required', 'string', 'max:255'],
        ]);

        $laporan = LaporanTahunan::firstOrNew(['tahun' => $tahun]);
        $laporan->fill($validated);
        if (! $laporan->exists) {
            $laporan->created_by = $request->user()->id;
        }
        $laporan->save();

        return redirect()->back()->with('success', "Isi dokumen Laporan Tahunan {$tahun} berhasil diperbarui.");
    }

    /**
     * Preview PDF laporan dari panel admin.
     */
    public function preview(int $tahun): HttpResponse
    {
        Gate::authorize('viewAny', Kegiatan::class);

        return app(PublicLaporanTahunanController::class)->preview($tahun);
    }

    /**
     * Download PDF laporan dari panel admin.
     */
    public function download(int $tahun): HttpResponse
    {
        Gate::authorize('viewAny', Kegiatan::class);

        return app(PublicLaporanTahunanController::class)->download($tahun);
    }
}
