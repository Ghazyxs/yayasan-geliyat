<?php

namespace App\Http\Controllers\Auth;

use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\RateLimiter;
use Laravel\Fortify\Fortify;
use Laravel\Fortify\Http\Controllers\AuthenticatedSessionController;
use Laravel\Fortify\Http\Requests\LoginRequest;
use Laravel\Fortify\LoginRateLimiter;
use Symfony\Component\HttpFoundation\Response;

class LoginController extends AuthenticatedSessionController
{
    public const int MAX_ATTEMPTS = 5;

    public const int LOCKOUT_SECONDS = 300;

    private const string ATTEMPTS = 'login-attempts:account:';

    private const string LOCKOUT = 'login-lockout:account:';

    /**
     * Ambil status blokir dan sisa percobaan login untuk request saat ini.
     *
     * @return array{loginEmail: string, lockoutSeconds: int, remainingAttempts: int, maxAttempts: int}
     */
    public static function lockoutState(Request $request): array
    {
        $email = Cache::store('session')->get('login_email', '');
        $email = is_string($email) ? $email : '';
        // Saat halaman dibuka ulang, email berasal dari sesi, bukan query string.
        $key = app(LoginRateLimiter::class)->throttleKeyFor($request->duplicate([Fortify::username() => $email]));
        $seconds = self::remainingLockoutSeconds($key);
        $attempts = (int) RateLimiter::attempts(self::ATTEMPTS.$key);

        if ($seconds === 0 && $attempts === 0) {
            $email = '';
        }

        return [
            'loginEmail' => $email,
            'lockoutSeconds' => $seconds,
            'remainingAttempts' => $seconds > 0 ? 0 : max(0, self::MAX_ATTEMPTS - $attempts),
            'maxAttempts' => self::MAX_ATTEMPTS,
        ];
    }

    /**
     * Proses login dengan proteksi blokir 5 menit setelah 5x percobaan gagal,
     * serta membersihkan sesi lama jika user menekan tombol Back dari dashboard.
     */
    public function store(LoginRequest $request): mixed
    {
        $key = app(LoginRateLimiter::class)->throttleKeyFor($request);
        $lockoutSeconds = self::remainingLockoutSeconds($key);

        if ($lockoutSeconds > 0) {
            return $this->lockedOutResponse($request, $lockoutSeconds);
        }

        $guard = (string) config('fortify.guard', 'web');

        if (Auth::guard($guard)->check()) {
            Auth::guard($guard)->logout();

            if ($request->hasSession()) {
                $request->session()->invalidate();
                $request->session()->regenerateToken();
            }
        }

        // Hanya tantangan 2FA dari percobaan ini yang menandakan password benar.
        $request->session()->forget(['login.id', 'login.remember']);
        $response = parent::store($request);

        $authenticated = Auth::guard($guard)->check()
            || ($request->hasSession() && $request->session()->has('login.id'));

        if (! $authenticated) {
            $lockedSeconds = self::recordFailedAttempt($key);

            if ($lockedSeconds > 0) {
                return $this->lockedOutResponse($request, $lockedSeconds);
            }

            Cache::store('session')->put('login_email', $request->input(Fortify::username()), self::LOCKOUT_SECONDS);

            if ($request->expectsJson() && ! $request->header('X-Inertia')) {
                return $response;
            }

            return redirect()
                ->route('login')
                ->withErrors([
                    Fortify::username() => 'Username atau password salah.',
                ])
                ->withInput($request->only(Fortify::username(), 'remember'));
        }

        RateLimiter::clear(self::ATTEMPTS.$key);
        Cache::store('session')->forget('login_email');

        return $response;
    }

    /**
     * Catat percobaan login gagal. Jika sudah mencapai batas maksimal,
     * langsung aktifkan blokir penuh selama 5 menit.
     */
    private static function recordFailedAttempt(string $key): int
    {
        if (RateLimiter::hit(self::ATTEMPTS.$key, self::LOCKOUT_SECONDS) < self::MAX_ATTEMPTS) {
            return 0;
        }

        $expiresAt = now()->addSeconds(self::LOCKOUT_SECONDS)->timestamp;
        Cache::put(self::LOCKOUT.$key, $expiresAt, self::LOCKOUT_SECONDS);
        RateLimiter::clear(self::ATTEMPTS.$key);

        return self::LOCKOUT_SECONDS;
    }

    private static function remainingLockoutSeconds(string $key): int
    {
        $until = (int) Cache::get(self::LOCKOUT.$key, 0);

        return max(0, $until - now()->getTimestamp());
    }

    /**
     * Kembalikan respons blokir yang ramah untuk Inertia/web dan tetap 429 untuk API/JSON.
     */
    private function lockedOutResponse(Request $request, int $seconds): RedirectResponse|Response
    {
        Cache::store('session')->put('login_email', $request->input(Fortify::username()), $seconds);
        $minutes = (int) ceil($seconds / 60);
        $message = "Terlalu banyak percobaan login gagal. Silakan coba lagi dalam {$minutes} menit.";

        if ($request->expectsJson() && ! $request->header('X-Inertia')) {
            return response()->json([
                'message' => $message,
                'retry_after' => $seconds,
            ], Response::HTTP_TOO_MANY_REQUESTS)->header('Retry-After', (string) $seconds);
        }

        return redirect()
            ->route('login')
            ->withErrors([
                Fortify::username() => $message,
            ])
            ->withInput($request->only(Fortify::username(), 'remember'));
    }
}
