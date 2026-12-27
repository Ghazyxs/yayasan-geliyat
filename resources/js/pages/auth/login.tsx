import { useEffect, useState } from 'react';
import { Form, Link, router, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    CheckCircle2,
    Clock,
    Lock,
    ShieldAlert,
} from 'lucide-react';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import { SeoHead } from '@/components/seo-head';
import TextLink from '@/components/text-link';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { home } from '@/routes';
import { store } from '@/routes/login';
import { request } from '@/routes/password';

type Props = {
    status?: string;
    canResetPassword: boolean;
    demoPasswords?: Record<string, string> | null;
    loginEmail: string;
    lockoutSeconds?: number;
    maxAttempts?: number;
};

const TOTAL_LOCKOUT_SECONDS = 300;

function formatCountdown(totalSeconds: number): string {
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;

    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export default function Login({
    status,
    canResetPassword,
    demoPasswords,
    loginEmail,
    lockoutSeconds = 0,
    maxAttempts = 5,
}: Props) {
    const { appEnv } = usePage().props as unknown as { appEnv: string };
    const isLocalEnv = appEnv === 'local';

    const [email, setEmail] = useState(loginEmail);
    const [password, setPassword] = useState('');
    const [remember, setRemember] = useState(true);
    const [secondsLeft, setSecondsLeft] = useState(lockoutSeconds);

    useEffect(() => {
        const refreshLock = () => {
            router.reload({ only: ['loginEmail', 'lockoutSeconds'] });
        };
        window.addEventListener('online', refreshLock);

        return () => window.removeEventListener('online', refreshLock);
    }, []);

    useEffect(() => {
        setSecondsLeft(lockoutSeconds);
        if (lockoutSeconds <= 0) {
            return;
        }

        // Browser bisa menunda interval saat tab berada di latar belakang.
        const deadline = Date.now() + lockoutSeconds * 1000;
        const update = () => {
            const remaining = Math.ceil((deadline - Date.now()) / 1000);
            setSecondsLeft(Math.max(0, remaining));
            if (remaining <= 0) {
                window.clearInterval(timer);
            }
        };
        const timer = window.setInterval(update, 1000);
        document.addEventListener('visibilitychange', update);

        return () => {
            window.clearInterval(timer);
            document.removeEventListener('visibilitychange', update);
        };
    }, [lockoutSeconds, loginEmail]);

    const sameEmail = email.trim().toLowerCase() === loginEmail.toLowerCase();
    const isLockedOut = secondsLeft > 0 && sameEmail;
    const lockoutProgress = Math.min(
        100,
        Math.max(0, (secondsLeft / TOTAL_LOCKOUT_SECONDS) * 100),
    );

    // Fungsi ini hanya dipakai pada lingkungan development lokal
    const fillTestAccount = (userEmail: string) => {
        setEmail(userEmail);
        setPassword(demoPasswords?.[userEmail] || 'password');
    };

    return (
        <div className="grid min-h-dvh w-full grid-cols-1 bg-white font-poppins text-[#1d2b2d] selection:bg-[#14bace]/20 selection:text-[#087f8c] lg:grid-cols-2">
            <SeoHead title="Masuk ke Admin Panel - Yayasan Geliyat" />

            {/* Left Column: Clean Minimalist Login Form */}
            <div className="flex min-h-dvh flex-col justify-between px-4 py-6 sm:px-12 sm:py-8 lg:px-16 xl:px-20">
                {/* Top Brand & Back to Home */}
                <div className="flex items-center justify-between">
                    <Link href={home()} className="flex items-center gap-2.5">
                        <img
                            src="/images/logo.png"
                            alt="Logo Yayasan Geliyat"
                            className="size-9 object-contain"
                        />
                        <div className="leading-tight">
                            <span className="block text-sm font-bold tracking-tight text-[#1b2929]">
                                GELIYAT
                            </span>
                            <span className="text-[10px] font-medium tracking-wider text-[#718083] uppercase">
                                Admin Panel
                            </span>
                        </div>
                    </Link>

                    <Link
                        href={home()}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#718083] transition-colors hover:text-[#186972]"
                    >
                        <ArrowLeft className="size-3.5" />
                        <span>Beranda</span>
                    </Link>
                </div>

                {/* Centered Form Container */}
                <div className="mx-auto my-auto w-full max-w-[400px] py-6 sm:py-10">
                    <h1 className="font-poppins text-2xl font-semibold tracking-tight text-[#1b2929] sm:text-4xl">
                        Masuk
                    </h1>
                    <p className="mt-2 mb-6 text-sm text-[#718083] sm:mt-2.5 sm:mb-9">
                        Silakan masuk untuk menggunakan Admin Panel Yayasan
                        Geliyat Mahdiesa Nahate.
                    </p>

                    {status && (
                        <div className="mb-6 flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 p-3.5 text-xs font-medium text-green-700">
                            <CheckCircle2 className="size-4 shrink-0 text-green-600" />
                            <span>{status}</span>
                        </div>
                    )}

                    {isLockedOut && (
                        <div
                            role="alert"
                            aria-live="polite"
                            className="mb-6 overflow-hidden rounded-xl border border-red-200 bg-red-50/90 p-4 text-red-900 shadow-xs"
                        >
                            <div className="flex items-start gap-3">
                                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-red-100 text-red-600">
                                    <ShieldAlert className="size-5" />
                                </div>
                                <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <p className="text-sm font-semibold text-red-800">
                                            Login Diblokir Sementara
                                        </p>
                                        <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 font-mono text-xs font-semibold text-red-700 tabular-nums">
                                            <Clock className="size-3" />
                                            {formatCountdown(secondsLeft)}
                                        </span>
                                    </div>
                                    <p className="mt-1 text-xs leading-relaxed text-red-700/90">
                                        Anda telah mencapai batas {maxAttempts}x
                                        percobaan login gagal. Tunggu hingga
                                        waktu habis atau gunakan email lain.
                                    </p>
                                    <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-red-200/80">
                                        <div
                                            className="h-full rounded-full bg-red-500 transition-[width] duration-1000 ease-linear"
                                            style={{
                                                width: `${lockoutProgress}%`,
                                            }}
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>
                    )}

                    <Form
                        {...store.form()}
                        resetOnSuccess={['password']}
                        className="space-y-6"
                    >
                        {({ processing, errors }) => (
                            <>
                                <div className="space-y-1">
                                    <Label htmlFor="email" className="sr-only">
                                        Email
                                    </Label>
                                    <Input
                                        id="email"
                                        type="email"
                                        name="email"
                                        value={email}
                                        onChange={(e) =>
                                            setEmail(e.target.value)
                                        }
                                        required
                                        autoFocus
                                        disabled={processing}
                                        tabIndex={1}
                                        autoComplete="email"
                                        placeholder="Email"
                                        className="h-11 rounded-none border-0 border-b border-gray-200 bg-transparent px-0 text-base text-[#1b2929] shadow-none placeholder:text-gray-400 focus-visible:border-[#14bace] focus-visible:ring-0 disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
                                    />
                                    {lockoutSeconds === 0 &&
                                        (sameEmail || !loginEmail) && (
                                            <InputError
                                                message={errors.email}
                                            />
                                        )}
                                </div>

                                <div className="space-y-1">
                                    <Label
                                        htmlFor="password"
                                        className="sr-only"
                                    >
                                        Password
                                    </Label>
                                    <PasswordInput
                                        id="password"
                                        name="password"
                                        value={password}
                                        onChange={(e) =>
                                            setPassword(e.target.value)
                                        }
                                        required
                                        disabled={processing || isLockedOut}
                                        tabIndex={2}
                                        autoComplete="current-password"
                                        placeholder="Password"
                                        className="h-11 rounded-none border-0 border-b border-gray-200 bg-transparent px-0 pr-9 text-base text-[#1b2929] shadow-none placeholder:text-gray-400 focus-visible:border-[#14bace] focus-visible:ring-0 disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
                                    />
                                    <InputError message={errors.password} />
                                </div>

                                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                                    <div className="flex items-center space-x-2.5">
                                        <Checkbox
                                            id="remember"
                                            name="remember"
                                            checked={remember}
                                            disabled={processing || isLockedOut}
                                            onCheckedChange={(c) =>
                                                setRemember(c === true)
                                            }
                                            tabIndex={3}
                                        />
                                        <Label
                                            htmlFor="remember"
                                            className="cursor-pointer text-xs font-normal text-gray-500"
                                        >
                                            Ingat saya
                                        </Label>
                                    </div>
                                    {canResetPassword && (
                                        <TextLink
                                            href={request()}
                                            className="text-xs font-medium text-[#186972] hover:text-[#14bace] hover:underline"
                                            tabIndex={5}
                                        >
                                            Lupa password?
                                        </TextLink>
                                    )}
                                </div>

                                <Button
                                    type="submit"
                                    className="mt-4 h-12 w-full rounded-lg bg-[#1d2b2d] text-sm font-medium text-white shadow-sm transition-colors duration-200 hover:bg-[#186972] disabled:cursor-not-allowed disabled:opacity-60"
                                    tabIndex={4}
                                    disabled={processing || isLockedOut}
                                >
                                    {isLockedOut ? (
                                        <>
                                            <Lock className="mr-2 size-4" />
                                            <span className="tabular-nums">
                                                Terkunci (
                                                {formatCountdown(secondsLeft)})
                                            </span>
                                        </>
                                    ) : (
                                        <>
                                            {processing && (
                                                <Spinner className="mr-2 size-4" />
                                            )}
                                            Masuk
                                        </>
                                    )}
                                </Button>
                            </>
                        )}
                    </Form>

                    {/* Testing Convenience: Demo Credentials Pills — hanya di local development */}
                    {isLocalEnv && (
                        <div className="mt-8 rounded-xl border border-dashed border-amber-200 bg-amber-50/70 p-3 text-xs">
                            <div className="mb-2 flex flex-wrap items-center justify-between gap-1 font-medium text-amber-700">
                                <span>Akun Demo (Dev Only):</span>
                                <span className="text-[10px] text-amber-500">
                                    Klik untuk isi otomatis
                                </span>
                            </div>
                            <div className="flex flex-wrap gap-2">
                                <button
                                    type="button"
                                    onClick={() =>
                                        fillTestAccount('ketua@geliyat.or.id')
                                    }
                                    className="flex items-center gap-1.5 rounded-md border border-amber-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-[#1b2929] transition-colors hover:border-[#14bace] hover:text-[#087f8c] disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    <span className="size-1.5 rounded-full bg-purple-500" />
                                    Super Admin (Ketua)
                                </button>
                                <button
                                    type="button"
                                    onClick={() =>
                                        fillTestAccount('admin@geliyat.or.id')
                                    }
                                    className="flex items-center gap-1.5 rounded-md border border-amber-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-[#1b2929] transition-colors hover:border-[#14bace] hover:text-[#087f8c] disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    <span className="size-1.5 rounded-full bg-teal-500" />
                                    Admin
                                </button>
                            </div>
                        </div>
                    )}
                </div>

                {/* Subtle Bottom Copyright */}
                <div className="text-center text-[11px] text-gray-400 lg:text-left">
                    &copy; {new Date().getFullYear()} Yayasan Geliyat Mahdiesa
                    Nahate
                </div>
            </div>

            {/* Right Column: Full-Bleed Photo Panel */}
            <div className="hidden p-3 lg:flex lg:p-4">
                <div className="relative h-full w-full overflow-hidden rounded-2xl bg-[#1d2b2d]">
                    <img
                        src="/images/login-hero.jpg"
                        alt="Kegiatan Ulin Bareng Yatim Yayasan Geliyat"
                        className="size-full object-cover object-center"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                    <div className="absolute right-0 bottom-0 left-0 p-8 text-white xl:p-10">
                        <h2 className="font-poppins text-2xl leading-tight font-bold tracking-tight xl:text-3xl">
                            Peduli. Membina. Memberdayakan.
                        </h2>
                        <p className="mt-3 max-w-lg text-xs leading-relaxed text-white/85 xl:text-sm">
                            Ruang kerja pengurus Yayasan Geliyat Mahdiesa Nahate
                            untuk mendampingi anak yatim, mengelola donasi
                            secara transparan, dan menjaga amanah para donatur
                            dengan sepenuh hati.
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}
