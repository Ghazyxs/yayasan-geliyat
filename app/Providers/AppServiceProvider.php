<?php

namespace App\Providers;

use App\Models\AnakYatim;
use App\Models\BeritaUmum;
use App\Models\Bidang;
use App\Models\Donasi;
use App\Models\Kegiatan;
use App\Models\LaporanTahunan;
use App\Models\TransaksiKeuangan;
use App\Policies\AnakYatimPolicy;
use App\Policies\DonasiPolicy;
use App\Policies\KegiatanPolicy;
use App\Policies\LaporanTahunanPolicy;
use App\Policies\TransaksiKeuanganPolicy;
use Carbon\CarbonImmutable;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $this->configureDefaults();
        $this->configureRateLimiting();
        $this->registerPolicies();
        $this->registerSitemapInvalidation();
    }

    private function registerSitemapInvalidation(): void
    {
        $invalidate = static function (): void {
            DB::afterCommit(static fn (): bool => Cache::forget('sitemap.xml'));
        };

        foreach ([Bidang::class, Kegiatan::class, BeritaUmum::class] as $model) {
            $model::saved($invalidate);
            $model::deleted($invalidate);
        }
    }

    /**
     * Daftarkan rate limiter untuk endpoint publik sensitif.
     */
    protected function configureRateLimiting(): void
    {
        RateLimiter::for('donasi-resend', fn (Request $request): array => [
            Limit::perMinute(5)->by('donasi-resend-ip:'.$request->ip()),
            Limit::perHour(3)->by('donasi-resend-order:'.$request->route('kode')),
        ]);

        RateLimiter::for('public-donasi', function (Request $request): array {
            $limits = [
                Limit::perMinute(10)->by('donasi-ip:'.(string) $request->ip()),
            ];

            $email = Str::lower(trim((string) $request->input('email', '')));
            if ($email !== '') {
                $limits[] = Limit::perMinute(3)->by('donasi-email:'.$email);
            }

            return $limits;
        });
    }

    /**
     * Daftarkan policy otorisasi modul inti secara eksplisit.
     */
    protected function registerPolicies(): void
    {
        Gate::policy(AnakYatim::class, AnakYatimPolicy::class);
        Gate::policy(Donasi::class, DonasiPolicy::class);
        Gate::policy(TransaksiKeuangan::class, TransaksiKeuanganPolicy::class);
        Gate::policy(Kegiatan::class, KegiatanPolicy::class);
        Gate::policy(LaporanTahunan::class, LaporanTahunanPolicy::class);
    }

    /**
     * Configure default behaviors for production-ready applications.
     */
    protected function configureDefaults(): void
    {
        Date::use(CarbonImmutable::class);

        DB::prohibitDestructiveCommands(
            app()->isProduction(),
        );

        Password::defaults(fn (): ?Password => app()->isProduction()
            ? Password::min(12)
                ->mixedCase()
                ->letters()
                ->numbers()
                ->symbols()
                ->uncompromised()
            : null,
        );
    }
}
