<?php

namespace App\Http\Controllers;

use App\Models\BeritaUmum;
use App\Models\Bidang;
use App\Models\Kegiatan;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Cache;

class SitemapController extends Controller
{
    public function __invoke(): Response
    {
        $xml = Cache::remember('sitemap.xml', 3600, function (): string {
            $baseUrl = rtrim((string) config('app.url', 'https://geliyat.or.id'), '/');

            /** @var array<int, array{loc: string, lastmod?: string, changefreq: string, priority: string}> $urls */
            $urls = [
                ['loc' => $baseUrl.'/', 'changefreq' => 'daily', 'priority' => '1.0'],
                ['loc' => $baseUrl.'/profil', 'changefreq' => 'monthly', 'priority' => '0.8'],
                ['loc' => $baseUrl.'/profil-pimpinan', 'changefreq' => 'monthly', 'priority' => '0.7'],
                ['loc' => $baseUrl.'/bidang', 'changefreq' => 'weekly', 'priority' => '0.9'],
                ['loc' => $baseUrl.'/kegiatan', 'changefreq' => 'daily', 'priority' => '0.9'],
                ['loc' => $baseUrl.'/berita-umum', 'changefreq' => 'daily', 'priority' => '0.9'],
                ['loc' => $baseUrl.'/laporan-tahunan', 'changefreq' => 'monthly', 'priority' => '0.7'],
                ['loc' => $baseUrl.'/donasi', 'changefreq' => 'weekly', 'priority' => '0.9'],
            ];

            Bidang::query()
                ->select(['kode', 'updated_at'])
                ->orderBy('id')
                ->get()
                ->each(function (Bidang $bidang) use (&$urls, $baseUrl): void {
                    $entry = [
                        'loc' => $baseUrl.'/bidang/'.$bidang->kode,
                        'changefreq' => 'weekly',
                        'priority' => '0.8',
                    ];
                    if ($bidang->updated_at) {
                        $entry['lastmod'] = $bidang->updated_at->toAtomString();
                    }
                    $urls[] = $entry;
                });

            Kegiatan::query()
                ->select(['id', 'tanggal_kegiatan', 'updated_at'])
                ->orderByDesc('tanggal_kegiatan')
                ->get()
                ->each(function (Kegiatan $kegiatan) use (&$urls, $baseUrl): void {
                    $lastmod = $kegiatan->updated_at ?? $kegiatan->tanggal_kegiatan;
                    $urls[] = [
                        'loc' => $baseUrl.'/kegiatan/'.$kegiatan->id,
                        'lastmod' => $lastmod->toAtomString(),
                        'changefreq' => 'monthly',
                        'priority' => '0.7',
                    ];
                });

            BeritaUmum::query()
                ->select(['slug', 'tanggal_publikasi', 'updated_at', 'created_at'])
                ->where('is_published', true)
                ->orderByDesc('tanggal_publikasi')
                ->get()
                ->each(function (BeritaUmum $berita) use (&$urls, $baseUrl): void {
                    $lastmod = $berita->updated_at ?? $berita->tanggal_publikasi ?? $berita->created_at;
                    $entry = [
                        'loc' => $baseUrl.'/berita-umum/'.$berita->slug,
                        'changefreq' => 'monthly',
                        'priority' => '0.7',
                    ];
                    if ($lastmod) {
                        $entry['lastmod'] = $lastmod->toAtomString();
                    }
                    $urls[] = $entry;
                });

            $lines = [
                '<?xml version="1.0" encoding="UTF-8"?>',
                '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
            ];

            foreach ($urls as $item) {
                $lines[] = '  <url>';
                $lines[] = '    <loc>'.htmlspecialchars($item['loc'], ENT_XML1, 'UTF-8').'</loc>';
                if (isset($item['lastmod'])) {
                    $lines[] = '    <lastmod>'.$item['lastmod'].'</lastmod>';
                }
                $lines[] = '    <changefreq>'.$item['changefreq'].'</changefreq>';
                $lines[] = '    <priority>'.$item['priority'].'</priority>';
                $lines[] = '  </url>';
            }

            $lines[] = '</urlset>';

            return implode("\n", $lines)."\n";
        });

        return response($xml, 200, [
            'Content-Type' => 'application/xml; charset=UTF-8',
        ]);
    }
}
