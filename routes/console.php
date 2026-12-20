<?php

use App\Models\Donasi;
use App\Services\Midtrans\MidtransService;
use Illuminate\Database\Eloquent\Builder;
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
        ->where(function (Builder $query) {
            $query->where('status_verifikasi', Donasi::STATUS_MENUNGGU)
                ->orWhere(function (Builder $failed) {
                    $failed->where('status_verifikasi', Donasi::STATUS_DITOLAK)
                        ->withoutSnapConfirmation();
                });
        })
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
        } finally {
            // Tanpa token, sesi Snap tidak dapat dibatalkan. Cek sekali setelah
            // tenggat, lalu tetap terima webhook jika hasilnya belum jelas.
            if ($donasi->snap_token === null) {
                $stopped = Donasi::query()->whereKey($donasi->getKey())
                    ->whereIn('status_verifikasi', [Donasi::STATUS_MENUNGGU, Donasi::STATUS_DITOLAK])
                    ->withoutSnapConfirmation()
                    ->update(['payment_expires_at' => null]);

                if ($stopped) {
                    Log::warning('Order tanpa token Snap perlu diperiksa di Midtrans.', ['order_id' => $donasi->kode_donasi]);
                }
            }
        }
    }

    $this->info("Berhasil menghapus {$deleted} donasi kedaluwarsa yang belum dibayar.");
})->purpose('Periksa status Midtrans sebelum menghapus donasi kedaluwarsa');

Schedule::command('donasi:prune-expired')->everyFiveMinutes()->withoutOverlapping();
