<?php

use App\Models\Kegiatan;
use App\Models\User;

test('profile page is displayed', function () {
    $user = User::factory()->create();

    $response = $this
        ->actingAs($user)
        ->get(route('profile.edit'));

    $response->assertOk();
});

test('profile information can be updated', function () {
    $user = User::factory()->create();

    $response = $this
        ->actingAs($user)
        ->patch(route('profile.update'), [
            'name' => 'Test User',
            'email' => 'test@example.com',
            'current_password' => 'password',
        ]);

    $response
        ->assertSessionHasNoErrors()
        ->assertRedirect(route('profile.edit'));

    $user->refresh();

    expect($user->name)->toBe('Test User');
    expect($user->email)->toBe('test@example.com');
    expect($user->email_verified_at)->toBeNull();
});

test('changing email requires the correct current password', function (?string $password) {
    $user = User::factory()->create();

    $this->actingAs($user)->patch(route('profile.update'), [
        'name' => 'Test User',
        'email' => 'new@example.com',
        'current_password' => $password,
    ])->assertSessionHasErrors('current_password');

    expect($user->fresh()->email)->toBe($user->email);
})->with([null, 'wrong-password']);

test('email verification status is unchanged when the email address is unchanged', function () {
    $user = User::factory()->create();

    $response = $this
        ->actingAs($user)
        ->patch(route('profile.update'), [
            'name' => 'Test User',
            'email' => $user->email,
        ]);

    $response
        ->assertSessionHasNoErrors()
        ->assertRedirect(route('profile.edit'));

    expect($user->refresh()->email_verified_at)->not->toBeNull();
});

test('user can delete their account', function () {
    $user = User::factory()->create();

    $response = $this
        ->actingAs($user)
        ->delete(route('profile.destroy'), [
            'password' => 'password',
        ]);

    $response
        ->assertSessionHasNoErrors()
        ->assertRedirect(route('home'));

    $this->assertGuest();
    expect($user->fresh())->toBeNull();
});

test('correct password must be provided to delete account', function () {
    $user = User::factory()->create();

    $response = $this
        ->actingAs($user)
        ->from(route('profile.edit'))
        ->delete(route('profile.destroy'), [
            'password' => 'wrong-password',
        ]);

    $response
        ->assertSessionHasErrors('password')
        ->assertRedirect(route('profile.edit'));

    expect($user->fresh())->not->toBeNull();
});

test('sole active super admin cannot delete their own account', function () {
    $superAdmin = User::factory()->superAdmin()->create();
    User::factory()->superAdmin()->create(['is_active' => false]);

    $response = $this
        ->actingAs($superAdmin)
        ->from(route('profile.edit'))
        ->delete(route('profile.destroy'), [
            'password' => 'password',
        ]);

    $response
        ->assertSessionHasErrors('password')
        ->assertRedirect(route('profile.edit'));

    $this->assertAuthenticatedAs($superAdmin);
    expect($superAdmin->fresh())->not->toBeNull();
});

test('only the first of two active super admins can delete their account', function () {
    [$first, $last] = User::factory()->superAdmin()->count(2)->create();

    $this->actingAs($first)->delete(route('profile.destroy'), ['password' => 'password'])
        ->assertSessionHasNoErrors();
    expect($first->fresh())->toBeNull();

    $this->actingAs($last)->delete(route('profile.destroy'), ['password' => 'password'])
        ->assertSessionHasErrors('password');
    expect($last->fresh())->not->toBeNull();
});

test('user referenced by audit records cannot delete account or lose session with 500 error', function () {
    $admin = User::factory()->create();

    Kegiatan::create([
        'judul' => 'Kegiatan Referensi FK',
        'kategori' => 'Pendidikan',
        'deskripsi' => 'Deskripsi kegiatan.',
        'lokasi' => 'Bandung',
        'tanggal_kegiatan' => '2026-11-10',
        'created_by' => $admin->id,
    ]);

    $response = $this
        ->actingAs($admin)
        ->from(route('profile.edit'))
        ->delete(route('profile.destroy'), [
            'password' => 'password',
        ]);

    $response
        ->assertSessionHasErrors('password')
        ->assertRedirect(route('profile.edit'));

    $this->assertAuthenticatedAs($admin);
    expect($admin->fresh())->not->toBeNull();
});
