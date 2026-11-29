<?php

use App\Models\BeritaUmum;
use App\Models\Bidang;
use App\Models\Kegiatan;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->seed(DatabaseSeeder::class);
});

test('halaman berita umum menampilkan state kosong saat belum ada berita dipublikasikan', function () {
    $this->get(route('berita-umum'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('public/berita-umum')
            ->has('beritaList', 0)
        );
});

test('halaman berita umum menampilkan daftar berita yang dipublikasikan dan detail berita dapat diakses', function () {
    $user = User::first();

    $published = BeritaUmum::create([
        'judul' => 'Pengumuman Jadwal Santunan Rutin',
        'slug' => 'pengumuman-jadwal-santunan-rutin',
        'kategori' => 'Pengumuman',
        'ringkasan' => 'Informasi pelaksanaan santunan rutin bulanan Yayasan Geliyat.',
        'isi' => "Santunan rutin akan dilaksanakan di sekretariat yayasan.\n\nMohon kehadiran seluruh penerima manfaat tepat waktu.",
        'tanggal_publikasi' => '2026-11-10',
        'is_published' => true,
        'created_by' => $user?->id,
    ]);

    BeritaUmum::create([
        'judul' => 'Draft Berita Internal',
        'slug' => 'draft-berita-internal',
        'kategori' => 'Informasi',
        'isi' => 'Belum dipublikasikan.',
        'tanggal_publikasi' => '2026-11-12',
        'is_published' => false,
        'created_by' => $user?->id,
    ]);

    $this->get(route('berita-umum'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('public/berita-umum')
            ->has('beritaList', 1)
            ->where('beritaList.0.judul', $published->judul)
            ->where('beritaList.0.slug', $published->slug)
            ->where('beritaList.0.kategori', 'Pengumuman')
        );

    $this->get(route('berita-umum.show', $published->slug))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('public/berita-umum-detail')
            ->where('berita.judul', $published->judul)
            ->where('berita.isi', $published->isi)
        );

    $this->get(route('berita-umum.show', 'draft-berita-internal'))
        ->assertNotFound();
});

test('beranda menampilkan kegiatan terbaru dari database untuk banner hero', function () {
    $bidang = Bidang::where('kode', Bidang::PENDIDIKAN)->firstOrFail();
    $user = User::first();

    $this->get(route('home'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('welcome')
            ->has('kegiatanTerbaru', 0)
        );

    Kegiatan::create([
        'bidang_id' => $bidang->id,
        'judul' => 'Bimbingan Belajar SINAR Pekan Ini',
        'kategori' => 'Pendidikan',
        'deskripsi' => 'Kegiatan belajar mengajar rutin untuk anak yatim tingkat SD.',
        'tanggal_kegiatan' => '2026-11-11',
        'lokasi' => 'Sekretariat Yayasan Geliyat',
        'is_published' => true,
        'created_by' => $user?->id,
    ]);

    $this->get(route('home'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('welcome')
            ->has('kegiatanTerbaru', 1)
            ->where('kegiatanTerbaru.0.judul', 'Bimbingan Belajar SINAR Pekan Ini')
        );
});

test('beranda menggabungkan kegiatan dan berita umum terpublikasi ke heroSlides maksimal 5 slide terurut terbaru', function () {
    $bidang = Bidang::where('kode', Bidang::PENDIDIKAN)->firstOrFail();
    $user = User::first();

    foreach ([
        ['judul' => 'Kegiatan Lama 1', 'tanggal' => '2026-11-01'],
        ['judul' => 'Kegiatan Sedang 2', 'tanggal' => '2026-11-05'],
        ['judul' => 'Kegiatan Baru 3', 'tanggal' => '2026-11-12'],
        ['judul' => 'Kegiatan Paling Baru 4', 'tanggal' => '2026-11-18'],
    ] as $row) {
        Kegiatan::create([
            'bidang_id' => $bidang->id,
            'judul' => $row['judul'],
            'kategori' => 'Pendidikan',
            'deskripsi' => 'Deskripsi '.$row['judul'],
            'tanggal_kegiatan' => $row['tanggal'],
            'lokasi' => 'Bandung',
            'created_by' => $user?->id,
        ]);
    }

    BeritaUmum::create([
        'judul' => 'Berita Paling Baru 5',
        'slug' => 'berita-paling-baru-5',
        'kategori' => 'Informasi',
        'isi' => 'Isi berita paling baru.',
        'tanggal_publikasi' => '2026-11-20',
        'is_published' => true,
        'created_by' => $user?->id,
    ]);

    BeritaUmum::create([
        'judul' => 'Berita Tengah 6',
        'slug' => 'berita-tengah-6',
        'kategori' => 'Informasi',
        'isi' => 'Isi berita tengah.',
        'tanggal_publikasi' => '2026-11-10',
        'is_published' => true,
        'created_by' => $user?->id,
    ]);

    BeritaUmum::create([
        'judul' => 'Berita Draft Tersembunyi',
        'slug' => 'berita-draft-tersembunyi',
        'kategori' => 'Informasi',
        'isi' => 'Tidak boleh muncul di beranda.',
        'tanggal_publikasi' => '2026-11-25',
        'is_published' => false,
        'created_by' => $user?->id,
    ]);

    $this->get(route('home'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('welcome')
            ->has('heroSlides', 5)
            ->where('heroSlides.0.judul', 'Berita Paling Baru 5')
            ->where('heroSlides.0.tipe', 'berita')
            ->where('heroSlides.0.href', '/berita-umum/berita-paling-baru-5')
            ->where('heroSlides.1.judul', 'Kegiatan Paling Baru 4')
            ->where('heroSlides.1.tipe', 'kegiatan')
            ->where('heroSlides.2.judul', 'Kegiatan Baru 3')
            ->where('heroSlides.3.judul', 'Berita Tengah 6')
            ->where('heroSlides.4.judul', 'Kegiatan Sedang 2')
        );
});
