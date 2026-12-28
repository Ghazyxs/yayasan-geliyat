<?php

namespace App\Support;

use App\Models\BeritaUmum;
use App\Models\Bidang;
use App\Models\Kegiatan;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class Seo
{
    public const SITE_NAME = 'Yayasan Geliyat Mahdiesa Nahate';

    private const SHORT_NAME = 'Geliyat';

    public const DEFAULT_DESCRIPTION = 'Geliyat merupakan Gerakan Peduli Yatim yang berfokus pada pembinaan anak yatim di Ujungberung, Kota Bandung, melalui program sosial dan pendidikan.';

    /** @var array<string, string> */
    private const BIDANG_SUMMARIES = [
        Bidang::PENDIDIKAN => 'Melalui BINAYA (Bina Anak Yatim), Geliyat mendampingi anak yatim di Ujungberung dalam belajar dan mengembangkan potensi mereka.',
        Bidang::KEAGAMAAN => 'Geliyat membimbing anak yatim dalam membaca Al-Qur’an dan menerapkan ajaran Islam dalam keseharian. Ibu yatim juga mengikuti pembinaan keagamaan.',
        Bidang::KEMANUSIAAN => 'Geliyat mendampingi anak yatim dan keluarganya di lima kelurahan di Ujungberung melalui santunan rutin dan bantuan kebutuhan dasar.',
        Bidang::EKONOMI => 'Geliyat membantu ibu yatim mengembangkan keterampilan dan memperoleh pendampingan usaha untuk mendukung kemandirian ekonomi keluarga.',
    ];

    public const DEFAULT_IMAGE = '/images/hero-cover.jpg';

    public const LOGO_PATH = '/images/logo.png';

    /**
     * Resolusi metadata SEO lengkap berdasarkan request & route aktif.
     *
     * @return array{
     *     title: string,
     *     description: string,
     *     canonical: string,
     *     robots: string,
     *     og_type: string,
     *     image: string,
     *     site_name: string,
     *     locale: string,
     *     html_lang: string,
     *     json_ld: array<int, array<string, mixed>>
     * }
     */
    public static function forRequest(Request $request): array
    {
        $routeName = (string) ($request->route()?->getName() ?? '');
        $baseUrl = rtrim((string) config('app.url', $request->getSchemeAndHttpHost()), '/');
        $canonical = self::canonicalUrl($request, $baseUrl);

        if (self::isNoIndexRoute($request)) {
            return self::build(
                title: self::SITE_NAME,
                description: self::DEFAULT_DESCRIPTION,
                canonical: '',
                robots: 'noindex, nofollow',
                baseUrl: $baseUrl,
            );
        }

        return match ($routeName) {
            'home' => self::build(
                title: self::SITE_NAME.' | Gerakan Peduli Yatim',
                description: self::DEFAULT_DESCRIPTION,
                canonical: $baseUrl.'/',
                baseUrl: $baseUrl,
                jsonLd: [
                    self::organizationSchema($baseUrl),
                    self::websiteSchema($baseUrl),
                ],
            ),
            'profil' => self::build(
                title: 'Profil '.self::SITE_NAME.' | Bandung',
                description: 'Kenali sejarah, visi, dan misi Geliyat serta awal mula Gerakan Peduli Yatim di Kecamatan Ujungberung, Kota Bandung.',
                canonical: $baseUrl.'/profil',
                baseUrl: $baseUrl,
                jsonLd: [self::organizationSchema($baseUrl)],
            ),
            'profil-pimpinan' => self::build(
                title: 'Pembina, Pengawas, dan Pengurus | '.self::SITE_NAME,
                description: 'Kenali para pembina, pengawas, dan pengurus Yayasan Geliyat Mahdiesa Nahate beserta peran mereka dalam mengelola yayasan.',
                canonical: $baseUrl.'/profil-pimpinan',
                baseUrl: $baseUrl,
            ),
            'bidang' => self::build(
                title: 'Empat Bidang Pembinaan Anak Yatim | '.self::SHORT_NAME,
                description: 'Geliyat membina anak yatim dan mendampingi keluarganya melalui empat bidang: pendidikan, keagamaan, kemanusiaan, dan pengembangan ekonomi.',
                canonical: $baseUrl.'/bidang',
                baseUrl: $baseUrl,
            ),
            'bidang.show' => self::forBidang($request, $baseUrl, $canonical),
            'kegiatan' => self::build(
                title: 'Kegiatan Pembinaan Anak Yatim | '.self::SHORT_NAME,
                description: 'Lihat dokumentasi kegiatan Geliyat bersama anak yatim, mulai dari santunan rutin hingga kegiatan belajar dan rekreasi.',
                canonical: $baseUrl.'/kegiatan',
                baseUrl: $baseUrl,
            ),
            'kegiatan.show' => self::forKegiatan($request, $baseUrl, $canonical),
            'berita-umum' => self::build(
                title: 'Berita dan Pengumuman | '.self::SITE_NAME,
                description: 'Halaman resmi Geliyat untuk berita yayasan, pengumuman program pembinaan anak yatim, dan informasi bagi masyarakat serta donatur.',
                canonical: $baseUrl.'/berita-umum',
                baseUrl: $baseUrl,
            ),
            'berita-umum.show' => self::forBeritaUmum($request, $baseUrl, $canonical),
            'laporan-tahunan' => self::build(
                title: 'Laporan Tahunan | '.self::SITE_NAME,
                description: 'Geliyat menerbitkan laporan kegiatan tahunan di halaman ini. Masyarakat dan donatur dapat membaca atau mengunduh setiap laporan setelah terbit.',
                canonical: $baseUrl.'/laporan-tahunan',
                baseUrl: $baseUrl,
            ),
            'donasi' => self::build(
                title: 'Informasi Donasi untuk Pembinaan Anak Yatim | '.self::SHORT_NAME,
                description: 'Informasi tentang infak, sedekah, dan santunan pendidikan untuk mendukung pembinaan anak yatim oleh Geliyat di Ujungberung, Kota Bandung.',
                canonical: $baseUrl.'/donasi',
                baseUrl: $baseUrl,
            ),
            default => self::defaults($baseUrl, $canonical),
        };
    }

    /**
     * Metadata SEO default sebagai fallback aman untuk Blade.
     *
     * @return array{
     *     title: string,
     *     description: string,
     *     canonical: string,
     *     robots: string,
     *     og_type: string,
     *     image: string,
     *     site_name: string,
     *     locale: string,
     *     html_lang: string,
     *     json_ld: array<int, array<string, mixed>>
     * }
     */
    public static function defaults(?string $baseUrl = null, ?string $canonical = null): array
    {
        $resolvedBaseUrl = rtrim($baseUrl ?? (string) config('app.url', 'https://geliyat.or.id'), '/');

        return self::build(
            title: self::SITE_NAME,
            description: self::DEFAULT_DESCRIPTION,
            canonical: $canonical ?? ($resolvedBaseUrl.'/'),
            baseUrl: $resolvedBaseUrl,
        );
    }

    /**
     * @return array{
     *     title: string,
     *     description: string,
     *     canonical: string,
     *     robots: string,
     *     og_type: string,
     *     image: string,
     *     site_name: string,
     *     locale: string,
     *     html_lang: string,
     *     json_ld: array<int, array<string, mixed>>
     * }
     */
    private static function forBidang(Request $request, string $baseUrl, string $canonical): array
    {
        $identitas = $request->route('bidang');
        $bidang = null;

        if ($identitas instanceof Bidang) {
            $bidang = $identitas;
        } elseif (is_string($identitas)) {
            $bidang = ctype_digit($identitas)
                ? Bidang::query()->find((int) $identitas)
                : Bidang::query()->where('kode', strtolower(trim($identitas)))->first();
        }

        if (! $bidang) {
            return self::defaults($baseUrl, $canonical);
        }

        $bidangCanonical = $baseUrl.'/bidang/'.$bidang->kode;
        $description = $bidang->deskripsi ?: $bidang->deskripsi_lengkap;
        if (isset(self::BIDANG_SUMMARIES[$bidang->kode]) && mb_strwidth((string) $description) > 160) {
            $description = self::BIDANG_SUMMARIES[$bidang->kode];
        }

        return self::build(
            title: $bidang->nama.' | '.self::SHORT_NAME,
            description: self::cleanDescription($description, "Program {$bidang->nama} di ".self::SITE_NAME.'.'),
            canonical: $bidangCanonical,
            image: $bidang->gambar,
            baseUrl: $baseUrl,
            jsonLd: [self::breadcrumbSchema($baseUrl, 'Bidang', '/bidang', $bidang->nama, $bidangCanonical)],
        );
    }

    /**
     * @return array{
     *     title: string,
     *     description: string,
     *     canonical: string,
     *     robots: string,
     *     og_type: string,
     *     image: string,
     *     site_name: string,
     *     locale: string,
     *     html_lang: string,
     *     json_ld: array<int, array<string, mixed>>
     * }
     */
    private static function forKegiatan(Request $request, string $baseUrl, string $canonical): array
    {
        $param = $request->route('kegiatan');
        $kegiatan = $param instanceof Kegiatan
            ? $param
            : (is_numeric($param) ? Kegiatan::query()->find((int) $param) : null);

        if (! $kegiatan) {
            return self::defaults($baseUrl, $canonical);
        }

        $description = self::articleDescription(
            $kegiatan->ringkasan,
            $kegiatan->isi_berita ?: $kegiatan->deskripsi,
            "Dokumentasi kegiatan {$kegiatan->judul} oleh ".self::SITE_NAME.'.'
        );
        $imageUrl = self::absoluteImageUrl($kegiatan->gambar, $baseUrl);
        $articleUrl = $baseUrl.'/kegiatan/'.$kegiatan->id;

        $articleSchema = [
            '@context' => 'https://schema.org',
            '@type' => 'Article',
            'inLanguage' => 'id-ID',
            'headline' => $kegiatan->judul,
            'description' => $description,
            'image' => [$imageUrl],
            'datePublished' => ($kegiatan->created_at ?? $kegiatan->tanggal_kegiatan)->toIso8601String(),
            'dateModified' => ($kegiatan->updated_at ?? $kegiatan->tanggal_kegiatan)->toIso8601String(),
            'mainEntityOfPage' => [
                '@type' => 'WebPage',
                '@id' => $articleUrl,
            ],
            'author' => [
                '@type' => 'Organization',
                'name' => self::SITE_NAME,
            ],
            'publisher' => self::publisherSchema($baseUrl),
        ];

        return self::build(
            title: $kegiatan->judul.' | Kegiatan '.self::SHORT_NAME,
            description: $description,
            canonical: $articleUrl,
            ogType: 'article',
            image: $imageUrl,
            baseUrl: $baseUrl,
            jsonLd: [
                $articleSchema,
                self::breadcrumbSchema($baseUrl, 'Kegiatan', '/kegiatan', $kegiatan->judul, $articleUrl),
            ],
        );
    }

    /**
     * @return array{
     *     title: string,
     *     description: string,
     *     canonical: string,
     *     robots: string,
     *     og_type: string,
     *     image: string,
     *     site_name: string,
     *     locale: string,
     *     html_lang: string,
     *     json_ld: array<int, array<string, mixed>>
     * }
     */
    private static function forBeritaUmum(Request $request, string $baseUrl, string $canonical): array
    {
        $slug = $request->route('slug');
        $berita = is_string($slug)
            ? BeritaUmum::query()->with('pembuat:id,name')->where('slug', $slug)->where('is_published', true)->first()
            : null;

        if (! $berita) {
            return self::defaults($baseUrl, $canonical);
        }

        $description = self::articleDescription(
            $berita->ringkasan,
            $berita->isi,
            "Berita terbaru {$berita->judul} dari ".self::SITE_NAME.'.'
        );
        $imageUrl = self::absoluteImageUrl($berita->gambar, $baseUrl);
        $articleUrl = $baseUrl.'/berita-umum/'.$berita->slug;

        $publishedAt = $berita->tanggal_publikasi ?? $berita->created_at ?? now();
        $modifiedAt = $berita->updated_at ?? $publishedAt;

        $newsSchema = [
            '@context' => 'https://schema.org',
            '@type' => 'NewsArticle',
            'inLanguage' => 'id-ID',
            'headline' => $berita->judul,
            'description' => $description,
            'image' => [$imageUrl],
            'datePublished' => $publishedAt->toIso8601String(),
            'dateModified' => $modifiedAt->toIso8601String(),
            'mainEntityOfPage' => [
                '@type' => 'WebPage',
                '@id' => $articleUrl,
            ],
            'author' => [
                '@type' => $berita->pembuat ? 'Person' : 'Organization',
                'name' => $berita->pembuat->name ?? self::SITE_NAME,
            ],
            'publisher' => self::publisherSchema($baseUrl),
        ];

        return self::build(
            title: $berita->judul.' | Berita '.self::SHORT_NAME,
            description: $description,
            canonical: $articleUrl,
            ogType: 'article',
            image: $imageUrl,
            baseUrl: $baseUrl,
            jsonLd: [
                $newsSchema,
                self::breadcrumbSchema($baseUrl, 'Berita Umum', '/berita-umum', $berita->judul, $articleUrl),
            ],
        );
    }

    /**
     * @param  array<int, array<string, mixed>>  $jsonLd
     * @return array{
     *     title: string,
     *     description: string,
     *     canonical: string,
     *     robots: string,
     *     og_type: string,
     *     image: string,
     *     site_name: string,
     *     locale: string,
     *     html_lang: string,
     *     json_ld: array<int, array<string, mixed>>
     * }
     */
    private static function build(
        string $title,
        string $description,
        string $canonical,
        string $baseUrl,
        string $robots = 'index, follow',
        string $ogType = 'website',
        ?string $image = null,
        array $jsonLd = [],
    ): array {
        return [
            'title' => $title,
            'description' => $description,
            'canonical' => $canonical,
            'robots' => $robots,
            'og_type' => $ogType,
            'image' => self::absoluteImageUrl($image, $baseUrl),
            'site_name' => self::SHORT_NAME,
            'locale' => 'id_ID',
            'html_lang' => 'id',
            'json_ld' => $jsonLd,
        ];
    }

    public static function isNoIndexRoute(Request $request): bool
    {
        return $request->routeIs(
            'dashboard', 'login', 'login.*', 'admin.*', 'password.*', 'verification.*',
            'profile.*', 'user-password.*', 'two-factor.*', 'appearance.*', 'donasi.*',
        ) || $request->is('admin/*', 'dashboard', 'login', 'settings', 'settings/*', 'donasi/invoice/*', 'donasi/status/*');
    }

    private static function canonicalUrl(Request $request, string $baseUrl): string
    {
        $path = '/'.ltrim($request->path(), '/');

        return $path === '/' ? $baseUrl.'/' : $baseUrl.$path;
    }

    private static function articleDescription(?string $summary, string $body, string $fallback): string
    {
        $description = self::cleanDescription($summary, '');
        if (mb_strlen($description) < 40) {
            $description = self::cleanDescription($body, '');
        }

        return mb_strlen($description) >= 40 ? $description : self::cleanDescription($fallback, self::DEFAULT_DESCRIPTION);
    }

    private static function cleanDescription(?string $text, string $fallback): string
    {
        $spaced = preg_replace('~</?(?:p|div|br|li|h[1-6])\b[^>]*>~i', ' ', (string) $text);
        $plain = html_entity_decode(strip_tags((string) $spaced), ENT_QUOTES | ENT_HTML5, 'UTF-8');
        $cleaned = trim((string) preg_replace('/\s+/u', ' ', $plain));
        $description = $cleaned !== '' ? $cleaned : $fallback;
        if (mb_strwidth($description) <= 160) {
            return $description;
        }

        $short = Str::limit($description, 159, '', preserveWords: true);

        return preg_replace('/[\s.,;:!?…]+$/u', '', $short).'…';
    }

    private static function absoluteImageUrl(?string $path, string $baseUrl): string
    {
        if (! $path || trim($path) === '') {
            return $baseUrl.self::DEFAULT_IMAGE;
        }

        if (str_starts_with($path, 'http://') || str_starts_with($path, 'https://')) {
            return $path;
        }

        if (str_starts_with($path, '/')) {
            return $baseUrl.$path;
        }

        return $baseUrl.'/storage/'.ltrim($path, '/');
    }

    /**
     * @return array<string, mixed>
     */
    private static function breadcrumbSchema(string $baseUrl, string $section, string $path, string $title, string $canonical): array
    {
        return [
            '@context' => 'https://schema.org',
            '@type' => 'BreadcrumbList',
            'itemListElement' => [
                ['@type' => 'ListItem', 'position' => 1, 'name' => 'Beranda', 'item' => $baseUrl.'/'],
                ['@type' => 'ListItem', 'position' => 2, 'name' => $section, 'item' => $baseUrl.$path],
                ['@type' => 'ListItem', 'position' => 3, 'name' => $title, 'item' => $canonical],
            ],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private static function organizationSchema(string $baseUrl): array
    {
        return [
            '@context' => 'https://schema.org',
            '@type' => 'NGO',
            '@id' => $baseUrl.'/#geliyat',
            'name' => self::SITE_NAME,
            'alternateName' => self::SHORT_NAME,
            'url' => $baseUrl.'/',
            'logo' => $baseUrl.self::LOGO_PATH,
            'image' => $baseUrl.self::DEFAULT_IMAGE,
            'description' => self::DEFAULT_DESCRIPTION,
            'address' => [
                '@type' => 'PostalAddress',
                'streetAddress' => 'Jl. Kampung Baru No. 42, RT 02/RW 05, Kel. Cigending, Kec. Ujungberung',
                'addressLocality' => 'Kota Bandung',
                'addressRegion' => 'Jawa Barat',
                'postalCode' => '40611',
                'addressCountry' => 'ID',
            ],
            'areaServed' => [
                '@type' => 'AdministrativeArea',
                'name' => 'Kecamatan Ujungberung',
                'containedInPlace' => ['@type' => 'City', 'name' => 'Kota Bandung'],
            ],
            'contactPoint' => [
                '@type' => 'ContactPoint',
                'contactType' => 'Humas',
                'email' => 'admin@geliyat.or.id',
                'telephone' => ['+6282126854485', '+6285797243161'],
            ],
            'sameAs' => [
                'https://www.instagram.com/geliyatmahdiesa/',
                'https://www.facebook.com/people/Geliyat-Nahate/pfbid02GV49pPsGUggxEfM5AsZkGsr7faV4g9jV6U7zNxxGT5t4MEwbL9jwxZHxEpaoofB7l/',
            ],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private static function websiteSchema(string $baseUrl): array
    {
        return [
            '@context' => 'https://schema.org',
            '@type' => 'WebSite',
            'name' => self::SHORT_NAME,
            'alternateName' => self::SITE_NAME,
            'url' => $baseUrl.'/',
            'inLanguage' => 'id-ID',
            'publisher' => ['@id' => $baseUrl.'/#geliyat'],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private static function publisherSchema(string $baseUrl): array
    {
        return [
            '@type' => 'NGO',
            '@id' => $baseUrl.'/#geliyat',
            'name' => self::SITE_NAME,
            'logo' => [
                '@type' => 'ImageObject',
                'url' => $baseUrl.self::LOGO_PATH,
            ],
        ];
    }
}
