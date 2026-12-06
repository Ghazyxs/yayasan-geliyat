<?php

use App\Models\LaporanTahunan;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

test('admin can upload, update, preview, download, and delete annual report pdf', function () {
    Storage::fake('public');

    $admin = User::factory()->create(['role' => 'super_admin']);

    $pdfFile = UploadedFile::fake()->create('laporan-2026.pdf', 512, 'application/pdf');

    $this->actingAs($admin)
        ->post('/admin/laporan', [
            'tahun' => 2026,
            'judul' => 'Laporan Tahunan Yayasan Geliyat 2026',
            'ringkasan' => 'Ringkasan laporan tahunan 2026.',
            'tanggal_penerbitan' => '2026-12-31',
            'is_published' => true,
            'file_pdf' => $pdfFile,
        ])
        ->assertRedirect('/admin/laporan');

    $laporan = LaporanTahunan::where('tahun', 2026)->firstOrFail();
    expect($laporan->file_path)->not->toBeNull();
    Storage::disk('public')->assertExists($laporan->file_path);

    // Public can view & download published report
    $this->get('/laporan-tahunan')->assertOk();
    $this->get("/laporan-tahunan/{$laporan->id}/preview")->assertOk();
    $this->get("/laporan-tahunan/{$laporan->id}/download")->assertOk();

    // Update to draft -> public gets 404, admin can still preview
    $this->actingAs($admin)
        ->post("/admin/laporan/{$laporan->id}", [
            '_method' => 'put',
            'tahun' => 2026,
            'judul' => 'Laporan Tahunan 2026 (Revisi)',
            'is_published' => false,
        ])
        ->assertRedirect('/admin/laporan');

    $this->get("/laporan-tahunan/{$laporan->id}/preview")->assertNotFound();
    $this->actingAs($admin)->get("/admin/laporan/{$laporan->id}/preview")->assertOk();

    // Delete removes DB record and file
    $storedPath = $laporan->file_path;
    $this->actingAs($admin)
        ->delete("/admin/laporan/{$laporan->id}")
        ->assertRedirect('/admin/laporan');

    expect(LaporanTahunan::find($laporan->id))->toBeNull();
    Storage::disk('public')->assertMissing($storedPath);
});
