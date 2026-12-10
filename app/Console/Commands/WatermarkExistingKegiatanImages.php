<?php

namespace App\Console\Commands;

use App\Services\ImageWatermarkService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Storage;

class WatermarkExistingKegiatanImages extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'kegiatan:watermark-existing {--force : Paksa beri watermark ulang meski sudah tercatat}';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Terapkan watermark permanen Yayasan Geliyat & hapus EXIF pada seluruh foto kegiatan dan berita umum yang sudah terunggah.';

    /**
     * Direktori target pada disk public.
     *
     * @var array<int, string>
     */
    private const TARGET_DIRECTORIES = [
        'kegiatan/utama',
        'kegiatan/dokumentasi',
        'berita-umum',
    ];

    public function handle(ImageWatermarkService $watermarkService): int
    {
        $disk = Storage::disk('public');
        $force = (bool) $this->option('force');

        $processed = 0;
        $skipped = 0;
        $failed = 0;

        foreach (self::TARGET_DIRECTORIES as $dir) {
            if (! $disk->exists($dir)) {
                continue;
            }

            foreach ($disk->allFiles($dir) as $relativePath) {
                $ext = strtolower(pathinfo($relativePath, PATHINFO_EXTENSION));
                if (! in_array($ext, ['jpg', 'jpeg', 'png', 'webp'], true)) {
                    continue;
                }

                if (! $force && $watermarkService->isWatermarked($relativePath)) {
                    $skipped++;
                    $this->line("Lewati (sudah ter-watermark): {$relativePath}");

                    continue;
                }

                $absolutePath = $disk->path($relativePath);
                if ($watermarkService->applyToFile($absolutePath)) {
                    $watermarkService->markAsWatermarked($relativePath);
                    $processed++;
                    $this->info("Berhasil watermark: {$relativePath}");
                } else {
                    $failed++;
                    $this->error("Gagal watermark: {$relativePath}");
                }
            }
        }

        $this->newLine();
        $this->info("Selesai! Diproses: {$processed}, Dilewati: {$skipped}, Gagal: {$failed}.");

        return $failed > 0 ? self::FAILURE : self::SUCCESS;
    }
}
