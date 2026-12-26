<?php

use App\Support\BackupMonitor;
use Illuminate\Filesystem\Filesystem;

beforeEach(function () {
    $this->root = sys_get_temp_dir().'/geliyat-test-'.bin2hex(random_bytes(8));
    mkdir($this->root, 0700);
    $this->state = $this->root.'/state.json';
    $this->messages = [];
    $this->check = function (string $time): string {
        $monitor = new BackupMonitor($this->root, $this->state);

        return $monitor->check(new DateTimeImmutable($time, new DateTimeZone('Asia/Jakarta')),
            function (string $subject, string $body): void {
                $this->messages[] = [$subject, $body];
            });
    };
});

afterEach(function () {
    (new Filesystem)->deleteDirectory($this->root);
});

function createBackupFixture(string $root, string $date): string
{
    $dir = "$root/daily/$date";
    mkdir($dir, 0700, true);
    $manifest = '';
    foreach (['mysql.sql.gz.gpg', 'storage.tar.gz.gpg'] as $file) {
        file_put_contents("$dir/$file", "simulasi $file");
        $manifest .= hash_file('sha256', "$dir/$file")."  $file\n";
    }
    file_put_contents("$dir/SHA256SUMS", $manifest);
    file_put_contents("$root/daily.log", "{$date}T02:00:05+07:00 OK $date tables=18\n", FILE_APPEND);

    return $dir;
}

test('backup uses WIB and a delayed valid archive prevents an alert', function () {
    expect(($this->check)('2026-12-26T19:59:00Z'))->toBe('skipped')
        ->and(($this->check)('2026-12-26T20:00:00Z'))->toBe('pending');
    createBackupFixture($this->root, '2026-12-27');
    expect(($this->check)('2026-12-27 03:30'))->toBe('ok')
        ->and($this->messages)->toBeEmpty();
});

test('a verified skip counts only with intact archives and leaves backup files untouched', function () {
    $dir = createBackupFixture($this->root, '2026-12-27');
    file_put_contents($this->root.'/daily.log', "2026-12-27T02:00:05+07:00 SKIP verified backup already exists 2026-12-27\n");
    $files = [...glob("$dir/*"), $this->root.'/daily.log'];
    $before = array_map('sha1_file', $files);
    expect(($this->check)('2026-12-27 03:00'))->toBe('ok')
        ->and(($this->check)('2026-12-27 03:30'))->toBe('ok')
        ->and(array_map('sha1_file', $files))->toBe($before)
        ->and($this->messages)->toBeEmpty();
    unlink("$dir/SHA256SUMS");
    expect(($this->check)('2026-12-27 04:00'))->toBe('pending');
});

test('one warning after thirty minutes and one recovery across days', function () {
    createBackupFixture($this->root, '2026-12-26');
    ($this->check)('2026-12-26 03:00');
    expect(($this->check)('2026-12-27 03:00'))->toBe('pending')
        ->and(($this->check)('2026-12-27 03:29'))->toBe('pending')
        ->and($this->messages)->toBeEmpty();
    expect(($this->check)('2026-12-27 03:30'))->toBe('down')
        ->and(($this->check)('2026-12-28 03:00'))->toBe('down')
        ->and($this->messages)->toHaveCount(1)
        ->and($this->messages[0][1])->toContain('2026-12-26', 'WIB');
    createBackupFixture($this->root, '2026-12-28');
    expect(($this->check)('2026-12-28 03:30'))->toBe('recovered')
        ->and(($this->check)('2026-12-28 04:00'))->toBe('ok')
        ->and($this->messages)->toHaveCount(2)
        ->and($this->messages[1][0])->toContain('kembali normal');
});

test('a pending check from yesterday does not confirm a different missing backup', function () {
    expect(($this->check)('2026-12-26 23:30'))->toBe('pending')
        ->and(($this->check)('2026-12-27 03:00'))->toBe('pending')
        ->and($this->messages)->toBeEmpty()
        ->and(($this->check)('2026-12-27 03:30'))->toBe('down');
});

test('rejects broken backup evidence even after a successful check', function (string $defect) {
    $dir = createBackupFixture($this->root, '2026-12-27');
    expect(($this->check)('2026-12-27 03:00'))->toBe('ok');
    match ($defect) {
        'missing' => unlink("$dir/mysql.sql.gz.gpg"),
        'empty' => file_put_contents("$dir/storage.tar.gz.gpg", ''),
        'corrupt' => file_put_contents("$dir/mysql.sql.gz.gpg", 'corrupt'),
        'manifest' => file_put_contents("$dir/SHA256SUMS", str_repeat('a', 168)),
        'stale log' => file_put_contents($this->root.'/daily.log', "2026-12-26T02:00:00+07:00 OK 2026-12-26 tables=18\n"),
        'failed log' => file_put_contents($this->root.'/daily.log', "2026-12-27T02:00:00+07:00 FAILED dump private\n"),
    };
    expect(($this->check)('2026-12-27 03:30'))->toBe('pending')
        ->and(($this->check)('2026-12-27 04:00'))->toBe('down')
        ->and($this->messages)->toHaveCount(1)
        ->and($this->messages[0][1])->not->toContain('private', $this->root);
})->with(['missing', 'empty', 'corrupt', 'manifest', 'stale log', 'failed log']);

test('failed SMTP backs off for one hour without claiming delivery', function () {
    ($this->check)('2026-12-27 03:00');
    $monitor = new BackupMonitor($this->root, $this->state);
    expect(fn () => $monitor->check(new DateTimeImmutable('2026-12-27T03:30:00+07:00'),
        fn () => throw new RuntimeException('SMTP')))->toThrow(RuntimeException::class, 'SMTP');
    expect(($this->check)('2026-12-27 04:00'))->toBe('backoff')
        ->and($this->messages)->toBeEmpty()
        ->and(($this->check)('2026-12-27 04:30'))->toBe('down')
        ->and($this->messages)->toHaveCount(1);
});

test('failed recovery delivery leaves the incident open until a successful retry', function () {
    ($this->check)('2026-12-27 03:00');
    ($this->check)('2026-12-27 03:30');
    createBackupFixture($this->root, '2026-12-27');
    $monitor = new BackupMonitor($this->root, $this->state);
    expect(fn () => $monitor->check(new DateTimeImmutable('2026-12-27T04:00:00+07:00'),
        fn () => throw new RuntimeException('SMTP')))->toThrow(RuntimeException::class, 'SMTP');
    expect(($this->check)('2026-12-27 04:30'))->toBe('backoff')
        ->and(($this->check)('2026-12-27 05:00'))->toBe('recovered')
        ->and(($this->check)('2026-12-27 05:30'))->toBe('ok')
        ->and($this->messages)->toHaveCount(2);
});
