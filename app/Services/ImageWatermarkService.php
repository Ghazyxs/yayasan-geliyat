<?php

namespace App\Services;

use GdImage;
use Illuminate\Filesystem\LockableFile;
use Illuminate\Support\Facades\File;

class ImageWatermarkService
{
    public const MAX_INPUT_DIMENSION = 4096;

    private const MAX_WIDTH = 1400;

    private const JPEG_QUALITY = 86;

    private const WEBP_QUALITY = 86;

    private const WATERMARK_TEXT = 'Yayasan Geliyat • geliyat.or.id';

    private const MANIFEST_PATH = 'app/private/watermarked-images.json';

    /**
     * Terapkan watermark permanen, resize resolusi web, dan hapus metadata EXIF
     * langsung pada file gambar (JPEG/PNG/WebP).
     */
    public function applyToFile(string $absolutePath): bool
    {
        if (! extension_loaded('gd') || ! is_file($absolutePath)) {
            return false;
        }

        $imageInfo = @getimagesize($absolutePath);
        if (! is_array($imageInfo) || empty($imageInfo[0]) || empty($imageInfo[1])) {
            return false;
        }

        // Batasi alokasi memori sebelum GD mendekode seluruh gambar.
        if (max($imageInfo[0], $imageInfo[1]) > self::MAX_INPUT_DIMENSION) {
            return false;
        }

        $mime = strtolower($imageInfo['mime']);
        $source = $this->createImageFromPath($absolutePath, $mime);

        if (! $source instanceof GdImage) {
            return false;
        }

        // Perbaiki orientasi kamera smartphone sebelum EXIF dihapus otomatis oleh GD
        if ($mime === 'image/jpeg') {
            $source = $this->fixJpegOrientation($source, $absolutePath);
        }

        $canvas = $this->resizeIfNeeded($source, $mime);
        if ($canvas === null) {
            imagedestroy($source);

            return false;
        }

        if ($canvas !== $source) {
            imagedestroy($source);
        }

        imagealphablending($canvas, true);
        imagesavealpha($canvas, true);

        $width = imagesx($canvas);
        $height = imagesy($canvas);

        $fontPath = $this->resolveFontPath();

        $saved = $this->drawDiagonalPattern($canvas, $width, $height, $fontPath)
            && $this->drawCornerBadge($canvas, $width, $height, $fontPath)
            && $this->saveImageToPath($canvas, $absolutePath, $mime);
        imagedestroy($canvas);

        return $saved;
    }

    /**
     * Cek apakah path relatif (disk public) sudah tercatat pernah di-watermark.
     */
    public function isWatermarked(string $relativePath): bool
    {
        $normalized = $this->normalizeRelativePath($relativePath);
        $path = storage_path(self::MANIFEST_PATH);
        $manifest = is_file($path) ? json_decode(File::get($path, true), true) : [];

        return isset($manifest[$normalized]);
    }

    /**
     * Catat path relatif (disk public) sebagai sudah di-watermark agar tidak dobel.
     */
    public function markAsWatermarked(string $relativePath): void
    {
        $file = new LockableFile(storage_path(self::MANIFEST_PATH), 'c+b');
        try {
            $file->getExclusiveLock(true);
            $manifest = json_decode($file->read() ?: '{}', true, flags: JSON_THROW_ON_ERROR);
            $manifest[$this->normalizeRelativePath($relativePath)] = now()->toIso8601String();
            $json = json_encode($manifest, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
            $file->truncate()->write($json);
        } finally {
            $file->close();
        }
    }

    private function createImageFromPath(string $path, string $mime): ?GdImage
    {
        $img = match ($mime) {
            'image/jpeg', 'image/jpg' => @imagecreatefromjpeg($path),
            'image/png' => @imagecreatefrompng($path),
            'image/webp' => function_exists('imagecreatefromwebp') ? @imagecreatefromwebp($path) : false,
            default => false,
        };

        return $img instanceof GdImage ? $img : null;
    }

    private function fixJpegOrientation(GdImage $image, string $path): GdImage
    {
        if (! function_exists('exif_read_data')) {
            return $image;
        }

        $exif = @exif_read_data($path);
        $orientation = is_array($exif) ? (int) ($exif['Orientation'] ?? 1) : 1;

        $angle = match ($orientation) {
            3 => 180,
            6 => -90,
            8 => 90,
            default => 0,
        };

        if ($angle === 0) {
            return $image;
        }

        $rotated = imagerotate($image, $angle, 0);
        if ($rotated instanceof GdImage) {
            imagedestroy($image);

            return $rotated;
        }

        return $image;
    }

    private function resizeIfNeeded(GdImage $image, string $mime): ?GdImage
    {
        $width = imagesx($image);
        $height = imagesy($image);

        if ($width <= self::MAX_WIDTH && imageistruecolor($image)) {
            return $image;
        }

        $targetWidth = min($width, self::MAX_WIDTH);
        $targetHeight = $targetWidth === $width ? $height : max(1, (int) round($height * ($targetWidth / $width)));
        $canvas = imagecreatetruecolor($targetWidth, $targetHeight);
        if ($canvas === false) {
            return null;
        }

        if ($mime === 'image/png' || $mime === 'image/webp') {
            imagealphablending($canvas, false);
            imagesavealpha($canvas, true);
            $transparent = imagecolorallocatealpha($canvas, 0, 0, 0, 127);
            if ($transparent === false) {
                imagedestroy($canvas);

                return null;
            }

            imagefill($canvas, 0, 0, $transparent);
        }

        if ($targetWidth === $width) {
            imagecopy($canvas, $image, 0, 0, 0, 0, $width, $height);
        } else {
            imagecopyresampled($canvas, $image, 0, 0, 0, 0, $targetWidth, $targetHeight, $width, $height);
        }

        return $canvas;
    }

    private function drawDiagonalPattern(GdImage $canvas, int $width, int $height, ?string $fontPath): bool
    {
        $minDim = min($width, $height);
        $label = '© '.self::WATERMARK_TEXT;

        // Alpha 104/127 (~18% opacity): jelas terbaca bila disalahgunakan, tetap nyaman dilihat
        $textColor = imagecolorallocatealpha($canvas, 255, 255, 255, 102);
        $shadowColor = imagecolorallocatealpha($canvas, 13, 42, 46, 110);
        if ($textColor === false || $shadowColor === false) {
            return false;
        }

        if ($fontPath !== null && function_exists('imagettftext')) {
            $fontSize = max(11, (int) round($minDim * 0.026));
            $angle = 26;

            $stepX = max(240, (int) round($width * 0.44));
            $stepY = max(160, (int) round($height * 0.36));

            $rowIndex = 0;
            for ($y = (int) round($stepY * 0.65); $y < $height + $stepY; $y += $stepY) {
                $offsetX = ($rowIndex % 2 === 0) ? (int) round($stepX * 0.12) : (int) round($stepX * 0.55);
                for ($x = -$stepX + $offsetX; $x < $width + $stepX; $x += $stepX) {
                    @imagettftext($canvas, $fontSize, $angle, $x + 1, $y + 1, $shadowColor, $fontPath, $label);
                    @imagettftext($canvas, $fontSize, $angle, $x, $y, $textColor, $fontPath, $label);
                }
                $rowIndex++;
            }

            return true;
        }

        // Fallback bila font TTF tidak tersedia
        $stepX = max(220, (int) round($width * 0.42));
        $stepY = max(140, (int) round($height * 0.35));
        for ($y = 40; $y < $height; $y += $stepY) {
            for ($x = 30; $x < $width; $x += $stepX) {
                imagestring($canvas, 4, $x + 1, $y + 1, $label, $shadowColor);
                imagestring($canvas, 4, $x, $y, $label, $textColor);
            }
        }

        return true;
    }

    private function drawCornerBadge(GdImage $canvas, int $width, int $height, ?string $fontPath): bool
    {
        $minDim = min($width, $height);
        $margin = max(12, (int) round($minDim * 0.025));
        $padX = max(10, (int) round($minDim * 0.02));
        $padY = max(6, (int) round($minDim * 0.012));

        $badgeText = self::WATERMARK_TEXT;
        $fontSize = max(9, (int) round($minDim * 0.019));

        $textW = 0;
        $textH = 0;
        if ($fontPath !== null && function_exists('imagettfbbox')) {
            $bbox = @imagettfbbox($fontSize, 0, $fontPath, $badgeText);
            if (is_array($bbox)) {
                $textW = abs((int) ($bbox[2] - $bbox[0]));
                $textH = abs((int) ($bbox[7] - $bbox[1]));
            }
        }
        if ($textW === 0) {
            $textW = strlen($badgeText) * imagefontwidth(3);
            $textH = imagefontheight(3);
        }

        $logoPath = public_path('images/logo.png');
        $logoImg = is_file($logoPath) ? @imagecreatefrompng($logoPath) : false;
        $logoSize = $logoImg instanceof GdImage ? max(18, (int) round($textH * 1.45)) : 0;
        $gap = $logoSize > 0 ? max(6, (int) round($padX * 0.55)) : 0;

        $contentH = max($textH, $logoSize);
        $boxW = $padX * 2 + $logoSize + $gap + $textW;
        $boxH = $padY * 2 + $contentH;

        $boxX = max($margin, $width - $boxW - $margin);
        $boxY = max($margin, $height - $boxH - $margin);

        // Latar gelap semi-transparan di pojok kanan bawah
        $bgColor = imagecolorallocatealpha($canvas, 13, 42, 46, 52);
        $borderColor = imagecolorallocatealpha($canvas, 20, 186, 206, 60);
        $textColor = imagecolorallocatealpha($canvas, 255, 255, 255, 18);
        if ($bgColor === false || $borderColor === false || $textColor === false) {
            if ($logoImg instanceof GdImage) {
                imagedestroy($logoImg);
            }

            return false;
        }

        imagefilledrectangle($canvas, $boxX, $boxY, $boxX + $boxW, $boxY + $boxH, $bgColor);
        imagerectangle($canvas, $boxX, $boxY, $boxX + $boxW, $boxY + $boxH, $borderColor);

        $cursorX = $boxX + $padX;
        if ($logoImg instanceof GdImage) {
            $logoY = $boxY + (int) round(($boxH - $logoSize) / 2);
            imagecopyresampled(
                $canvas,
                $logoImg,
                $cursorX,
                $logoY,
                0,
                0,
                $logoSize,
                $logoSize,
                imagesx($logoImg),
                imagesy($logoImg)
            );
            imagedestroy($logoImg);
            $cursorX += $logoSize + $gap;
        }

        if ($fontPath !== null && function_exists('imagettftext')) {
            $textBaselineY = $boxY + (int) round(($boxH + $textH) / 2) - 1;
            @imagettftext($canvas, $fontSize, 0, $cursorX, $textBaselineY, $textColor, $fontPath, $badgeText);
        } else {
            $textY = $boxY + (int) round(($boxH - $textH) / 2);
            imagestring($canvas, 3, $cursorX, $textY, $badgeText, $textColor);
        }

        return true;
    }

    private function saveImageToPath(GdImage $canvas, string $path, string $mime): bool
    {
        // GD bisa mengembalikan true tanpa menghasilkan file. Periksa hasil terpisah dari foto asli.
        $temp = tmpfile();
        if ($temp === false) {
            return false;
        }

        $output = stream_get_meta_data($temp)['uri'] ?? null;
        if ($output === null) {
            return false;
        }

        $saved = match ($mime) {
            'image/jpeg' => imagejpeg($canvas, $output, self::JPEG_QUALITY),
            'image/png' => imagepng($canvas, $output, 6),
            'image/webp' => function_exists('imagewebp') && imagewebp($canvas, $output, self::WEBP_QUALITY),
            default => false,
        };

        $result = $saved ? @getimagesize($output) : false;

        return $result !== false && $result['mime'] === $mime && copy($output, $path);
    }

    private function resolveFontPath(): ?string
    {
        $candidates = [
            base_path('vendor/dompdf/dompdf/lib/fonts/DejaVuSans-Bold.ttf'),
            base_path('vendor/dompdf/dompdf/lib/fonts/DejaVuSans.ttf'),
            '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',
            'C:\\Windows\\Fonts\\arialbd.ttf',
        ];

        foreach ($candidates as $candidate) {
            if (is_file($candidate)) {
                return $candidate;
            }
        }

        return null;
    }

    private function normalizeRelativePath(string $relativePath): string
    {
        return ltrim(str_replace('\\', '/', $relativePath), '/');
    }
}
