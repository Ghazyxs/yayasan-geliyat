<?php

use App\Models\Donasi;
use App\Services\Midtrans\MidtransService;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('donasi:prune-expired', function (MidtransService $midtrans) {
    if (! $midtrans->isConfigured()) {
        $this->warn('Midtrans belum dikonfigurasi; tidak ada donasi yang dihapus.');

        return;
    }

    $deleted = 0;
    $candidates = Donasi::query()
        ->where('status_verifikasi', Donasi::STATUS_MENUNGGU)
        ->where('metode_pembayaran', Donasi::METODE_MIDTRANS)
        ->whereNull('paid_at')
        ->whereNull('verified_at')
        ->where('payment_expires_at', '<=', now())
        ->doesntHave('transaksi');

    foreach ($candidates->lazyById() as $donasi) {
        if ($donasi->effectiveExpiresAt()?->isFuture()) {
            continue;
        }

        try {
            $synced = $midtrans->reconcileDonation($donasi, cancelUnusedSnap: true);
            if ($synced !== null && ! $synced->exists) {
                $deleted++;
            }
        } catch (Exception $e) {
            Log::warning('Pemeriksaan donasi kedaluwarsa gagal; order tidak dihapus oleh job.', [
                'order_id' => $donasi->kode_donasi,
                'error' => $e->getMessage(),
            ]);
        }
    }

    $this->info("Berhasil menghapus {$deleted} donasi kedaluwarsa yang belum dibayar.");
})->purpose('Periksa status Midtrans sebelum menghapus donasi kedaluwarsa');

Schedule::command('donasi:prune-expired')->everyFiveMinutes()->withoutOverlapping();
