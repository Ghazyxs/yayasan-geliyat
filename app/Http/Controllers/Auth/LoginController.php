<?php

namespace App\Http\Controllers\Auth;

use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Laravel\Fortify\Fortify;
use Laravel\Fortify\Http\Controllers\AuthenticatedSessionController;
use Laravel\Fortify\Http\Requests\LoginRequest;
use Symfony\Component\HttpFoundation\Response;

class LoginController extends AuthenticatedSessionController
{
    public const int MAX_ATTEMPTS = 5;

    public const int LOCKOUT_SECONDS = 300;

    /**
     * Ambil status blokir dan sisa percobaan login untuk request saat ini.
     *
     * @return array{lockoutSeconds: int, remainingAttempts: int, maxAttempts: int}
     */
    public static function lockoutState(Request $request, ?string $email = null): array
    {
        $lockoutSeconds = self::remainingLockoutSeconds($request, $email);

        if ($lockoutSeconds > 0) {
            return [
                'lockoutSeconds' => $lockoutSeconds,
                'remainingAttempts' => 0,
                'maxAttempts' => self::MAX_ATTEMPTS,
            ];
        }

        $ipAttempts = (int) RateLimiter::attempts(self::ipAttemptKey($request));
        $accountAttempts = $email !== null && $email !== ''
            ? (int) RateLimiter::attempts(self::accountAttemptKey($request, $email))
            : 0;

        $usedAttempts = max($ipAttempts, $accountAttempts);

        return [
            'lockoutSeconds' => 0,
            'remainingAttempts' => max(0, self::MAX_ATTEMPTS - $usedAttempts),
            'maxAttempts' => self::MAX_ATTEMPTS,
        ];
    }

    /**
     * Proses login dengan proteksi blokir 5 menit setelah 5x percobaan gagal,
     * serta membersihkan sesi lama jika user menekan tombol Back dari dashboard.
     */
    public function store(LoginRequest $request): mixed
    {
        $email = (string) $request->input(Fortify::username(), '');
        $lockoutSeconds = self::remainingLockoutSeconds($request, $email);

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

        $response = parent::store($request);

        $authenticated = Auth::guard($guard)->check()
            || ($request->hasSession() && $request->session()->has('login.id'));

        if (! $authenticated) {
            $lockedSeconds = self::recordFailedAttempt($request, $email);

            if ($lockedSeconds > 0) {
                return $this->lockedOutResponse($request, $lockedSeconds);
            }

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

        self::clearAttempts($request, $email);

        return $response;
    }

    /**
     * Catat percobaan login gagal. Jika sudah mencapai batas maksimal,
     * langsung aktifkan blokir penuh selama 5 menit.
     */
    private static function recordFailedAttempt(Request $request, string $email): int
    {
        $ipAttemptKey = self::ipAttemptKey($request);
        $ipAttempts = RateLimiter::hit($ipAttemptKey, self::LOCKOUT_SECONDS);

        $accountAttempts = 0;

        if ($email !== '') {
            $accountAttemptKey = self::accountAttemptKey($request, $email);
            $accountAttempts = RateLimiter::hit($accountAttemptKey, self::LOCKOUT_SECONDS);
        }

        if ($ipAttempts >= self::MAX_ATTEMPTS || $accountAttempts >= self::MAX_ATTEMPTS) {
            $expiresAt = now()->addSeconds(self::LOCKOUT_SECONDS)->timestamp;

            Cache::put(self::ipLockKey($request), $expiresAt, self::LOCKOUT_SECONDS);
            RateLimiter::clear($ipAttemptKey);

            if ($email !== '') {
                Cache::put(self::accountLockKey($request, $email), $expiresAt, self::LOCKOUT_SECONDS);
                RateLimiter::clear(self::accountAttemptKey($request, $email));
            }

            return self::LOCKOUT_SECONDS;
        }

        return 0;
    }

    /**
     * Bersihkan hitungan percobaan gagal ketika login berhasil.
     */
    private static function clearAttempts(Request $request, string $email): void
    {
        RateLimiter::clear(self::ipAttemptKey($request));

        if ($email !== '') {
            RateLimiter::clear(self::accountAttemptKey($request, $email));
        }
    }

    /**
     * Hitung sisa detik blokir aktif (0 jika tidak sedang diblokir).
     */
    private static function remainingLockoutSeconds(Request $request, ?string $email = null): int
    {
        $now = (int) now()->timestamp;
        $ipUntil = (int) Cache::get(self::ipLockKey($request), 0);
        $accountUntil = ($email !== null && $email !== '')
            ? (int) Cache::get(self::accountLockKey($request, $email), 0)
            : 0;

        $until = max($ipUntil, $accountUntil);

        return max(0, $until - $now);
    }

    /**
     * Kembalikan respons blokir yang ramah untuk Inertia/web dan tetap 429 untuk API/JSON.
     */
    private function lockedOutResponse(Request $request, int $seconds): RedirectResponse|Response
    {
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

    private static function ipAttemptKey(Request $request): string
    {
        return 'login-attempts:ip:'.(string) $request->ip();
    }

    private static function accountAttemptKey(Request $request, string $email): string
    {
        return 'login-attempts:account:'.Str::transliterate(Str::lower(trim($email))).'|'.(string) $request->ip();
    }

    private static function ipLockKey(Request $request): string
    {
        return 'login-lockout:ip:'.(string) $request->ip();
    }

    private static function accountLockKey(Request $request, string $email): string
    {
        return 'login-lockout:account:'.Str::transliterate(Str::lower(trim($email))).'|'.(string) $request->ip();
    }
}
