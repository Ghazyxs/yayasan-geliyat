<?php

namespace App\Http\Controllers;

use App\Models\LaporanTahunan;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class PublicLaporanTahunanController extends Controller
{
    /**
     * Tampilkan halaman arsip Laporan Tahunan yang sudah diunggah dan dipublikasikan oleh admin.
     */
    public function index(Request $request): Response
    {
        $publishedReports = LaporanTahunan::query()
            ->where('is_published', true)
            ->whereNotNull('file_path')
            ->orderByDesc('tahun')
            ->orderByDesc('id')
            ->get()
            ->filter(fn (LaporanTahunan $laporan) => $laporan->resolveStorageDisk() !== null)
            ->values();

        $availableYears = $publishedReports
            ->pluck('tahun')
            ->unique()
            ->values()
            ->all();

        $laporanList = $publishedReports->map(function (LaporanTahunan $laporan) {
            $tglTerbit = $laporan->tanggal_penerbitan
                ? $laporan->tanggal_penerbitan->translatedFormat('d F Y')
                : ($laporan->created_at?->translatedFormat('d F Y') ?? "Tahun {$laporan->tahun}");

            return [
                'id' => $laporan->id,
                'tahun' => $laporan->tahun,
                'judul' => $laporan->judul,
                'ringkasan' => $laporan->ringkasan,
                'tanggal_penerbitan' => $tglTerbit,
                'file_name' => $laporan->file_name,
                'file_size' => $laporan->formatted_file_size,
                'preview_url' => route('laporan-tahunan.preview', $laporan),
                'download_url' => route('laporan-tahunan.download', $laporan),
            ];
        })->all();

        return Inertia::render('public/laporan-tahunan', [
            'availableYears' => $availableYears,
            'laporanList' => $laporanList,
        ]);
    }

    /**
     * Tampilkan pratinjau dokumen PDF laporan tahunan di browser (inline).
     */
    public function preview(LaporanTahunan $laporan): BinaryFileResponse
    {
        $disk = $laporan->resolveStorageDisk();
        if (! $laporan->is_published || ! $laporan->file_path || $disk === null) {
            abort(404, 'Dokumen laporan tahunan tidak tersedia.');
        }

        $downloadName = "Laporan-Tahunan-Yayasan-Geliyat-{$laporan->tahun}.pdf";

        return response()->file(Storage::disk($disk)->path($laporan->file_path), [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'inline; filename="'.$downloadName.'"',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    /**
     * Unduh file dokumen PDF laporan tahunan resmi yang diunggah admin.
     */
    public function download(LaporanTahunan $laporan): BinaryFileResponse
    {
        $disk = $laporan->resolveStorageDisk();
        if (! $laporan->is_published || ! $laporan->file_path || $disk === null) {
            abort(404, 'Dokumen laporan tahunan tidak tersedia.');
        }

        $downloadName = "Laporan-Tahunan-Yayasan-Geliyat-{$laporan->tahun}.pdf";

        return response()->download(Storage::disk($disk)->path($laporan->file_path), $downloadName, [
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }
}
