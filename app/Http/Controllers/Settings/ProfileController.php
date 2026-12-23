<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Http\Requests\Settings\ProfileDeleteRequest;
use App\Http\Requests\Settings\ProfileUpdateRequest;
use App\Models\User;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\QueryException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class ProfileController extends Controller
{
    /**
     * Show the user's profile settings page.
     */
    public function edit(Request $request): Response
    {
        return Inertia::render('settings/profile', [
            'mustVerifyEmail' => $request->user() instanceof MustVerifyEmail,
            'status' => $request->session()->get('status'),
        ]);
    }

    /**
     * Update the user's profile information.
     */
    public function update(ProfileUpdateRequest $request): RedirectResponse
    {
        $request->user()->fill($request->safe()->only(['name', 'email']));

        if ($request->user()->isDirty('email')) {
            $request->user()->email_verified_at = null;
        }

        $request->user()->save();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Profile updated.')]);

        return to_route('profile.edit');
    }

    /**
     * Delete the user's profile safely without leaving the system without a Super Admin
     * or crashing after logout when audit foreign keys reference this user.
     */
    public function destroy(ProfileDeleteRequest $request): RedirectResponse
    {
        $user = $request->user();

        try {
            DB::transaction(function () use ($user): void {
                if ($user->isSuperAdmin()) {
                    $activeSuperAdmins = User::query()
                        ->where('role', 'super_admin')
                        ->where('is_active', true)
                        ->orderBy('id')
                        ->lockForUpdate()
                        ->pluck('id');

                    if ($activeSuperAdmins->count() < 2) {
                        throw ValidationException::withMessages([
                            'password' => 'Akun Super Admin terakhir tidak dapat dihapus untuk menjaga akses administrasi yayasan.',
                        ]);
                    }
                }

                $user->delete();
            });
        } catch (QueryException) {
            return back()->withErrors([
                'password' => 'Akun tidak dapat dihapus karena masih terhubung dengan riwayat data operasional/audit yayasan.',
            ]);
        }

        // Kosongkan remember_token di instance memori agar SessionGuard::logout()
        // tidak memanggil cycleRememberToken()->save() pada model yang baru dihapus.
        $user->setRememberToken('');

        Auth::logout();

        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect('/');
    }
}
