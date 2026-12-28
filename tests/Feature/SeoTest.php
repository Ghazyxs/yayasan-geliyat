<?php

use App\Models\BeritaUmum;
use App\Models\Bidang;
use App\Models\Kegiatan;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;

uses(RefreshDatabase::class);

test('beranda menampilkan meta SEO lengkap, Open Graph, dan JSON-LD organisasi', function () {
    $response = $this->get('/');

    $response->assertSuccessful();
    $response->assertSee('lang="id"', false);
    $response->assertSee('<meta name="description"', false);
    $response->assertSee('<meta name="robots" content="index, follow"', false);
    $response->assertSee('<link rel="canonical"', false);
    $response->assertSee('property="og:title"', false);
    $response->assertSee('property="og:image"', false);
    $response->assertSee('name="twitter:card" content="summary_large_image"', false);
    $response->assertSee('"@type":"NGO"', false);
    $response->assertSee('"@type":"WebSite"', false);
    $response->assertSee('<title>Yayasan Geliyat Mahdiesa Nahate | Gerakan Peduli Yatim</title>', false);
    $response->assertSee('property="og:site_name" content="Geliyat"', false);
    expect($response->inertiaProps('seo.description'))
        ->toContain('pembinaan anak yatim', 'Ujungberung, Kota Bandung')
        ->not->toContain('...');

    foreach (['description', 'robots', 'canonical', 'og:type', 'og:title', 'og:description', 'og:url', 'og:image', 'twitter:title', 'twitter:description', 'twitter:image', 'schema-0', 'schema-1'] as $key) {
        $response->assertSee('data-inertia="'.$key.'"', false);
    }
});

test('beranda dan profil memakai identitas serta kontak publik Geliyat yang sama', function () {
    $home = $this->get('/')->assertOk();
    $organization = $home->inertiaProps('seo.json_ld.0');
    $website = $home->inertiaProps('seo.json_ld.1');

    expect($organization['@id'])->toBe(url('/').'/#geliyat')
        ->and($organization['address']['@type'])->toBe('PostalAddress')
        ->and($organization['address']['streetAddress'])->toContain('Cigending', 'Ujungberung')
        ->and($organization['address']['postalCode'])->toBe('40611')
        ->and($organization['areaServed']['name'])->toBe('Kecamatan Ujungberung')
        ->and($organization['contactPoint']['email'])->toBe('admin@geliyat.or.id')
        ->and($organization['contactPoint']['telephone'])->toBe(['+6282126854485', '+6285797243161'])
        ->and($organization['sameAs'])->toContain('https://www.instagram.com/geliyatmahdiesa/')
        ->and($organization['sameAs'])->toContain('https://www.facebook.com/people/Geliyat-Nahate/pfbid02GV49pPsGUggxEfM5AsZkGsr7faV4g9jV6U7zNxxGT5t4MEwbL9jwxZHxEpaoofB7l/')
        ->and($website['publisher']['@id'])->toBe($organization['@id'])
        ->and($this->get('/profil')->assertOk()->inertiaProps('seo.json_ld.0'))->toBe($organization);
});

test('deskripsi bidang yang panjang memakai ringkasan program tanpa memotong kata', function (string $kode, string $program) {
    $bidang = Bidang::updateOrCreate(['kode' => $kode], [
        'nama' => 'Bidang '.ucfirst($kode),
        'deskripsi' => str_repeat('Uraian program bidang. ', 10),
    ]);

    $response = $this->get("/bidang/{$kode}")->assertOk();
    expect($response->inertiaProps('seo.description'))->toContain($program)->not->toContain('...');
    expect($response->inertiaProps('seo.json_ld.0.itemListElement.1.item'))->toBe(url('/bidang'));

    $bidang->update(['deskripsi' => 'Ringkasan terbaru dari pengurus.']);
    expect($this->get("/bidang/{$kode}")->inertiaProps('seo.description'))->toBe('Ringkasan terbaru dari pengurus.');
})->with([
    [Bidang::PENDIDIKAN, 'BINAYA'],
    [Bidang::KEAGAMAAN, 'Al-Qur’an'],
    [Bidang::KEMANUSIAAN, 'santunan'],
    [Bidang::EKONOMI, 'pendampingan usaha'],
]);

test('navigasi Inertia mengganti metadata beranda saat membuka laporan dan login', function () {
    $home = $this->get('/')->assertOk();
    $this->withHeaders([
        'X-Inertia' => 'true',
        'X-Inertia-Version' => $home->viewData('page')['version'] ?? '',
    ]);

    $this->get('/laporan-tahunan')
        ->assertOk()
        ->assertJsonPath('props.seo.canonical', url('/laporan-tahunan'))
        ->assertJsonPath('props.seo.robots', 'index, follow')
        ->assertJsonPath('props.seo.json_ld', []);

    $this->get('/login')
        ->assertOk()
        ->assertJsonPath('props.seo.robots', 'noindex, nofollow')
        ->assertJsonPath('props.seo.json_ld', []);
});

test('halaman detail kegiatan dan berita umum menampilkan metadata dinamis dan JSON-LD artikel', function () {
    $user = User::factory()->create();

    $bidang = Bidang::firstOrCreate(
        ['kode' => Bidang::PENDIDIKAN],
        [
            'nama' => 'Bidang Pendidikan',
            'deskripsi' => 'Program pembinaan pendidikan anak yatim.',
        ]
    );

    $kegiatan = Kegiatan::create([
        'judul' => 'Santunan Pendidikan Semester Baru',
        'bidang_id' => $bidang->id,
        'kategori' => 'Pendidikan',
        'ringkasan' => 'Penyaluran perlengkapan sekolah bagi 120 anak yatim binaan.',
        'deskripsi' => 'Detail kegiatan santunan pendidikan.',
        'lokasi' => 'Bandung',
        'tanggal_kegiatan' => '2026-10-01',
        'created_by' => $user->id,
    ]);

    $berita = BeritaUmum::create([
        'judul' => 'Geliyat Resmikan Ruang Belajar Baru',
        'slug' => 'geliyat-resmikan-ruang-belajar-baru',
        'kategori' => 'Informasi',
        'ringkasan' => 'Ruang belajar baru untuk anak binaan resmi dibuka.',
        'isi' => '<p>Ruang belajar baru telah diresmikan bersama pengurus dan donatur.</p>',
        'tanggal_publikasi' => '2026-10-05',
        'is_published' => true,
        'created_by' => $user->id,
    ]);

    $activity = $this->get("/kegiatan/{$kegiatan->id}")
        ->assertSuccessful()
        ->assertSee('Santunan Pendidikan Semester Baru', false)
        ->assertSee('Penyaluran perlengkapan sekolah bagi 120 anak yatim binaan.', false)
        ->assertSee('property="og:type" content="article"', false)
        ->assertSee('"@type":"Article"', false);

    $news = $this->get("/berita-umum/{$berita->slug}")
        ->assertSuccessful()
        ->assertSee('Geliyat Resmikan Ruang Belajar Baru', false)
        ->assertSee('Ruang belajar baru untuk anak binaan resmi dibuka.', false)
        ->assertSee('property="og:type" content="article"', false)
        ->assertSee('"@type":"NewsArticle"', false);

    foreach (['kegiatan' => $activity, 'berita-umum' => $news] as $path => $response) {
        [$article, $breadcrumbs] = $response->inertiaProps('seo.json_ld');
        expect($article['publisher']['@id'])->toBe(url('/').'/#geliyat')
            ->and($article['inLanguage'])->toBe('id-ID')
            ->and($article['description'])->toBe($response->inertiaProps('seo.description'))
            ->and($breadcrumbs['@type'])->toBe('BreadcrumbList')
            ->and($breadcrumbs['itemListElement'][1]['item'])->toBe(url($path))
            ->and($breadcrumbs['itemListElement'][2]['name'])->toBe($article['headline'])
            ->and($breadcrumbs['itemListElement'][2]['item'])->toBe($response->inertiaProps('seo.canonical'));
    }
});

test('ringkasan singkat memakai isi artikel yang lebih lengkap tanpa memotong kata', function () {
    $berita = BeritaUmum::create([
        'judul' => 'Kelas belajar',
        'slug' => 'kelas-belajar',
        'ringkasan' => 'Info kelas',
        'isi' => '<p>Belajar &amp; bermain.</p><p>'.str_repeat('Kegiatan pendidikan ', 9).'di Bandung.</p>',
        'tanggal_publikasi' => now(),
        'is_published' => true,
        'created_by' => User::factory()->create()->id,
    ]);

    $response = $this->get('/berita-umum/'.$berita->slug)->assertOk();
    $description = $response->inertiaProps('seo.description');
    expect($description)->toStartWith('Belajar & bermain. Kegiatan pendidikan')
        ->toMatch('/(?:Kegiatan|pendidikan)…$/u')
        ->and(mb_strlen($description))->toBeLessThanOrEqual(160)
        ->and($response->inertiaProps('seo.json_ld.0.description'))->toBe($description);

    $berita->update(['isi' => 'Info kelas.']);
    expect($this->get('/berita-umum/'.$berita->slug)->inertiaProps('seo.description'))
        ->toContain('Kelas belajar', 'Yayasan Geliyat');
});

test('halaman privat seperti login diberi meta noindex nofollow', function () {
    $this->get('/login')
        ->assertSuccessful()
        ->assertHeader('X-Robots-Tag', 'noindex, nofollow')
        ->assertDontSee('<link rel="canonical"', false)
        ->assertDontSee('property="og:url"', false)
        ->assertSee('<meta name="robots" content="noindex, nofollow"', false);
});

test('sitemap xml memuat halaman publik, bidang, kegiatan, dan hanya berita yang dipublikasikan', function () {
    Cache::forget('sitemap.xml');

    $user = User::factory()->create();

    $bidang = Bidang::firstOrCreate(
        ['kode' => Bidang::KEMANUSIAAN],
        [
            'nama' => 'Bidang Kemanusiaan',
            'deskripsi' => 'Program kemanusiaan.',
        ]
    );

    $kegiatan = Kegiatan::create([
        'judul' => 'Bakti Sosial Akhir Tahun',
        'bidang_id' => $bidang->id,
        'kategori' => 'Kemanusiaan',
        'deskripsi' => 'Aksi kemanusiaan.',
        'lokasi' => 'Bandung',
        'tanggal_kegiatan' => '2026-11-01',
        'created_by' => $user->id,
    ]);

    $published = BeritaUmum::create([
        'judul' => 'Berita Terbit',
        'slug' => 'berita-terbit',
        'isi' => 'Isi berita terbit.',
        'tanggal_publikasi' => '2026-11-02',
        'is_published' => true,
        'created_by' => $user->id,
    ]);

    BeritaUmum::create([
        'judul' => 'Berita Draft',
        'slug' => 'berita-draft',
        'isi' => 'Isi berita draft.',
        'tanggal_publikasi' => '2026-11-03',
        'is_published' => false,
        'created_by' => $user->id,
    ]);

    $response = $this->get('/sitemap.xml');

    $response->assertSuccessful();
    $response->assertHeader('Content-Type', 'application/xml; charset=UTF-8');
    $response->assertSee('/profil</loc>', false);
    $response->assertSee('/donasi</loc>', false);
    $response->assertSee('/bidang/kemanusiaan</loc>', false);
    $response->assertSee("/kegiatan/{$kegiatan->id}</loc>", false);
    $response->assertSee('/berita-umum/berita-terbit</loc>', false);
    $response->assertDontSee('/berita-umum/berita-draft</loc>', false);
    $response->assertDontSee('/admin/');
    $response->assertDontSee('/donasi/invoice/');

    $published->update(['is_published' => false]);
    $this->get('/sitemap.xml')->assertOk()->assertDontSee('/berita-umum/berita-terbit</loc>', false);
    $kegiatan->delete();
    $this->get('/sitemap.xml')->assertOk()
        ->assertDontSee('/berita-umum/berita-terbit</loc>', false)
        ->assertDontSee("/kegiatan/{$kegiatan->id}</loc>", false);
});

test('json-ld meng-escape tag penutup script untuk mencegah stored xss', function () {
    $user = User::factory()->create();

    $bidang = Bidang::firstOrCreate(
        ['kode' => Bidang::PENDIDIKAN],
        [
            'nama' => 'Bidang Pendidikan',
            'deskripsi' => 'Program pembinaan pendidikan anak yatim.',
        ]
    );

    $kegiatan = Kegiatan::create([
        'judul' => 'Santunan </script><script>window.__xss=1</script>',
        'bidang_id' => $bidang->id,
        'kategori' => 'Pendidikan',
        'deskripsi' => 'Deskripsi uji keamanan JSON-LD.',
        'lokasi' => 'Bandung',
        'tanggal_kegiatan' => '2026-11-10',
        'created_by' => $user->id,
    ]);

    $response = $this->get("/kegiatan/{$kegiatan->id}");

    $response->assertSuccessful();
    $response->assertDontSee('</script><script>window.__xss=1</script>', false);
    $response->assertSee('\u003C/script\u003E', false);
});
