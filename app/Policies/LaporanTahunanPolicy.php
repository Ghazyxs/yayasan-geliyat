<?php

namespace App\Policies;

use App\Models\LaporanTahunan;
use App\Models\User;

class LaporanTahunanPolicy
{
    /**
     * Modul Laporan Tahunan bersifat eksklusif untuk Super Admin aktif.
     */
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
        return false;
    }

    public function view(User $user, LaporanTahunan $laporanTahunan): bool
    {
        return false;
    }

    public function create(User $user): bool
    {
        return false;
    }

    public function update(User $user, LaporanTahunan $laporanTahunan): bool
    {
        return false;
    }

    public function delete(User $user, LaporanTahunan $laporanTahunan): bool
    {
        return false;
    }
}
