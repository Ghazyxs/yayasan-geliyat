<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Kegiatan;
use App\Models\LaporanTahunan;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class LaporanTahunanAdminController extends Controller
{
    /**
     * Tampilkan halaman daftar & upload Laporan Tahunan di Admin Panel.
     */
    public function index(): Response
    {
        Gate::authorize('viewAny', Kegiatan::class);

        $laporanList = LaporanTahunan::query()
            ->with('pembuat:id,name')
            ->orderByDesc('tahun')
            ->orderByDesc('id')
            ->get()
            ->map(function (LaporanTahunan $laporan) {
                $hasFile = is_string($laporan->file_path)
                    && $laporan->file_path !== ''
                    && Storage::disk('public')->exists($laporan->file_path);

                return [
                    'id' => $laporan->id,
                    'tahun' => $laporan->tahun,
                    'judul' => $laporan->judul,
                    'ringkasan' => $laporan->ringkasan,
                    'tanggal_penerbitan' => $laporan->tanggal_penerbitan?->format('Y-m-d'),
                    'tanggal_formatted' => $laporan->tanggal_penerbitan
                        ? $laporan->tanggal_penerbitan->translatedFormat('d F Y')
                        : ($laporan->created_at?->translatedFormat('d F Y') ?? '-'),
                    'file_name' => $laporan->file_name,
                    'file_size_formatted' => $laporan->formatted_file_size,
                    'has_file' => $hasFile,
                    'is_published' => (bool) $laporan->is_published,
                    'pengunggah' => $laporan->pembuat?->name ?? 'Pengurus Yayasan',
                    'preview_url' => $hasFile ? route('admin.laporan.preview', $laporan) : null,
                    'download_url' => $hasFile ? route('admin.laporan.download', $laporan) : null,
                ];
            })
            ->values()
            ->all();

        return Inertia::render('admin/laporan/index', [
            'laporanList' => $laporanList,
        ]);
    }

    /**
     * Unggah dokumen Laporan Tahunan PDF baru.
     */
    public function store(Request $request): RedirectResponse
    {
        Gate::authorize('create', Kegiatan::class);

        $validated = $request->validate([
            'tahun' => ['required', 'integer', 'min:2000', 'max:2100', Rule::unique('laporan_tahunan', 'tahun')],
            'judul' => ['required', 'string', 'max:255'],
            'ringkasan' => ['nullable', 'string', 'max:1000'],
            'tanggal_penerbitan' => ['nullable', 'date'],
            'is_published' => ['nullable', 'boolean'],
            'file_pdf' => ['required', 'file', 'mimes:pdf', 'max:20480'],
        ], [
            'tahun.unique' => 'Laporan tahunan untuk tahun tersebut sudah ada. Silakan edit dokumen yang ada jika ingin mengganti file.',
            'file_pdf.required' => 'File PDF laporan tahunan wajib diunggah.',
            'file_pdf.mimes' => 'Format dokumen harus berupa file PDF (.pdf).',
            'file_pdf.max' => 'Ukuran maksimal file PDF adalah 20 MB.',
        ]);

        $file = $request->file('file_pdf');
        $storedPath = $file->storeAs(
            'laporan-tahunan',
            Str::uuid()->toString().'.pdf',
            'public'
        );

        LaporanTahunan::create([
            'tahun' => (int) $validated['tahun'],
            'judul' => trim($validated['judul']),
            'ringkasan' => isset($validated['ringkasan']) ? trim((string) $validated['ringkasan']) ?: null : null,
            'tanggal_penerbitan' => $validated['tanggal_penerbitan'] ?? now()->toDateString(),
            'file_path' => $storedPath,
            'file_name' => $file->getClientOriginalName(),
            'file_size' => $file->getSize() ?: null,
            'is_published' => $request->boolean('is_published', true),
            'created_by' => $request->user()?->id,
        ]);

        return redirect()
            ->route('admin.laporan')
            ->with('success', "Dokumen Laporan Tahunan {$validated['tahun']} berhasil diunggah.");
    }

    /**
     * Perbarui metadata, status publikasi, atau ganti file PDF Laporan Tahunan.
     */
    public function update(Request $request, LaporanTahunan $laporan): RedirectResponse
    {
        Gate::authorize('create', Kegiatan::class);

        $validated = $request->validate([
            'tahun' => [
                'required',
                'integer',
                'min:2000',
                'max:2100',
                Rule::unique('laporan_tahunan', 'tahun')->ignore($laporan->id),
            ],
            'judul' => ['required', 'string', 'max:255'],
            'ringkasan' => ['nullable', 'string', 'max:1000'],
            'tanggal_penerbitan' => ['nullable', 'date'],
            'is_published' => ['nullable', 'boolean'],
            'file_pdf' => ['nullable', 'file', 'mimes:pdf', 'max:20480'],
        ], [
            'tahun.unique' => 'Tahun laporan tersebut sudah digunakan oleh dokumen lain.',
            'file_pdf.mimes' => 'Format dokumen harus berupa file PDF (.pdf).',
            'file_pdf.max' => 'Ukuran maksimal file PDF adalah 20 MB.',
        ]);

        $laporan->tahun = (int) $validated['tahun'];
        $laporan->judul = trim($validated['judul']);
        $laporan->ringkasan = isset($validated['ringkasan']) ? trim((string) $validated['ringkasan']) ?: null : null;
        $laporan->tanggal_penerbitan = $validated['tanggal_penerbitan'] ?? $laporan->tanggal_penerbitan;
        $laporan->is_published = $request->boolean('is_published', $laporan->is_published);

        if ($request->hasFile('file_pdf')) {
            $oldPath = $laporan->file_path;
            $file = $request->file('file_pdf');
            $storedPath = $file->storeAs(
                'laporan-tahunan',
                Str::uuid()->toString().'.pdf',
                'public'
            );

            $laporan->file_path = $storedPath;
            $laporan->file_name = $file->getClientOriginalName();
            $laporan->file_size = $file->getSize() ?: null;

            if (is_string($oldPath) && $oldPath !== '' && Storage::disk('public')->exists($oldPath)) {
                Storage::disk('public')->delete($oldPath);
            }
        }

        $laporan->save();

        return redirect()
            ->route('admin.laporan')
            ->with('success', "Dokumen Laporan Tahunan {$laporan->tahun} berhasil diperbarui.");
    }

    /**
     * Hapus dokumen Laporan Tahunan beserta file PDF-nya dari storage.
     */
    public function destroy(LaporanTahunan $laporan): RedirectResponse
    {
        Gate::authorize('create', Kegiatan::class);

        $tahun = $laporan->tahun;
        $filePath = $laporan->file_path;

        $laporan->delete();

        if (is_string($filePath) && $filePath !== '' && Storage::disk('public')->exists($filePath)) {
            Storage::disk('public')->delete($filePath);
        }

        return redirect()
            ->route('admin.laporan')
            ->with('success', "Dokumen Laporan Tahunan {$tahun} berhasil dihapus.");
    }

    /**
     * Pratinjau file PDF yang diunggah langsung di browser (termasuk status Draft untuk admin).
     */
    public function preview(LaporanTahunan $laporan): BinaryFileResponse
    {
        Gate::authorize('viewAny', Kegiatan::class);

        if (! $laporan->file_path || ! Storage::disk('public')->exists($laporan->file_path)) {
            abort(404, 'File PDF laporan tahunan tidak ditemukan.');
        }

        $downloadName = "Laporan-Tahunan-Yayasan-Geliyat-{$laporan->tahun}.pdf";

        return response()->file(Storage::disk('public')->path($laporan->file_path), [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'inline; filename="'.$downloadName.'"',
        ]);
    }

    /**
     * Unduh file PDF yang diunggah dari panel admin.
     */
    public function download(LaporanTahunan $laporan): BinaryFileResponse
    {
        Gate::authorize('viewAny', Kegiatan::class);

        if (! $laporan->file_path || ! Storage::disk('public')->exists($laporan->file_path)) {
            abort(404, 'File PDF laporan tahunan tidak ditemukan.');
        }

        $downloadName = "Laporan-Tahunan-Yayasan-Geliyat-{$laporan->tahun}.pdf";

        return response()->download(Storage::disk('public')->path($laporan->file_path), $downloadName);
    }
}
