<?php

use App\Models\Bidang;
use App\Models\LaporanTahunan;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

test('super admin can open separate annual report upload and edit pages', function () {
    Storage::fake('local');

    $superAdmin = User::factory()->create(['role' => 'super_admin']);
    $pdfPath = 'laporan-tahunan/laporan-2026.pdf';
    Storage::disk('local')->put($pdfPath, '%PDF-1.4 dummy');
    $laporan = LaporanTahunan::create([
        'tahun' => 2026,
        'judul' => 'Laporan Tahunan Yayasan Geliyat 2026',
        'tanggal_penerbitan' => '2026-12-31',
        'file_path' => $pdfPath,
        'file_name' => 'laporan-2026.pdf',
        'is_published' => false,
    ]);

    $this->actingAs($superAdmin)
        ->get(route('admin.laporan.create'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/laporan/form')
            ->missing('laporan'));

    $editUrl = route('admin.laporan.edit', $laporan);
    $this->get($editUrl)
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/laporan/form')
            ->where('laporan.tahun', 2026)
            ->where('laporan.judul', 'Laporan Tahunan Yayasan Geliyat 2026')
            ->where('laporan.tanggal_penerbitan', '2026-12-31')
            ->where('laporan.is_published', false)
            ->where('laporan.file_name', 'laporan-2026.pdf')
            ->where('laporan.preview_url', route('admin.laporan.preview', $laporan)));

    $this->from($editUrl)
        ->post(route('admin.laporan.update', $laporan), [
            '_method' => 'put',
            'tahun' => 2026,
            'judul' => 'Laporan Tahunan 2026 (Revisi)',
            'is_published' => '0',
        ])
        ->assertRedirect(route('admin.laporan'));

    $this->assertDatabaseHas('laporan_tahunan', [
        'id' => $laporan->id,
        'judul' => 'Laporan Tahunan 2026 (Revisi)',
        'file_path' => $pdfPath,
    ]);
    Storage::disk('local')->assertExists($pdfPath);
});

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

    // File lama masih tersedia hingga transaksi penggantian selesai.
    $oldPath = $laporan->file_path;
    LaporanTahunan::updated(function () use ($oldPath) {
        Storage::disk('local')->assertExists($oldPath);
    });

    $this->actingAs($superAdmin)
        ->post("/admin/laporan/{$laporan->id}", [
            '_method' => 'put',
            'tahun' => 2026,
            'judul' => 'Laporan Tahunan 2026 (Revisi)',
            'is_published' => false,
            'file_pdf' => UploadedFile::fake()->create('revisi.pdf', 256, 'application/pdf'),
        ])
        ->assertRedirect('/admin/laporan');

    $laporan->refresh();
    expect($laporan->file_name)->toBe('revisi.pdf');
    expect($laporan->file_path)->not->toBe($oldPath);
    Storage::disk('local')->assertMissing($oldPath);
    Storage::disk('local')->assertExists($laporan->file_path);
    Storage::disk('public')->assertMissing($laporan->file_path);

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

test('a failed PDF replacement keeps the previous report and removes the new file', function (string $failure) {
    $disk = Storage::fake('local');
    Storage::fake('public');
    $oldPath = 'laporan-tahunan/lama.pdf';
    $disk->put($oldPath, '%PDF-1.4 lama');
    $laporan = LaporanTahunan::create([
        'tahun' => 2026,
        'judul' => 'Laporan lama',
        'file_path' => $oldPath,
        'file_name' => 'lama.pdf',
    ]);

    if ($failure === 'storage') {
        $storage = Mockery::mock($disk);
        $storage->shouldReceive('putFileAs')->once()->andReturnUsing(
            function ($directory, $file, $name) use ($disk) {
                $disk->put(trim($directory.'/'.$name, '/'), 'PDF belum lengkap');

                return false;
            }
        );
        Storage::set('local', $storage);
    } else {
        LaporanTahunan::updated(function () {
            throw new RuntimeException('Simulasi kegagalan sebelum commit');
        });
    }

    $response = $this->actingAs(User::factory()->superAdmin()->create())
        ->put(route('admin.laporan.update', $laporan), [
            'tahun' => 2026,
            'judul' => 'Laporan baru',
            'file_pdf' => UploadedFile::fake()->create('baru.pdf', 128, 'application/pdf'),
        ]);

    if ($failure === 'storage') {
        $response->assertSessionHasErrors('file_pdf');
    } else {
        $response->assertStatus(500);
    }

    expect($laporan->refresh()->judul)->toBe('Laporan lama');
    expect($laporan->file_path)->toBe($oldPath);
    expect($disk->allFiles())->toBe([$oldPath]);
    expect($disk->get($oldPath))->toBe('%PDF-1.4 lama');
    $this->get(route('admin.laporan.preview', $laporan))->assertOk();
})->with(['storage', 'database']);

test('a failed PDF cleanup logs the disk and path for follow-up', function () {
    $path = 'laporan-tahunan/lama.pdf';
    $storage = Mockery::mock(Storage::fake('local'));
    $storage->shouldReceive('delete')->once()->with($path)->andReturnFalse();
    Storage::set('local', $storage);
    Log::spy();

    LaporanTahunan::deleteStoredFile($path, ['local']);

    Log::shouldHaveReceived('warning')->once()->with(
        'Gagal menghapus PDF laporan tahunan.', ['disk' => 'local', 'path' => $path]
    );
});

test('cancelled report creation leaves no orphaned PDF', function () {
    $disk = Storage::fake('local');
    LaporanTahunan::creating(fn () => false);

    $this->actingAs(User::factory()->superAdmin()->create())
        ->post(route('admin.laporan.store'), [
            'tahun' => 2026,
            'judul' => 'Laporan baru',
            'file_pdf' => UploadedFile::fake()->create('baru.pdf', 128, 'application/pdf'),
        ])->assertStatus(500);

    expect($disk->allFiles())->toBeEmpty();
    $this->assertDatabaseMissing('laporan_tahunan', ['tahun' => 2026]);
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
    $this->get(route('admin.laporan.create'))->assertForbidden();
    $this->get(route('admin.laporan.edit', $laporan))->assertForbidden();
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
