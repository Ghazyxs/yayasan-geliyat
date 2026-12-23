<?php

use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Notification;
use Laravel\Fortify\Features;

test('login screen can be rendered', function () {
    $response = $this->get(route('login'));

    $response->assertOk();
});

test('users can authenticate using the login screen', function () {
    $user = User::factory()->create();

    $response = $this->post(route('login.store'), [
        'email' => $user->email,
        'password' => 'password',
    ]);

    $this->assertAuthenticated();
    $response->assertRedirect(route('dashboard', absolute: false));
});

test('users with two factor enabled are redirected to two factor challenge', function () {
    $this->skipUnlessFortifyHas(Features::twoFactorAuthentication());

    Features::twoFactorAuthentication([
        'confirm' => true,
        'confirmPassword' => true,
    ]);

    $user = User::factory()->withTwoFactor()->create();

    $response = $this->post(route('login'), [
        'email' => $user->email,
        'password' => 'password',
    ]);

    $response->assertRedirect(route('two-factor.login'));
    $response->assertSessionHas('login.id', $user->id);
    $this->assertGuest();

    $this->post(route('login.store'), ['email' => $user->email, 'password' => 'wrong-password'])
        ->assertSessionMissing('login.id')->assertSessionHasErrors('email');
    $this->get(route('login'))->assertInertia(fn ($page) => $page->where('remainingAttempts', 4));
});

test('users can not authenticate with invalid password', function () {
    $user = User::factory()->create();

    $response = $this->post(route('login.store'), [
        'email' => $user->email,
        'password' => 'wrong-password',
    ]);

    $response->assertSessionHasErrors([
        'email' => 'Username atau password salah.',
    ]);
    $this->assertGuest();
});

test('users can logout', function () {
    $user = User::factory()->create();

    $response = $this->actingAs($user)->post(route('logout'));

    $response->assertRedirect(route('login'));

    $this->assertGuest();
});

test('five failures lock only the same email and IP for five minutes', function () {
    $user = User::factory()->create();
    $otherUser = User::factory()->create();

    for ($i = 1; $i <= 4; $i++) {
        $this->post(route('login.store'), [
            'email' => $user->email,
            'password' => 'wrong-password',
        ])->assertSessionHasErrors('email');

        $this->assertGuest();
    }

    // Refresh setelah 4x gagal tetap mempertahankan sisa percobaan (1 dari 5)
    $this->get(route('login'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('auth/login')
            ->where('lockoutSeconds', 0)
            ->where('remainingAttempts', 1)
        );

    $this->travel(1)->minute();

    // Kegagalan ke-5 langsung memicu blokir 5 menit dengan redirect rapi (bukan 429 HTML)
    $this->post(route('login.store'), [
        'email' => $user->email,
        'password' => 'wrong-password',
    ])
        ->assertRedirect(route('login'))
        ->assertSessionHasErrors('email');

    // Refresh saat diblokir tetap mempertahankan timer blokir (~300 detik)
    $this->get(route('login'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('auth/login')
            ->where('remainingAttempts', 0)
            ->where('lockoutSeconds', fn (int $seconds) => $seconds > 290 && $seconds <= 300)
        );

    $this->get(route('login'))->assertInertia(fn ($page) => $page
        ->where('loginEmail', $user->email)
        ->where('remainingAttempts', 0)
    );

    // Akun lain tetap dapat masuk dari jaringan yang sama.
    $this->post(route('login.store'), [
        'email' => $otherUser->email,
        'password' => 'password',
    ])->assertRedirect(route('dashboard', absolute: false));
    $this->assertAuthenticatedAs($otherUser);
    $this->post(route('logout'));

    // Login akun lain dan variasi huruf besar tidak menghapus blokir.
    $this->postJson(route('login.store'), [
        'email' => strtoupper($user->email),
        'password' => 'password',
    ])->assertTooManyRequests();
    $this->assertGuest();

    $this->withServerVariables(['REMOTE_ADDR' => '192.0.2.2'])
        ->post(route('login.store'), ['email' => $user->email, 'password' => 'password'])
        ->assertRedirect(route('dashboard', absolute: false));
    $this->post(route('logout'));
    $this->withServerVariables(['REMOTE_ADDR' => '127.0.0.1']);

    // Setelah 5 menit berlalu, login kembali bisa dilakukan
    $this->travel(5)->minutes();
    $this->travel(1)->seconds();

    $this->post(route('login.store'), [
        'email' => $user->email,
        'password' => 'password',
    ])->assertRedirect(route('dashboard', absolute: false));

    $this->assertAuthenticatedAs($user);
});

test('reopening login after another page or network restores the original deadline', function () {
    $this->freezeTime();
    $user = User::factory()->create();

    for ($i = 0; $i < 5; $i++) {
        $this->post(route('login.store'), [
            'email' => $user->email,
            'password' => 'wrong-password',
        ])->assertSessionHasErrors('email');
    }

    $this->get(route('login'))->assertInertia(fn ($page) => $page->where('lockoutSeconds', 300));
    $this->get(route('home'))->assertOk();
    $this->travel(60)->seconds();
    $this->get(route('login'))->assertInertia(fn ($page) => $page->where('lockoutSeconds', 240));

    $this->withServerVariables(['REMOTE_ADDR' => '192.0.2.2']);
    $this->get(route('login'))->assertInertia(fn ($page) => $page
        ->where('loginEmail', '')
        ->where('lockoutSeconds', 0)
    );

    $this->travel(30)->seconds();
    $this->withServerVariables(['REMOTE_ADDR' => '127.0.0.1']);
    $this->get(route('login'))->assertInertia(fn ($page) => $page
        ->where('loginEmail', $user->email)
        ->where('lockoutSeconds', 210)
    );

    $this->postJson(route('login.store'), ['email' => $user->email, 'password' => 'password'])
        ->assertTooManyRequests()
        ->assertJsonPath('retry_after', 210);
    $this->assertGuest();

    $this->travel(211)->seconds();
    $this->get(route('login'))->assertInertia(fn ($page) => $page
        ->where('loginEmail', '')
        ->where('lockoutSeconds', 0)
    );
});

test('a login lock follows the same account after its email changes', function () {
    $user = User::factory()->create();

    for ($i = 0; $i < 5; $i++) {
        $this->post(route('login.store'), [
            'email' => $user->email,
            'password' => 'wrong-password',
        ])->assertSessionHasErrors('email');
    }

    $user->update(['email' => 'updated@example.test']);
    $this->postJson(route('login.store'), [
        'email' => $user->email,
        'password' => 'password',
    ])->assertTooManyRequests();
    $this->assertGuest();
});

test('the shared IP login limit still caps bursts across different emails', function () {
    for ($i = 1; $i <= 30; $i++) {
        $this->postJson(route('login.store'), [
            'email' => "missing{$i}@example.com",
            'password' => 'wrong-password',
        ])->assertUnprocessable();
    }

    $this->postJson(route('login.store'), [
        'email' => 'another@example.com',
        'password' => 'wrong-password',
    ])->assertTooManyRequests();
});

test('seeded super admin and admin can login, access role-restricted routes, use remember me, and logout', function () {
    $this->seed(DatabaseSeeder::class);

    $superAdminPassword = (string) env('SEED_SUPER_ADMIN_PASSWORD');
    $adminPassword = (string) env('SEED_ADMIN_PASSWORD');

    // 1. Login Super Admin dengan Remember Me
    $loginSuper = $this->post(route('login.store'), [
        'email' => 'ketua@geliyat.or.id',
        'password' => $superAdminPassword,
        'remember' => 'on',
    ]);

    $this->assertAuthenticated();
    $loginSuper->assertRedirect(route('dashboard', absolute: false));
    $loginSuper->assertCookie(Auth::guard('web')->getRecallerName());

    $superAdmin = User::where('email', 'ketua@geliyat.or.id')->firstOrFail();
    expect($superAdmin->remember_token)->not->toBeNull();

    // Super Admin dapat mengakses dashboard, modul operasional, dan modul khusus Super Admin
    $this->get(route('dashboard'))->assertOk();
    $this->get(route('admin.anak-yatim'))->assertOk();
    $this->get(route('admin.donasi'))->assertOk();
    $this->get(route('admin.keuangan'))->assertOk();
    $this->get(route('admin.pengguna'))->assertOk();

    // Logout Super Admin
    $this->post(route('logout'))->assertRedirect(route('login'));
    $this->assertGuest();

    // 2. Login Admin Operasional dengan Remember Me
    $loginAdmin = $this->post(route('login.store'), [
        'email' => 'admin@geliyat.or.id',
        'password' => $adminPassword,
        'remember' => 'on',
    ]);

    $this->assertAuthenticated();
    $loginAdmin->assertRedirect(route('dashboard', absolute: false));
    $loginAdmin->assertCookie(Auth::guard('web')->getRecallerName());

    $admin = User::where('email', 'admin@geliyat.or.id')->firstOrFail();
    expect($admin->remember_token)->not->toBeNull();

    // Admin dapat mengakses dashboard dan modul operasional, tetapi ditolak (403) pada modul khusus Super Admin
    $this->get(route('dashboard'))->assertOk();
    $this->get(route('admin.anak-yatim'))->assertOk();
    $this->get(route('admin.donasi'))->assertOk();
    $this->get(route('admin.keuangan'))->assertForbidden();
    $this->get(route('admin.pengguna'))->assertForbidden();

    // Logout Admin
    $this->post(route('logout'))->assertRedirect(route('login'));
    $this->assertGuest();
});

test('seeded admin and super admin can request forgot password link', function () {
    Notification::fake();
    $this->seed(DatabaseSeeder::class);

    $superAdmin = User::where('email', 'ketua@geliyat.or.id')->firstOrFail();
    $admin = User::where('email', 'admin@geliyat.or.id')->firstOrFail();

    $this->post(route('password.email'), ['email' => $superAdmin->email])
        ->assertSessionHasNoErrors();
    Notification::assertSentTo($superAdmin, ResetPassword::class);

    $this->post(route('password.email'), ['email' => $admin->email])
        ->assertSessionHasNoErrors();
    Notification::assertSentTo($admin, ResetPassword::class);
});

test('public self-registration routes are disabled', function () {
    $this->get('/register')->assertNotFound();

    $this->post('/register', [
        'name' => 'Stranger',
        'email' => 'stranger@example.com',
        'password' => 'Password123!',
        'password_confirmation' => 'Password123!',
    ])->assertNotFound();
});

test('authenticated super admin can switch to admin account by submitting login form again', function () {
    $superAdmin = User::factory()->create([
        'role' => 'super_admin',
    ]);
    $admin = User::factory()->create([
        'role' => 'admin',
    ]);

    $response = $this->actingAs($superAdmin)->post(route('login.store'), [
        'email' => $admin->email,
        'password' => 'password',
    ]);

    $response->assertRedirect(route('dashboard', absolute: false));
    $this->assertAuthenticatedAs($admin);
    $this->get(route('admin.pengguna'))->assertForbidden();
});

test('authenticated user submitting invalid credentials on login form is logged out with validation error', function () {
    $superAdmin = User::factory()->create([
        'role' => 'super_admin',
    ]);
    $admin = User::factory()->create([
        'role' => 'admin',
    ]);

    $response = $this->actingAs($superAdmin)->post(route('login.store'), [
        'email' => $admin->email,
        'password' => 'wrong-password',
    ]);

    $response->assertSessionHasErrors('email');
    $this->assertGuest();
});

test('inactive users cannot login or access settings and two factor endpoints', function () {
    $inactiveUser = User::factory()->create([
        'role' => 'admin',
        'is_active' => false,
    ]);

    // 1. Login langsung ditolak sebelum sesi dibuat
    $this->post(route('login.store'), [
        'email' => $inactiveUser->email,
        'password' => 'password',
    ])->assertSessionHasErrors('email');
    $this->assertGuest();

    // 2. Sesi lama milik user yang baru dinonaktifkan langsung diputus di /settings/* & rute Fortify
    $this->actingAs($inactiveUser)
        ->get(route('profile.edit'))
        ->assertRedirect(route('login'));
    $this->assertGuest();

    $this->actingAs($inactiveUser)
        ->patch(route('profile.update'), [
            'name' => 'Nama Baru',
            'email' => $inactiveUser->email,
        ])
        ->assertRedirect(route('login'));
    $this->assertGuest();

    $this->actingAs($inactiveUser)
        ->delete(route('profile.destroy'), [
            'password' => 'password',
        ])
        ->assertRedirect(route('login'));
    expect(User::find($inactiveUser->id))->not->toBeNull();
    $this->assertGuest();

    $this->actingAs($inactiveUser)
        ->withSession(['auth.password_confirmed_at' => time()])
        ->post('/user/two-factor-authentication')
        ->assertRedirect(route('login'));
    $this->assertGuest();
});

test('public and auth routes include security headers, allowlisted appearance, and no served private storage route', function () {
    foreach ([route('home'), route('login')] as $url) {
        $this->get($url)
            ->assertOk()
            ->assertHeader('X-Frame-Options', 'SAMEORIGIN')
            ->assertHeader('X-Content-Type-Options', 'nosniff')
            ->assertHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    }

    $this->withUnencryptedCookie('appearance', "dark';alert(1);//")
        ->get(route('home'))
        ->assertOk()
        ->assertViewHas('appearance', 'system');

    $this->get('/storage/secret-doc.pdf')->assertNotFound();
    $this->put('/storage/secret-doc.pdf', ['file' => 'x'])->assertNotFound();
});
