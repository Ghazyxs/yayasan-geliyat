<?php

use App\Models\User;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Notification;
use Laravel\Fortify\Features;

beforeEach(function () {
    $this->skipUnlessFortifyHas(Features::resetPasswords());
});

test('reset password link screen can be rendered', function () {
    $response = $this->get(route('password.request'));

    $response->assertOk();
});

test('reset requests have the same response for registered, throttled and unknown addresses', function (bool $json) {
    Notification::fake();

    $user = User::factory()->create();

    $message = 'Jika email terdaftar, silakan cek kotak masuk untuk tautan reset password.';
    foreach ([$user->email, $user->email, 'unknown@example.com'] as $email) {
        if ($json) {
            $this->postJson(route('password.email'), ['email' => $email])
                ->assertOk()->assertExactJson(['message' => $message]);
        } else {
            $this->from(route('password.request'))->post(route('password.email'), ['email' => $email])
                ->assertRedirect(route('password.request'))->assertSessionHasNoErrors()->assertSessionHas('status', $message);
        }
    }

    Notification::assertSentTo($user, ResetPassword::class);
    Notification::assertCount(1);
})->with([true, false]);

test('reset password screen can be rendered', function () {
    Notification::fake();

    $user = User::factory()->create();

    $this->post(route('password.email'), ['email' => $user->email]);

    Notification::assertSentTo($user, ResetPassword::class, function ($notification) {
        $response = $this->get(route('password.reset', $notification->token));

        $response->assertOk();

        return true;
    });
});

test('password reset invalidates sessions from before the reset', function () {
    Notification::fake();

    $user = User::factory()->create();
    $this->post(route('login.store'), ['email' => $user->email, 'password' => 'password'])
        ->assertSessionHas('password_hash_web');
    $oldSession = session()->only([Auth::guard('web')->getName(), 'password_hash_web']);
    expect($oldSession)->toHaveCount(2);
    $this->post(route('logout'));

    $this->post(route('password.email'), ['email' => $user->email]);

    Notification::assertSentTo($user, ResetPassword::class, function ($notification) use ($user) {
        $response = $this->post(route('password.update'), [
            'token' => $notification->token,
            'email' => $user->email,
            'password' => 'new-password',
            'password_confirmation' => 'new-password',
        ]);

        $response
            ->assertSessionHasNoErrors()
            ->assertRedirect(route('login'));

        return true;
    });

    Auth::forgetGuards();
    $this->withSession($oldSession)->get(route('profile.edit'))
        ->assertRedirect(route('login'))->assertSessionMissing('password_hash_web');
    $this->assertGuest();
});

test('password cannot be reset with invalid token', function () {
    $user = User::factory()->create();

    $response = $this->post(route('password.update'), [
        'token' => 'invalid-token',
        'email' => $user->email,
        'password' => 'newpassword123',
        'password_confirmation' => 'newpassword123',
    ]);

    $response->assertSessionHasErrors('email');
});
