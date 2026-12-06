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

    public const DEFAULT_DESCRIPTION = 'Yayasan Geliyat Mahdiesa Nahate adalah lembaga sosial dan kemanusiaan yang mendampingi anak yatim melalui program pendidikan, keagamaan, kemanusiaan, pemberdayaan ekonomi, dan pengelolaan donasi transparan.';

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

        if (self::isNoIndexRoute($routeName, $request)) {
            return self::build(
                title: self::SITE_NAME,
                description: self::DEFAULT_DESCRIPTION,
                canonical: $canonical,
                robots: 'noindex, nofollow',
                baseUrl: $baseUrl,
            );
        }

        return match ($routeName) {
            'home' => self::build(
                title: self::SITE_NAME.' — Peduli, Membina, Memberdayakan Anak Yatim',
                description: self::DEFAULT_DESCRIPTION,
                canonical: $baseUrl.'/',
                baseUrl: $baseUrl,
                jsonLd: [
                    self::organizationSchema($baseUrl),
                    self::websiteSchema($baseUrl),
                ],
            ),
            'profil' => self::build(
                title: 'Profil Yayasan - '.self::SITE_NAME,
                description: 'Mengenal visi, misi, sejarah, dan legalitas Yayasan Geliyat Mahdiesa Nahate dalam mendampingi dan memberdayakan anak yatim secara amanah dan transparan.',
                canonical: $baseUrl.'/profil',
                baseUrl: $baseUrl,
                jsonLd: [self::organizationSchema($baseUrl)],
            ),
            'profil-pimpinan' => self::build(
                title: 'Profil Pimpinan & Pengurus - '.self::SITE_NAME,
                description: 'Susunan pimpinan, pembina, pengawas, dan pengurus Yayasan Geliyat Mahdiesa Nahate yang mengelola program santunan dan pembinaan anak yatim.',
                canonical: $baseUrl.'/profil-pimpinan',
                baseUrl: $baseUrl,
            ),
            'bidang' => self::build(
                title: 'Bidang Program - '.self::SITE_NAME,
                description: 'Empat bidang utama Yayasan Geliyat Mahdiesa Nahate: Pendidikan, Kemanusiaan & Yatim, Keagamaan, serta Pemberdayaan Ekonomi untuk kesejahteraan anak yatim.',
                canonical: $baseUrl.'/bidang',
                baseUrl: $baseUrl,
            ),
            'bidang.show' => self::forBidang($request, $baseUrl, $canonical),
            'kegiatan' => self::build(
                title: 'Kegiatan & Dokumentasi - '.self::SITE_NAME,
                description: 'Dokumentasi kegiatan santunan, pembinaan pendidikan, keagamaan, dan aksi kemanusiaan Yayasan Geliyat Mahdiesa Nahate bersama anak yatim dan donatur.',
                canonical: $baseUrl.'/kegiatan',
                baseUrl: $baseUrl,
            ),
            'kegiatan.show' => self::forKegiatan($request, $baseUrl, $canonical),
            'berita-umum' => self::build(
                title: 'Berita Umum & Informasi - '.self::SITE_NAME,
                description: 'Kabar terbaru, artikel, dan informasi resmi seputar program sosial, kemanusiaan, dan aktivitas Yayasan Geliyat Mahdiesa Nahate.',
                canonical: $baseUrl.'/berita-umum',
                baseUrl: $baseUrl,
            ),
            'berita-umum.show' => self::forBeritaUmum($request, $baseUrl, $canonical),
            'laporan-tahunan' => self::build(
                title: 'Laporan Tahunan & Transparansi - '.self::SITE_NAME,
                description: 'Laporan tahunan kegiatan dan transparansi pengelolaan dana donasi Yayasan Geliyat Mahdiesa Nahate yang dapat diakses publik.',
                canonical: $baseUrl.'/laporan-tahunan',
                baseUrl: $baseUrl,
            ),
            'donasi' => self::build(
                title: 'Donasi Online - '.self::SITE_NAME,
                description: 'Salurkan donasi terbaik Anda untuk santunan, pendidikan, dan pemberdayaan anak yatim melalui Yayasan Geliyat Mahdiesa Nahate secara mudah dan transparan.',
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
        } elseif (is_string($identitas) || is_int($identitas)) {
            $raw = (string) $identitas;
            $bidang = ctype_digit($raw)
                ? Bidang::query()->find((int) $raw)
                : Bidang::query()->where('kode', strtolower(trim($raw)))->first();
        }

        if (! $bidang) {
            return self::defaults($baseUrl, $canonical);
        }

        $bidangCanonical = $baseUrl.'/bidang/'.$bidang->kode;

        return self::build(
            title: $bidang->nama.' - '.self::SITE_NAME,
            description: self::cleanDescription(
                $bidang->deskripsi ?? $bidang->deskripsi_lengkap,
                "Program {$bidang->nama} di ".self::SITE_NAME.'.'
            ),
            canonical: $bidangCanonical,
            image: $bidang->gambar,
            baseUrl: $baseUrl,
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

        $description = self::cleanDescription(
            $kegiatan->ringkasan ?: $kegiatan->deskripsi,
            "Dokumentasi kegiatan {$kegiatan->judul} oleh ".self::SITE_NAME.'.'
        );
        $imageUrl = self::absoluteImageUrl($kegiatan->gambar, $baseUrl);
        $articleUrl = $baseUrl.'/kegiatan/'.$kegiatan->id;

        $articleSchema = [
            '@context' => 'https://schema.org',
            '@type' => 'Article',
            'headline' => $kegiatan->judul,
            'description' => $description,
            'image' => [$imageUrl],
            'datePublished' => $kegiatan->tanggal_kegiatan->toIso8601String(),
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
            title: $kegiatan->judul.' - Kegiatan '.self::SITE_NAME,
            description: $description,
            canonical: $articleUrl,
            ogType: 'article',
            image: $imageUrl,
            baseUrl: $baseUrl,
            jsonLd: [$articleSchema],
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

        $description = self::cleanDescription(
            $berita->ringkasan ?: $berita->isi,
            "Berita terbaru {$berita->judul} dari ".self::SITE_NAME.'.'
        );
        $imageUrl = self::absoluteImageUrl($berita->gambar, $baseUrl);
        $articleUrl = $baseUrl.'/berita-umum/'.$berita->slug;

        $publishedAt = $berita->tanggal_publikasi ?? $berita->created_at ?? now();
        $modifiedAt = $berita->updated_at ?? $publishedAt;

        $newsSchema = [
            '@context' => 'https://schema.org',
            '@type' => 'NewsArticle',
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
                'name' => $berita->pembuat?->name ?? self::SITE_NAME,
            ],
            'publisher' => self::publisherSchema($baseUrl),
        ];

        return self::build(
            title: $berita->judul.' - Berita '.self::SITE_NAME,
            description: $description,
            canonical: $articleUrl,
            ogType: 'article',
            image: $imageUrl,
            baseUrl: $baseUrl,
            jsonLd: [$newsSchema],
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
            'description' => self::cleanDescription($description, self::DEFAULT_DESCRIPTION),
            'canonical' => $canonical,
            'robots' => $robots,
            'og_type' => $ogType,
            'image' => self::absoluteImageUrl($image, $baseUrl),
            'site_name' => self::SITE_NAME,
            'locale' => 'id_ID',
            'html_lang' => 'id',
            'json_ld' => $jsonLd,
        ];
    }

    private static function isNoIndexRoute(string $routeName, Request $request): bool
    {
        if (
            $routeName === 'dashboard'
            || $routeName === 'login'
            || $routeName === 'donasi.invoice'
            || $routeName === 'donasi.status'
            || str_starts_with($routeName, 'admin.')
            || str_starts_with($routeName, 'password.')
            || str_starts_with($routeName, 'verification.')
            || str_starts_with($routeName, 'profile.')
            || str_starts_with($routeName, 'user-password.')
            || str_starts_with($routeName, 'two-factor.')
            || str_starts_with($routeName, 'appearance.')
        ) {
            return true;
        }

        return $request->is('admin/*', 'dashboard', 'login', 'settings/*', 'donasi/invoice/*', 'donasi/status/*');
    }

    private static function canonicalUrl(Request $request, string $baseUrl): string
    {
        $path = '/'.ltrim($request->path(), '/');

        return $path === '/' ? $baseUrl.'/' : $baseUrl.$path;
    }

    private static function cleanDescription(?string $text, string $fallback): string
    {
        $cleaned = trim((string) preg_replace('/\s+/', ' ', strip_tags((string) $text)));

        if ($cleaned === '') {
            return Str::limit($fallback, 160);
        }

        return Str::limit($cleaned, 160);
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
    private static function organizationSchema(string $baseUrl): array
    {
        return [
            '@context' => 'https://schema.org',
            '@type' => 'NGO',
            'name' => self::SITE_NAME,
            'alternateName' => 'Yayasan Geliyat',
            'url' => $baseUrl.'/',
            'logo' => $baseUrl.self::LOGO_PATH,
            'image' => $baseUrl.self::DEFAULT_IMAGE,
            'description' => self::DEFAULT_DESCRIPTION,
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
            'name' => self::SITE_NAME,
            'url' => $baseUrl.'/',
            'inLanguage' => 'id-ID',
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private static function publisherSchema(string $baseUrl): array
    {
        return [
            '@type' => 'Organization',
            'name' => self::SITE_NAME,
            'logo' => [
                '@type' => 'ImageObject',
                'url' => $baseUrl.self::LOGO_PATH,
            ],
        ];
    }
}
