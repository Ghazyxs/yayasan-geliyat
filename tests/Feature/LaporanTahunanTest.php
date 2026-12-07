<?php

use App\Models\Bidang;
use App\Models\LaporanTahunan;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;

test('super admin can upload, update, preview, download, and delete annual report pdf on private local storage', function () {
    Storage::fake('local');
    Storage::fake('public');

    $superAdmin = User::factory()->create(['role' => 'super_admin']);

    $pdfFile = UploadedFile::fake()->create('laporan-2026.pdf', 512, 'application/pdf');

    $this->actingAs($superAdmin)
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
    Storage::disk('local')->assertExists($laporan->file_path);
    Storage::disk('public')->assertMissing($laporan->file_path);

    // Public can view & download published report with nosniff header
    $this->get('/laporan-tahunan')->assertOk();
    $this->get("/laporan-tahunan/{$laporan->id}/preview")
        ->assertOk()
        ->assertHeader('X-Content-Type-Options', 'nosniff');
    $this->get("/laporan-tahunan/{$laporan->id}/download")
        ->assertOk()
        ->assertHeader('X-Content-Type-Options', 'nosniff');

    // Update to draft -> public gets 404, super admin can still preview
    $this->actingAs($superAdmin)
        ->post("/admin/laporan/{$laporan->id}", [
            '_method' => 'put',
            'tahun' => 2026,
            'judul' => 'Laporan Tahunan 2026 (Revisi)',
            'is_published' => false,
        ])
        ->assertRedirect('/admin/laporan');

    $this->get("/laporan-tahunan/{$laporan->id}/preview")->assertNotFound();
    $this->actingAs($superAdmin)
        ->get("/admin/laporan/{$laporan->id}/preview")
        ->assertOk()
        ->assertHeader('X-Content-Type-Options', 'nosniff');

    // Delete removes DB record and private file
    $storedPath = $laporan->file_path;
    $this->actingAs($superAdmin)
        ->delete("/admin/laporan/{$laporan->id}")
        ->assertRedirect('/admin/laporan');

    expect(LaporanTahunan::find($laporan->id))->toBeNull();
    Storage::disk('local')->assertMissing($storedPath);
});

test('regular admin bidang is strictly forbidden from accessing annual report management routes', function () {
    Storage::fake('local');

    $bidang = Bidang::where('kode', Bidang::PENDIDIKAN)->firstOrFail();
    $adminBidang = User::factory()->create([
        'role' => 'admin',
        'bidang_id' => $bidang->id,
    ]);

    $pdfPath = 'laporan-tahunan/draft-2025.pdf';
    Storage::disk('local')->put($pdfPath, '%PDF-1.4 dummy');

    $laporan = LaporanTahunan::create([
        'tahun' => 2025,
        'judul' => 'Laporan Tahunan 2025',
        'file_path' => $pdfPath,
        'file_name' => 'laporan-2025.pdf',
        'file_size' => 1024,
        'is_published' => false,
    ]);

    $this->actingAs($adminBidang)->get('/admin/laporan')->assertForbidden();
    $this->actingAs($adminBidang)->post('/admin/laporan', [
        'tahun' => 2027,
        'judul' => 'Ilegal',
        'file_pdf' => UploadedFile::fake()->create('ilegal.pdf', 100, 'application/pdf'),
    ])->assertForbidden();
    $this->actingAs($adminBidang)->put("/admin/laporan/{$laporan->id}", [
        'tahun' => 2025,
        'judul' => 'Diubah Ilegal',
    ])->assertForbidden();
    $this->actingAs($adminBidang)->get("/admin/laporan/{$laporan->id}/preview")->assertForbidden();
    $this->actingAs($adminBidang)->get("/admin/laporan/{$laporan->id}/download")->assertForbidden();
    $this->actingAs($adminBidang)->delete("/admin/laporan/{$laporan->id}")->assertForbidden();
});
