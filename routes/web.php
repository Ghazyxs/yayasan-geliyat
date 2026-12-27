<?php

use App\Http\Controllers\Admin\AnakYatimController;
use App\Http\Controllers\Admin\DonasiController;
use App\Http\Controllers\Admin\KegiatanController;
use App\Http\Controllers\Admin\LaporanTahunanAdminController;
use App\Http\Controllers\Admin\PenggunaController;
use App\Http\Controllers\Admin\TransaksiKeuanganController;
use App\Http\Controllers\Api\MidtransWebhookController;
use App\Http\Controllers\Auth\LoginController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\PublicBeritaUmumController;
use App\Http\Controllers\PublicBidangController;
use App\Http\Controllers\PublicDonasiController;
use App\Http\Controllers\PublicHomeController;
use App\Http\Controllers\PublicKegiatanController;
use App\Http\Controllers\PublicLaporanTahunanController;
use App\Http\Controllers\SitemapController;
use App\Http\Middleware\ValidateDonasiLink;
use App\Models\User;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Web Routes - Yayasan Geliyat
|--------------------------------------------------------------------------
*/

// Public / Company Profile Routes
Route::get('/sitemap.xml', SitemapController::class)->name('sitemap');
Route::get('/', [PublicHomeController::class, 'index'])->name('home');
Route::get('/bidang', [PublicBidangController::class, 'index'])->name('bidang');
Route::get('/bidang/{bidang}', [PublicBidangController::class, 'show'])->name('bidang.show');
Route::get('/kegiatan', [PublicKegiatanController::class, 'index'])->name('kegiatan');
Route::get('/kegiatan/{kegiatan}', [PublicKegiatanController::class, 'show'])->name('kegiatan.show');
Route::get('/berita-umum', [PublicBeritaUmumController::class, 'index'])->name('berita-umum');
Route::get('/berita-umum/{slug}', [PublicBeritaUmumController::class, 'show'])->name('berita-umum.show');
Route::get('/laporan-tahunan', [PublicLaporanTahunanController::class, 'index'])->name('laporan-tahunan');
Route::get('/laporan-tahunan/{laporan}/preview', [PublicLaporanTahunanController::class, 'preview'])
    ->middleware('throttle:30,1')
    ->name('laporan-tahunan.preview');
Route::get('/laporan-tahunan/{laporan}/download', [PublicLaporanTahunanController::class, 'download'])
    ->middleware('throttle:30,1')
    ->name('laporan-tahunan.download');
Route::get('/rekap-kegiatan', fn () => redirect()->route('laporan-tahunan'));
Route::get('/rekap-kegiatan-tahunan', fn () => redirect()->route('laporan-tahunan'));
Route::inertia('/profil', 'public/profil')->name('profil');
Route::inertia('/profil-pimpinan', 'public/profil-pimpinan')->name('profil-pimpinan');
Route::get('/donasi', [PublicDonasiController::class, 'index'])->name('donasi');
Route::post('/donasi', [PublicDonasiController::class, 'store'])
    ->middleware('throttle:public-donasi')
    ->name('donasi.store');
Route::get('/donasi/status/{kode}', [PublicDonasiController::class, 'checkStatus'])
    ->middleware([ValidateDonasiLink::class, 'throttle:60,1'])
    ->name('donasi.status');
Route::get('/donasi/invoice/{kode}', [PublicDonasiController::class, 'invoice'])
    ->middleware([ValidateDonasiLink::class, 'throttle:60,1'])
    ->name('donasi.invoice');
Route::post('/donasi/invoice/{kode}/kirim-ulang', [PublicDonasiController::class, 'resend'])
    ->middleware([ValidateDonasiLink::class, 'throttle:donasi-resend'])
    ->name('donasi.resend');

// Override POST /login Fortify agar:
// 1. User yang kembali ke /login via tombol Back browser bisa langsung masuk dengan akun lain.
// 2. Pembatasan 5x gagal login / blokir 5 menit ditangani rapi via Inertia (bukan popup 429 mentah).
Route::post('/login', [LoginController::class, 'store'])
    ->middleware('throttle:login')
    ->name('login.store');

// Midtrans Webhook (CSRF-exempt)
Route::post('/midtrans/webhook', [MidtransWebhookController::class, 'handle'])
    ->middleware('throttle:120,1')
    ->name('midtrans.webhook');
Route::post('/api/midtrans/webhook', [MidtransWebhookController::class, 'handle'])
    ->middleware('throttle:120,1');

// Dashboard & Protected Admin/Super Admin Routes
Route::middleware(['auth', 'role:admin,super_admin'])->group(function () {
    Route::get('dashboard', [DashboardController::class, 'index'])->name('dashboard');

    // Admin & Super Admin Shared Modules
    Route::prefix('admin')->name('admin.')->group(function () {
        Route::get('anak-yatim', [AnakYatimController::class, 'index'])->name('anak-yatim');
        Route::get('anak-yatim/create', [AnakYatimController::class, 'create'])->name('anak-yatim.create');
        Route::post('anak-yatim', [AnakYatimController::class, 'store'])->name('anak-yatim.store');
        Route::get('anak-yatim/{anak_yatim}', [AnakYatimController::class, 'show'])->name('anak-yatim.show');
        Route::get('anak-yatim/{anak_yatim}/edit', [AnakYatimController::class, 'edit'])->name('anak-yatim.edit');
        Route::get('anak-yatim/{anak_yatim}/sensitive', [AnakYatimController::class, 'sensitive'])->name('anak-yatim.sensitive');
        Route::get('anak-yatim/{anak_yatim}/dokumen/{jenis}', [AnakYatimController::class, 'dokumen'])->name('anak-yatim.dokumen');
        Route::match(['put', 'patch'], 'anak-yatim/{anak_yatim}', [AnakYatimController::class, 'update'])->name('anak-yatim.update');
        Route::delete('anak-yatim/{anak_yatim}', [AnakYatimController::class, 'destroy'])->name('anak-yatim.destroy');

        Route::get('donasi', [DonasiController::class, 'index'])->name('donasi');
        Route::get('donasi/create', [DonasiController::class, 'create'])->name('donasi.create');
        Route::post('donasi', [DonasiController::class, 'store'])->name('donasi.store');
        Route::get('donasi/{donasi}', [DonasiController::class, 'show'])->name('donasi.show');
        Route::get('donasi/{donasi}/bukti-transfer', [DonasiController::class, 'buktiTransfer'])->name('donasi.bukti');
        Route::match(['post', 'patch'], 'donasi/{donasi}/verify', [DonasiController::class, 'verify'])->name('donasi.verify');
        Route::match(['post', 'patch'], 'donasi/{donasi}/cancel', [DonasiController::class, 'cancel'])->name('donasi.cancel');

        Route::get('kegiatan', [KegiatanController::class, 'index'])->name('kegiatan');
        Route::get('kegiatan/create', [KegiatanController::class, 'create'])->name('kegiatan.create');
        Route::post('kegiatan', [KegiatanController::class, 'store'])->name('kegiatan.store');
        Route::get('kegiatan/{kegiatan}', [KegiatanController::class, 'show'])->name('kegiatan.show');
        Route::get('kegiatan/{kegiatan}/edit', [KegiatanController::class, 'edit'])->name('kegiatan.edit');
        Route::match(['put', 'patch'], 'kegiatan/{kegiatan}', [KegiatanController::class, 'update'])->name('kegiatan.update');
        Route::delete('kegiatan/{kegiatan}', [KegiatanController::class, 'destroy'])->name('kegiatan.destroy');
        Route::get('berita-umum/{berita_umum}', [KegiatanController::class, 'showBeritaUmum'])->name('berita-umum.show');
        Route::get('berita-umum/{berita_umum}/edit', [KegiatanController::class, 'editBeritaUmum'])->name('berita-umum.edit');
        Route::match(['put', 'patch'], 'berita-umum/{berita_umum}', [KegiatanController::class, 'updateBeritaUmum'])->name('berita-umum.update');
        Route::delete('berita-umum/{berita_umum}', [KegiatanController::class, 'destroyBeritaUmum'])->name('berita-umum.destroy');

        // Super Admin Restricted Modules
        Route::middleware(['role:super_admin'])->group(function () {
            Route::get('laporan', [LaporanTahunanAdminController::class, 'index'])->name('laporan');
            Route::get('laporan/create', [LaporanTahunanAdminController::class, 'create'])->name('laporan.create');
            Route::post('laporan', [LaporanTahunanAdminController::class, 'store'])->name('laporan.store');
            Route::get('laporan/{laporan}/edit', [LaporanTahunanAdminController::class, 'edit'])->name('laporan.edit');
            Route::match(['put', 'patch'], 'laporan/{laporan}', [LaporanTahunanAdminController::class, 'update'])->name('laporan.update');
            Route::delete('laporan/{laporan}', [LaporanTahunanAdminController::class, 'destroy'])->name('laporan.destroy');
            Route::get('laporan/{laporan}/preview', [LaporanTahunanAdminController::class, 'preview'])->name('laporan.preview');
            Route::get('laporan/{laporan}/download', [LaporanTahunanAdminController::class, 'download'])->name('laporan.download');

            Route::get('keuangan', [TransaksiKeuanganController::class, 'index'])->name('keuangan');
            Route::get('keuangan/create', [TransaksiKeuanganController::class, 'create'])->name('keuangan.create');
            Route::get('keuangan/{transaksi}', [TransaksiKeuanganController::class, 'show'])->name('keuangan.show');
            Route::get('keuangan/{transaksi}/bukti-nota', [TransaksiKeuanganController::class, 'buktiNota'])->name('keuangan.bukti');
            Route::post('transaksi', [TransaksiKeuanganController::class, 'store'])->name('transaksi.store');

            Route::get('pengguna', [PenggunaController::class, 'index'])->name('pengguna');
            Route::post('pengguna', [PenggunaController::class, 'store'])->name('pengguna.store');
            Route::patch('pengguna/{pengguna}/status', [PenggunaController::class, 'updateStatus'])->name('pengguna.status');
        });
    });
});

require __DIR__.'/settings.php';

// Local Development Quick Role Switcher — hanya tersedia di APP_ENV=local
if (app()->isLocal()) {
    Route::get('/switch-role/{role}', function (string $role) {
        // Whitelist peran yang diizinkan — cegah login sebagai role sembarangan
        $allowedRoles = ['super_admin', 'admin'];

        if (! in_array($role, $allowedRoles, true)) {
            abort(404);
        }

        $email = $role === 'super_admin' ? 'ketua@geliyat.or.id' : 'admin@geliyat.or.id';
        $user = User::where('email', $email)->first();

        if (! $user) {
            abort(404, 'Akun seeder belum ada. Jalankan: php artisan db:seed');
        }

        Auth::login($user);

        return redirect()->route('dashboard');
    })->name('switch-role');
}
