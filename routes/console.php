<?php

use App\Models\Donasi;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('donasi:prune-expired', function () {
    $deleted = Donasi::hapusKedaluwarsa();
    $this->info("Berhasil menghapus {$deleted} donasi kedaluwarsa yang belum dibayar.");
})->purpose('Hapus donasi Midtrans menunggu pembayaran yang telah melewati batas waktu');

Schedule::command('donasi:prune-expired')->everyFiveMinutes();
