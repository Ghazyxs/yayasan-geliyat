<?php

namespace App\Support;

use Closure;
use DateTimeImmutable;
use DateTimeZone;
use RuntimeException;

final readonly class BackupMonitor
{
    private const ARCHIVES = ['mysql.sql.gz.gpg' => 'database', 'storage.tar.gz.gpg' => 'storage'];

    public function __construct(private string $root, private string $stateFile) {}

    /**
     * @param  Closure(string, string): void  $send
     */
    public function check(DateTimeImmutable $now, Closure $send): string
    {
        $now = $now->setTimezone(new DateTimeZone('Asia/Jakarta'));
        if ($now->format('H:i') < '03:00') {
            return 'skipped';
        }

        clearstatcache();
        $state = is_file($this->stateFile)
            ? json_decode((string) file_get_contents($this->stateFile), true, flags: JSON_THROW_ON_ERROR)
            : ['alerted' => false, 'retryAt' => 0];
        if (! is_array($state) || ! is_bool($state['alerted'] ?? null) || ! is_int($state['retryAt'] ?? null)) {
            throw new RuntimeException('Status pemantauan tidak valid.');
        }

        $previousState = $state;
        $date = $now->format('Y-m-d');
        $time = $now->getTimestamp();
        $stamp = null;
        $problem = $this->inspect($date, $state['stamp'] ?? null, $stamp);
        $state['stamp'] = $problem === null ? $stamp : null;
        if ($problem === null) {
            $state['lastValid'] = $date;
            unset($state['failedSince']);
            $result = 'ok';
        } else {
            if (($state['failedSince'] ?? 0) < $now->setTime(0, 0)->getTimestamp()) {
                $state['failedSince'] = $time;
            }
            $result = $state['alerted'] ? 'down' : 'pending';
        }

        $shouldNotify = $problem === null
            ? $state['alerted']
            : ! $state['alerted'] && $time - $state['failedSince'] >= 1800;
        if (! $shouldNotify || $time < $state['retryAt']) {
            if ($state !== $previousState) {
                $this->save($state);
            }

            return $shouldNotify ? 'backoff' : $result;
        }

        // Reserve the retry window before SMTP, even if the process is interrupted.
        $state['retryAt'] = $time + 3600;
        $this->save($state);
        $when = $now->format('d-m-Y H:i').' WIB';
        if ($problem !== null) {
            $last = $state['lastValid'] ?? 'belum tercatat';
            $send('[Geliyat] PENTING — Backup harian bermasalah',
                "Pemeriksaan: $when\nKendala: $problem\nTerakhir lolos pemeriksaan: $last\n\nHubungi penanggung jawab teknis. Jangan hapus backup sebelumnya.");
        } else {
            $send('[Geliyat] Backup website kembali normal',
                "Pemeriksaan: $when\nArsip database dan storage hari ini sudah lolos pemeriksaan checksum.");
        }

        $state['alerted'] = $problem !== null;
        $state['retryAt'] = 0;
        $this->save($state);

        return $problem === null ? 'recovered' : 'down';
    }

    private function inspect(string $date, ?string $previous, ?string &$stamp): ?string
    {
        $dir = "$this->root/daily/$date";
        if (! is_dir($dir) || is_link($dir) || is_link("$this->root/daily")) {
            return 'Folder backup hari ini tidak tersedia.';
        }
        $manifest = "$dir/SHA256SUMS";
        $contents = is_file($manifest) && ! is_link($manifest) ? @file_get_contents($manifest, false, null, 0, 1024) : false;
        if ($contents === false || $contents === '') {
            return 'Daftar checksum tidak tersedia atau tidak lengkap.';
        }

        $metadata = $date.$contents;
        foreach (self::ARCHIVES as $name => $label) {
            $path = "$dir/$name";
            $stat = @stat($path);
            if (! $stat || is_link($path) || ! is_file($path) || ! is_readable($path) || $stat['size'] === 0) {
                return "Arsip $label hilang, kosong, atau tidak dapat dibaca.";
            }
            $metadata .= ":$stat[ino]:$stat[size]:$stat[mtime]:$stat[ctime]";
        }

        // Reuse a verified checksum only while the manifest and both files' metadata match.
        $stamp = hash('sha256', $metadata);
        if ($stamp !== $previous) {
            $expected = '';
            foreach (array_keys(self::ARCHIVES) as $name) {
                $hash = @hash_file('sha256', "$dir/$name");
                if ($hash === false) {
                    return 'Arsip tidak dapat diverifikasi.';
                }
                $expected .= "$hash  $name\n";
            }
            if ($contents !== $expected) {
                return 'Checksum arsip tidak cocok.';
            }
        }

        $log = "$this->root/daily.log";
        $lines = is_file($log) && ! is_link($log) ? @file_get_contents($log) : false;
        if (! $lines || ! preg_match("/^{$date}T\\d{2}:\\d{2}:\\d{2}\\+07:00 (OK $date tables=[1-9]\\d*|SKIP verified backup already exists $date)$/m", $lines)) {
            return 'Log keberhasilan backup hari ini tidak ditemukan.';
        }

        return null;
    }

    /** @param  array<string, mixed>  $state */
    private function save(array $state): void
    {
        $temp = $this->stateFile.'.tmp';
        $json = json_encode($state, JSON_THROW_ON_ERROR);
        if (file_put_contents($temp, $json) !== strlen($json) || ! rename($temp, $this->stateFile)) {
            throw new RuntimeException('Gagal menyimpan status pemantauan.');
        }
    }
}
