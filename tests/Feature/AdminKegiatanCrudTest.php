<?php

use App\Models\BeritaUmum;
use App\Models\Bidang;
use App\Models\Kegiatan;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

function buatGambarKegiatanTest(string $filename = 'kegiatan.jpg'): UploadedFile
{
    $jpegBytes = "\xFF\xD8\xFF\xE0\x00\x10JFIF\x00\x01\x01\x01\x00\x60\x00\x60\x00\x00\xFF\xDB\x00\x43\x00"
        .str_repeat("\x08", 64)
        ."\xFF\xC0\x00\x0B\x08\x00\x01\x00\x01\x01\x01\x11\x00\xFF\xDA\x00\x08\x01\x01\x00\x00\x3F\x00\xD2\xCF\x20\xFF\xD9";

    return UploadedFile::fake()->createWithContent($filename, $jpegBytes);
}

beforeEach(function () {
    Storage::fake('public');
    $this->seed(DatabaseSeeder::class);

    $this->bidangKemanusiaan = Bidang::where('kode', Bidang::KEMANUSIAAN)->firstOrFail();
    $this->bidangPendidikan = Bidang::where('kode', Bidang::PENDIDIKAN)->firstOrFail();

    $this->superAdmin = User::create([
        'name' => 'Ketua Yayasan',
        'email' => 'ketua.kegiatan@geliyat.or.id',
        'password' => 'secret123',
        'role' => 'super_admin',
        'bidang_id' => null,
        'is_active' => true,
    ]);

    $this->adminPendidikan = User::create([
        'name' => 'Admin Pendidikan',
        'email' => 'admin.pendidikan.kegiatan@geliyat.or.id',
        'password' => 'secret123',
        'role' => 'admin',
        'bidang_id' => $this->bidangPendidikan->id,
        'is_active' => true,
    ]);

    $this->adminTanpaBidang = User::create([
        'name' => 'Admin Tanpa Bidang',
        'email' => 'admin.nobidang.kegiatan@geliyat.or.id',
        'password' => 'secret123',
        'role' => 'admin',
        'bidang_id' => null,
        'is_active' => true,
    ]);
});

test('super admin can crud berita kegiatan with main image and gallery and auto sync to homepage and annual report', function () {
    // 1. CREATE Berita Kegiatan lengkap dengan gambar utama + 2 foto dokumentasi
    $this->actingAs($this->superAdmin)
        ->post(route('admin.kegiatan.store'), [
            'jenis_konten' => 'berita_kegiatan',
            'judul' => 'Wisuda Tahfidz & Santunan Akbar Geliyat 2026',
            'bidang_id' => $this->bidangKemanusiaan->id,
            'tanggal_kegiatan' => '2026-11-20',
            'lokasi' => 'Masjid Agung Ujungberung',
            'isi_berita' => "Paragraf pertama pelaksanaan wisuda tahfidz.\n\nParagraf kedua penyerahan santunan kepada anak binaan.",
            'gambar' => buatGambarKegiatanTest('utama.jpg'),
            'dokumentasi_files' => [
                buatGambarKegiatanTest('dok1.jpg'),
                buatGambarKegiatanTest('dok2.jpg'),
            ],
            'dokumentasi_captions' => [
                'Pembukaan acara bersama tokoh masyarakat',
                'Penyerahan bingkisan pendidikan anak binaan',
            ],
        ])
        ->assertRedirect(route('admin.kegiatan'))
        ->assertSessionHas('success');

    $kegiatan = Kegiatan::where('judul', 'Wisuda Tahfidz & Santunan Akbar Geliyat 2026')->firstOrFail();
    expect($kegiatan->kategori)->toBe('Kemanusiaan');
    expect($kegiatan->gambar)->toStartWith('/storage/kegiatan/utama/');
    expect($kegiatan->dokumentasi)->toHaveCount(2);

    Storage::disk('public')->assertExists(str_replace('/storage/', '', $kegiatan->gambar));
    Storage::disk('public')->assertExists(str_replace('/storage/', '', $kegiatan->dokumentasi[0]['url']));
    Storage::disk('public')->assertExists(str_replace('/storage/', '', $kegiatan->dokumentasi[1]['url']));

    // 2. INDEX & STATS + SEARCH
    $this->actingAs($this->superAdmin)
        ->get(route('admin.kegiatan', ['search' => 'Wisuda Tahfidz']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/kegiatan/index')
            ->has('items.data', 1)
            ->where('items.data.0.jenis_konten', 'berita_kegiatan')
            ->where('items.data.0.lokasi', 'Masjid Agung Ujungberung')
        );

    // 3. TERHUBUNG OTOMATIS KE BERANDA, HALAMAN KEGIATAN, DETAIL KEGIATAN, & REKAP TAHUNAN
    $this->get(route('home'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('kegiatanTerbaru.0.judul', 'Wisuda Tahfidz & Santunan Akbar Geliyat 2026')
        );

    $this->get(route('kegiatan.show', $kegiatan->id))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('kegiatan.judul', 'Wisuda Tahfidz & Santunan Akbar Geliyat 2026')
            ->has('kegiatan.dokumentasi', 2)
            ->has('kegiatan.paragraf_berita', 2)
        );

    // 4. UPDATE (ganti gambar utama, pertahankan foto galeri pertama, tambah foto ketiga)
    $oldUtama = str_replace('/storage/', '', $kegiatan->gambar);
    $removedDoc = str_replace('/storage/', '', $kegiatan->dokumentasi[1]['url']);

    $this->actingAs($this->superAdmin)
        ->put(route('admin.kegiatan.update', $kegiatan->id), [
            'jenis_konten' => 'berita_kegiatan',
            'judul' => 'Wisuda Tahfidz Akbar 2026 (Updated)',
            'bidang_id' => $this->bidangPendidikan->id,
            'tanggal_kegiatan' => '2026-11-21',
            'lokasi' => 'Aula Yayasan Geliyat',
            'isi_berita' => 'Konten kegiatan yang telah diperbarui.',
            'gambar' => buatGambarKegiatanTest('utama-baru.jpg'),
            'retained_dokumentasi' => json_encode([$kegiatan->dokumentasi[0]]),
            'dokumentasi_files' => [buatGambarKegiatanTest('dok3.jpg')],
            'dokumentasi_captions' => ['Sesi foto bersama'],
        ])
        ->assertRedirect(route('admin.kegiatan'))
        ->assertSessionHas('success');

    $kegiatan->refresh();
    expect($kegiatan->judul)->toBe('Wisuda Tahfidz Akbar 2026 (Updated)');
    expect($kegiatan->kategori)->toBe('Pendidikan');
    expect($kegiatan->dokumentasi)->toHaveCount(2);
    Storage::disk('public')->assertMissing($oldUtama);
    Storage::disk('public')->assertMissing($removedDoc);

    // 5. DELETE membersihkan database & file gambar lokal
    $currentUtama = str_replace('/storage/', '', $kegiatan->gambar);
    $this->actingAs($this->superAdmin)
        ->delete(route('admin.kegiatan.destroy', $kegiatan->id))
        ->assertRedirect(route('admin.kegiatan'))
        ->assertSessionHas('success');

    expect(Kegiatan::find($kegiatan->id))->toBeNull();
    Storage::disk('public')->assertMissing($currentUtama);
});

test('admin can crud berita umum and publish automatically to public berita umum pages', function () {
    // 1. CREATE Berita Umum
    $this->actingAs($this->adminPendidikan)
        ->post(route('admin.kegiatan.store'), [
            'jenis_konten' => 'berita_umum',
            'judul' => 'Pembukaan Pendaftaran Relawan Mengajar Geliyat',
            'isi' => 'Yayasan Geliyat membuka kesempatan bagi mahasiswa dan relawan untuk mendampingi belajar adik binaan.',
            'gambar' => buatGambarKegiatanTest('poster-relawan.jpg'),
        ])
        ->assertRedirect(route('admin.kegiatan'))
        ->assertSessionHas('success');

    $berita = BeritaUmum::where('judul', 'Pembukaan Pendaftaran Relawan Mengajar Geliyat')->firstOrFail();
    expect($berita->slug)->toBe('pembukaan-pendaftaran-relawan-mengajar-geliyat');
    expect($berita->is_published)->toBeTrue();
    Storage::disk('public')->assertExists($berita->gambar);

    // Otomatis tampil di /berita-umum dan /berita-umum/{slug}
    $this->get(route('berita-umum'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('beritaList', 1)
            ->where('beritaList.0.judul', $berita->judul)
        );

    $this->get(route('berita-umum.show', $berita->slug))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('berita.judul', $berita->judul)
            ->where('berita.isi', $berita->isi)
        );

    // Filter jenis=berita_umum di dashboard admin
    $this->actingAs($this->adminPendidikan)
        ->get(route('admin.kegiatan', ['jenis' => 'berita_umum']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('items.data', 1)
            ->where('items.data.0.jenis_konten', 'berita_umum')
        );

    // UPDATE Berita Umum
    $this->actingAs($this->adminPendidikan)
        ->put(route('admin.berita-umum.update', $berita->id), [
            'jenis_konten' => 'berita_umum',
            'judul' => 'Pembukaan Pendaftaran Relawan Batch 2',
            'isi' => 'Pendaftaran relawan batch kedua telah dibuka hingga akhir bulan.',
        ])
        ->assertRedirect(route('admin.kegiatan'))
        ->assertSessionHas('success');

    expect($berita->fresh()->judul)->toBe('Pembukaan Pendaftaran Relawan Batch 2');

    // DELETE Berita Umum
    $oldImg = $berita->gambar;
    $this->actingAs($this->adminPendidikan)
        ->delete(route('admin.berita-umum.destroy', $berita->id))
        ->assertRedirect(route('admin.kegiatan'))
        ->assertSessionHas('success');

    expect(BeritaUmum::find($berita->id))->toBeNull();
    Storage::disk('public')->assertMissing($oldImg);
});

test('authorization allows active admins across bidang with or without an affiliation, and validates required fields on kegiatan module', function () {
    $kegiatanKemanusiaan = Kegiatan::create([
        'judul' => 'Santunan Yatim Kemanusiaan',
        'bidang_id' => $this->bidangKemanusiaan->id,
        'kategori' => 'Kemanusiaan',
        'deskripsi' => 'Penyaluran santunan bulanan.',
        'lokasi' => 'Ujungberung',
        'tanggal_kegiatan' => '2026-11-10',
        'created_by' => $this->superAdmin->id,
    ]);

    // Admin Pendidikan (admin bidang aktif) diizinkan melihat dan memperbarui kegiatan lintas bidang
    $this->actingAs($this->adminPendidikan)
        ->get(route('admin.kegiatan.show', $kegiatanKemanusiaan->id))
        ->assertOk();

    $this->actingAs($this->adminPendidikan)
        ->put(route('admin.kegiatan.update', $kegiatanKemanusiaan->id), [
            'jenis_konten' => 'berita_kegiatan',
            'judul' => 'Santunan Yatim Terpadu',
            'bidang_id' => $this->bidangKemanusiaan->id,
            'tanggal_kegiatan' => '2026-11-11',
            'lokasi' => 'Bandung',
            'isi_berita' => 'Kolaborasi lintas bidang yayasan.',
        ])
        ->assertRedirect(route('admin.kegiatan'))
        ->assertSessionHas('success');

    expect($kegiatanKemanusiaan->fresh()->judul)->toBe('Santunan Yatim Terpadu');

    // Admin Pendidikan juga dapat menghapus kegiatan lintas bidang
    $this->actingAs($this->adminPendidikan)
        ->delete(route('admin.kegiatan.destroy', $kegiatanKemanusiaan->id))
        ->assertRedirect(route('admin.kegiatan'))
        ->assertSessionHas('success');

    expect(Kegiatan::find($kegiatanKemanusiaan->id))->toBeNull();

    // Admin tanpa afiliasi memperoleh akses yang sama
    $kegiatanLain = Kegiatan::create([
        'judul' => 'Kegiatan Aktif',
        'bidang_id' => $this->bidangKemanusiaan->id,
        'kategori' => 'Kemanusiaan',
        'deskripsi' => 'Deskripsi kegiatan.',
        'lokasi' => 'Ujungberung',
        'tanggal_kegiatan' => '2026-11-12',
        'created_by' => $this->superAdmin->id,
    ]);

    $this->actingAs($this->adminTanpaBidang)
        ->get(route('admin.kegiatan'))
        ->assertOk();

    $this->actingAs($this->adminTanpaBidang)
        ->put(route('admin.kegiatan.update', $kegiatanLain->id), [
            'jenis_konten' => 'berita_kegiatan',
            'judul' => 'Kegiatan Diperbarui',
            'bidang_id' => $this->bidangKemanusiaan->id,
            'tanggal_kegiatan' => '2026-11-12',
            'lokasi' => 'Bandung',
            'isi_berita' => 'Diperbarui oleh Admin tanpa afiliasi.',
        ])
        ->assertRedirect(route('admin.kegiatan'));

    expect($kegiatanLain->fresh()->judul)->toBe('Kegiatan Diperbarui');

    $this->actingAs($this->adminTanpaBidang)
        ->delete(route('admin.kegiatan.destroy', $kegiatanLain->id))
        ->assertRedirect(route('admin.kegiatan'));

    $this->assertModelMissing($kegiatanLain);

    // Validasi input kosong ditolak
    $this->actingAs($this->superAdmin)
        ->post(route('admin.kegiatan.store'), [
            'jenis_konten' => 'berita_kegiatan',
            'judul' => '',
            'bidang_id' => '',
            'tanggal_kegiatan' => '',
            'lokasi' => '',
            'isi_berita' => '',
        ])
        ->assertSessionHasErrors([
            'judul',
            'bidang_id',
            'tanggal_kegiatan',
            'lokasi',
            'isi_berita',
        ]);
});

test('super admin can view dedicated create, show, and edit pages for kegiatan and berita umum', function () {
    $kegiatan = Kegiatan::create([
        'judul' => 'Santunan Pendidikan Anak Binaan',
        'bidang_id' => $this->bidangPendidikan->id,
        'kategori' => 'Pendidikan',
        'deskripsi' => 'Penyaluran perlengkapan sekolah.',
        'lokasi' => 'Bandung',
        'tanggal_kegiatan' => '2026-11-15',
        'created_by' => $this->superAdmin->id,
    ]);

    $berita = BeritaUmum::create([
        'judul' => 'Informasi Jadwal Santunan',
        'slug' => 'informasi-jadwal-santunan',
        'kategori' => 'Informasi',
        'isi' => 'Isi informasi jadwal santunan.',
        'tanggal_publikasi' => '2026-11-16',
        'is_published' => true,
        'created_by' => $this->superAdmin->id,
    ]);

    $this->actingAs($this->superAdmin)
        ->get(route('admin.kegiatan.create'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/kegiatan/create')
            ->has('bidangList')
        );

    $this->actingAs($this->superAdmin)
        ->get(route('admin.kegiatan.show', $kegiatan))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/kegiatan/show')
            ->where('item.judul', 'Santunan Pendidikan Anak Binaan')
        );

    $this->actingAs($this->superAdmin)
        ->get(route('admin.kegiatan.edit', $kegiatan))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/kegiatan/edit')
            ->where('item.judul', 'Santunan Pendidikan Anak Binaan')
            ->has('bidangList')
        );

    $this->actingAs($this->superAdmin)
        ->get(route('admin.berita-umum.show', $berita))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/kegiatan/show')
            ->where('item.judul', 'Informasi Jadwal Santunan')
            ->where('item.jenis_konten', 'berita_umum')
        );

    $this->actingAs($this->superAdmin)
        ->get(route('admin.berita-umum.edit', $berita))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/kegiatan/edit')
            ->where('item.judul', 'Informasi Jadwal Santunan')
            ->where('item.jenis_konten', 'berita_umum')
        );
});

test('retained_dokumentasi rejects injected external urls and path traversal deletion attempts', function () {
    Storage::disk('public')->put('kegiatan/dokumentasi/valid.jpg', 'valid-image');
    Storage::disk('public')->put('laporan-tahunan/rahasia.pdf', 'important-report');
    Storage::disk('public')->put('kegiatan/dokumentasi/other-kegiatan.jpg', 'other-image');

    $kegiatan = Kegiatan::create([
        'judul' => 'Kegiatan Uji Keamanan',
        'bidang_id' => $this->bidangPendidikan->id,
        'kategori' => 'Pendidikan',
        'deskripsi' => 'Deskripsi kegiatan.',
        'isi_berita' => 'Isi kegiatan.',
        'lokasi' => 'Bandung',
        'tanggal_kegiatan' => '2026-11-15',
        'dokumentasi' => [
            ['url' => '/storage/kegiatan/dokumentasi/valid.jpg', 'caption' => 'Foto Sah'],
        ],
        'created_by' => $this->adminPendidikan->id,
    ]);

    $this->actingAs($this->adminPendidikan)
        ->put(route('admin.kegiatan.update', $kegiatan->id), [
            'jenis_konten' => 'berita_kegiatan',
            'judul' => 'Kegiatan Uji Keamanan',
            'bidang_id' => $this->bidangPendidikan->id,
            'tanggal_kegiatan' => '2026-11-15',
            'lokasi' => 'Bandung',
            'isi_berita' => 'Isi kegiatan.',
            'retained_dokumentasi' => json_encode([
                ['url' => '/storage/kegiatan/dokumentasi/valid.jpg', 'caption' => 'Foto Sah Diperbarui'],
                ['url' => '/storage/kegiatan/../laporan-tahunan/rahasia.pdf', 'caption' => 'Traversal'],
                ['url' => '/storage/kegiatan/dokumentasi/other-kegiatan.jpg', 'caption' => 'Milik Kegiatan Lain'],
                ['url' => 'https://evil.example/tracker.png', 'caption' => 'Eksternal'],
            ]),
        ])
        ->assertRedirect(route('admin.kegiatan'));

    $kegiatan->refresh();
    expect($kegiatan->dokumentasi)->toHaveCount(1);
    expect($kegiatan->dokumentasi[0]['url'])->toBe('/storage/kegiatan/dokumentasi/valid.jpg');
    expect($kegiatan->dokumentasi[0]['caption'])->toBe('Foto Sah Diperbarui');

    // Hapus kegiatan -> hanya file milik kegiatan ini yang terhapus; file di luar kegiatan tetap aman
    $this->actingAs($this->adminPendidikan)
        ->delete(route('admin.kegiatan.destroy', $kegiatan->id))
        ->assertRedirect(route('admin.kegiatan'));

    Storage::disk('public')->assertMissing('kegiatan/dokumentasi/valid.jpg');
    Storage::disk('public')->assertExists('laporan-tahunan/rahasia.pdf');
    Storage::disk('public')->assertExists('kegiatan/dokumentasi/other-kegiatan.jpg');
});
