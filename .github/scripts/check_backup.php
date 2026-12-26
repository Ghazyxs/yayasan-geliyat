<?php

use App\Support\BackupMonitor;
use Symfony\Component\Mailer\Transport\Smtp\EsmtpTransport;
use Symfony\Component\Mailer\Transport\Smtp\Stream\SocketStream;
use Symfony\Component\Mime\Email;

if (PHP_SAPI !== 'cli') {
    exit(1);
}

ini_set('display_errors', '0');
ini_set('log_errors', '0');
umask(0077);
$root = dirname(__DIR__, 2);
$home = getenv('HOME');
$stage = 'setup';

try {
    if (! $home || ! str_starts_with($home, '/')) {
        throw new RuntimeException;
    }
    require $root.'/app/Support/BackupMonitor.php';
    $state = $root.'/storage/framework/backup-monitor.json';
    $lock = fopen($state.'.lock', 'c');
    if (! $lock || ! flock($lock, LOCK_EX | LOCK_NB)) {
        throw new RuntimeException;
    }

    $stage = 'check';
    $monitor = new BackupMonitor($home.'/backups/geliyat', $state);
    $now = new DateTimeImmutable('now', new DateTimeZone('Asia/Jakarta'));
    $result = $monitor->check($now, static function (string $subject, string $body) use ($root, &$stage): void {
        $stage = 'smtp';
        require_once $root.'/vendor/autoload.php';
        $smtp = (require $root.'/bootstrap/cache/config.php')['mail']['mailers']['smtp'];
        $sender = 'humas@geliyat.or.id';
        if ($smtp['username'] !== $sender || empty($smtp['password'])) {
            throw new RuntimeException;
        }

        $transport = new EsmtpTransport('smtp.hostinger.com', 465, true);
        $stream = $transport->getStream();
        if ($stream instanceof SocketStream) {
            $stream->setTimeout(20);
        }
        $transport->setUsername($sender)->setPassword($smtp['password']);
        $transport->send((new Email)->from($sender)->to('admin@geliyat.or.id')->subject($subject)->text($body));
        $stage = 'receipt';
    });
    echo $now->format(DATE_ATOM)." backup-monitor: $result\n";
} catch (Throwable) {
    fwrite(STDERR, "backup-monitor: error ($stage)\n");
    exit(1);
}
