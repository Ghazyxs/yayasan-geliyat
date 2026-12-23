<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Concerns\HasSafeFileValidation;
use App\Models\LaporanTahunan;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class LaporanTahunanAdminController extends Controller
{
    use HasSafeFileValidation;

    /**
     * Tampilkan daftar Laporan Tahunan di Admin Panel (khusus Super Admin).
     */
    public function index(): Response
    {
        Gate::authorize('viewAny', LaporanTahunan::class);

        $laporanList = LaporanTahunan::query()
            ->with('pembuat:id,name')
            ->orderByDesc('tahun')
            ->orderByDesc('id')
            ->get()
            ->map(function (LaporanTahunan $laporan) {
                $formData = $this->formData($laporan);
                $hasFile = $formData['preview_url'] !== null;

                return [
                    ...$formData,
                    'tanggal_formatted' => $laporan->tanggal_penerbitan
                        ? $laporan->tanggal_penerbitan->translatedFormat('d F Y')
                        : ($laporan->created_at?->translatedFormat('d F Y') ?? '-'),
                    'has_file' => $hasFile,
                    'pengunggah' => $laporan->pembuat->name ?? 'Pengurus Yayasan',
                    'download_url' => $hasFile ? route('admin.laporan.download', $laporan) : null,
                ];
            })
            ->values()
            ->all();

        return Inertia::render('admin/laporan/index', [
            'laporanList' => $laporanList,
        ]);
    }

    public function create(): Response
    {
        Gate::authorize('create', LaporanTahunan::class);

        return Inertia::render('admin/laporan/form', [
            'defaultTanggal' => now()->toDateString(),
        ]);
    }

    /**
     * Unggah dokumen Laporan Tahunan PDF baru ke disk privat `local`.
     */
    public function store(Request $request): RedirectResponse
    {
        Gate::authorize('create', LaporanTahunan::class);

        $validated = $request->validate([
            'tahun' => ['required', 'integer', 'min:2000', 'max:2100', Rule::unique('laporan_tahunan', 'tahun')],
            'judul' => ['required', 'string', 'max:255'],
            'ringkasan' => ['nullable', 'string', 'max:1000'],
            'tanggal_penerbitan' => ['nullable', 'date'],
            'is_published' => ['nullable', 'boolean'],
            'file_pdf' => [
                'required',
                'file',
                'mimes:pdf',
                'mimetypes:application/pdf',
                'max:20480',
                $this->safeFilenameRule('laporan tahunan'),
            ],
        ], [
            'tahun.unique' => 'Laporan tahunan untuk tahun tersebut sudah ada. Silakan edit dokumen yang ada jika ingin mengganti file.',
            'file_pdf.required' => 'File PDF laporan tahunan wajib diunggah.',
            'file_pdf.mimes' => 'Format dokumen harus berupa file PDF (.pdf).',
            'file_pdf.mimetypes' => 'Tipe MIME dokumen harus berupa file PDF yang valid.',
            'file_pdf.max' => 'Ukuran maksimal file PDF adalah 20 MB.',
        ]);

        $laporan = new LaporanTahunan([
            'tahun' => (int) $validated['tahun'],
            'judul' => trim($validated['judul']),
            'ringkasan' => isset($validated['ringkasan']) ? trim((string) $validated['ringkasan']) ?: null : null,
            'tanggal_penerbitan' => $validated['tanggal_penerbitan'] ?? now()->toDateString(),
            'is_published' => $request->boolean('is_published', true),
            'created_by' => $request->user()?->id,
        ]);
        $this->saveReport($laporan, $validated['file_pdf']);

        return redirect()
            ->route('admin.laporan')
            ->with('success', "Dokumen Laporan Tahunan {$validated['tahun']} berhasil diunggah.");
    }

    public function edit(LaporanTahunan $laporan): Response
    {
        Gate::authorize('update', $laporan);

        return Inertia::render('admin/laporan/form', [
            'laporan' => $this->formData($laporan),
            'defaultTanggal' => now()->toDateString(),
        ]);
    }

    /**
     * Perbarui metadata, status publikasi, atau ganti file PDF Laporan Tahunan.
     */
    public function update(Request $request, LaporanTahunan $laporan): RedirectResponse
    {
        Gate::authorize('update', $laporan);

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
            'file_pdf' => [
                'nullable',
                'file',
                'mimes:pdf',
                'mimetypes:application/pdf',
                'max:20480',
                $this->safeFilenameRule('laporan tahunan'),
            ],
        ], [
            'tahun.unique' => 'Tahun laporan tersebut sudah digunakan oleh dokumen lain.',
            'file_pdf.mimes' => 'Format dokumen harus berupa file PDF (.pdf).',
            'file_pdf.mimetypes' => 'Tipe MIME dokumen harus berupa file PDF yang valid.',
            'file_pdf.max' => 'Ukuran maksimal file PDF adalah 20 MB.',
        ]);

        $laporan->tahun = (int) $validated['tahun'];
        $laporan->judul = trim($validated['judul']);
        $laporan->ringkasan = isset($validated['ringkasan']) ? trim((string) $validated['ringkasan']) ?: null : null;
        $laporan->tanggal_penerbitan = $validated['tanggal_penerbitan'] ?? $laporan->tanggal_penerbitan;
        $laporan->is_published = $request->boolean('is_published', $laporan->is_published);

        $this->saveReport($laporan, $validated['file_pdf'] ?? null);

        return redirect()
            ->route('admin.laporan')
            ->with('success', "Dokumen Laporan Tahunan {$laporan->tahun} berhasil diperbarui.");
    }

    private function saveReport(LaporanTahunan $laporan, ?UploadedFile $file): void
    {
        DB::transaction(function () use ($laporan, $file): void {
            if ($file !== null) {
                $path = 'laporan-tahunan/'.Str::uuid().'.pdf';
                DB::afterRollBack(static function () use ($path): void {
                    LaporanTahunan::deleteStoredFile($path, ['local']);
                });

                if ($file->storeAs($path, ['disk' => 'local']) === false) {
                    throw ValidationException::withMessages(['file_pdf' => 'Gagal menyimpan PDF. Silakan coba lagi.']);
                }

                if ($laporan->exists) {
                    // Ambil file terkini jika dua pengurus mengganti laporan yang sama.
                    $oldPath = LaporanTahunan::query()->lockForUpdate()->findOrFail($laporan->id)->file_path;
                    DB::afterCommit(static function () use ($oldPath): void {
                        LaporanTahunan::deleteStoredFile($oldPath);
                    });
                }

                $laporan->file_path = $path;
                $laporan->file_name = $file->getClientOriginalName();
                $laporan->file_size = $file->getSize() ?: null;
            }

            abort_unless($laporan->save(), 500, 'Gagal menyimpan laporan tahunan.');
        });
    }

    /**
     * Hapus dokumen Laporan Tahunan beserta file PDF-nya dari storage.
     */
    public function destroy(LaporanTahunan $laporan): RedirectResponse
    {
        Gate::authorize('delete', $laporan);

        $tahun = $laporan->tahun;
        $filePath = $laporan->file_path;

        $laporan->delete();
        LaporanTahunan::deleteStoredFile($filePath);

        return redirect()
            ->route('admin.laporan')
            ->with('success', "Dokumen Laporan Tahunan {$tahun} berhasil dihapus.");
    }

    /**
     * Pratinjau file PDF yang diunggah langsung di browser (termasuk status Draft untuk Super Admin).
     */
    public function preview(LaporanTahunan $laporan): BinaryFileResponse
    {
        Gate::authorize('view', $laporan);

        $disk = $laporan->resolveStorageDisk();
        if ($disk === null || ! $laporan->file_path) {
            abort(404, 'File PDF laporan tahunan tidak ditemukan.');
        }

        $downloadName = "Laporan-Tahunan-Yayasan-Geliyat-{$laporan->tahun}.pdf";

        return response()->file(Storage::disk($disk)->path($laporan->file_path), [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'inline; filename="'.$downloadName.'"',
            'X-Content-Type-Options' => 'nosniff',
            'Cache-Control' => 'private, no-store, no-cache, must-revalidate',
        ]);
    }

    /**
     * Unduh file PDF yang diunggah dari panel admin.
     */
    public function download(LaporanTahunan $laporan): BinaryFileResponse
    {
        Gate::authorize('view', $laporan);

        $disk = $laporan->resolveStorageDisk();
        if ($disk === null || ! $laporan->file_path) {
            abort(404, 'File PDF laporan tahunan tidak ditemukan.');
        }

        $downloadName = "Laporan-Tahunan-Yayasan-Geliyat-{$laporan->tahun}.pdf";

        return response()->download(Storage::disk($disk)->path($laporan->file_path), $downloadName, [
            'X-Content-Type-Options' => 'nosniff',
            'Cache-Control' => 'private, no-store, no-cache, must-revalidate',
        ]);
    }

    /**
     * @return array{id: int, tahun: int, judul: string, ringkasan: ?string, tanggal_penerbitan: ?string, file_name: ?string, file_size_formatted: ?string, is_published: bool, preview_url: ?string}
     */
    private function formData(LaporanTahunan $laporan): array
    {
        return [
            'id' => $laporan->id,
            'tahun' => $laporan->tahun,
            'judul' => $laporan->judul,
            'ringkasan' => $laporan->ringkasan,
            'tanggal_penerbitan' => $laporan->tanggal_penerbitan?->format('Y-m-d'),
            'file_name' => $laporan->file_name,
            'file_size_formatted' => $laporan->formatted_file_size,
            'is_published' => (bool) $laporan->is_published,
            'preview_url' => $laporan->resolveStorageDisk() !== null ? route('admin.laporan.preview', $laporan) : null,
        ];
    }
}
