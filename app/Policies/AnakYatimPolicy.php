<?php

namespace App\Policies;

use App\Models\AnakYatim;
use App\Models\User;

class AnakYatimPolicy
{
    /** Tolak akun nonaktif dan izinkan Super Admin aktif. */
    public function before(User $user, string $ability): ?bool
    {
        if (! $user->is_active) {
            return false;
        }

        if ($user->isSuperAdmin()) {
            return true;
        }

        return null;
    }

    public function viewAny(User $user): bool
    {
        return $user->role === 'admin';
    }

    public function view(User $user, AnakYatim $anakYatim): bool
    {
        return $this->viewAny($user);
    }

    public function create(User $user): bool
    {
        return $this->viewAny($user);
    }

    public function update(User $user, AnakYatim $anakYatim): bool
    {
        return $this->viewAny($user);
    }

    public function delete(User $user, AnakYatim $anakYatim): bool
    {
        return $this->viewAny($user);
    }

    public function attachBidang(User $user, AnakYatim $anakYatim, int $targetBidangId): bool
    {
        return $this->update($user, $anakYatim);
    }

    public function detachBidang(User $user, AnakYatim $anakYatim, int $targetBidangId): bool
    {
        return $this->update($user, $anakYatim);
    }

    public function viewSensitiveData(User $user, AnakYatim $anakYatim): bool
    {
        return $this->view($user, $anakYatim);
    }
}
