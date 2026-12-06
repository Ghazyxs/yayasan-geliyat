<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Table;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * Model Arsip Dokumen Laporan Tahunan Yayasan Geliyat (berbasis unggahan PDF).
 *
 * @property int $id
 * @property int $tahun
 * @property string $judul
 * @property string|null $ringkasan
 * @property Carbon|null $tanggal_penerbitan
 * @property string|null $file_path
 * @property string|null $file_name
 * @property int|null $file_size
 * @property bool $is_published
 * @property int|null $created_by
 */
#[Table('laporan_tahunan')]
#[Fillable([
    'tahun',
    'judul',
    'ringkasan',
    'tanggal_penerbitan',
    'file_path',
    'file_name',
    'file_size',
    'is_published',
    'created_by',
])]
class LaporanTahunan extends Model
{
    protected function casts(): array
    {
        return [
            'tahun' => 'integer',
            'tanggal_penerbitan' => 'date',
            'file_size' => 'integer',
            'is_published' => 'boolean',
        ];
    }

    /** @return BelongsTo<User, $this> */
    public function pembuat(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    /**
     * Format ukuran file agar mudah dibaca (KB / MB).
     */
    public function getFormattedFileSizeAttribute(): ?string
    {
        if (! $this->file_size || $this->file_size <= 0) {
            return null;
        }

        if ($this->file_size >= 1024 * 1024) {
            return number_format($this->file_size / (1024 * 1024), 2, ',', '.').' MB';
        }

        return number_format($this->file_size / 1024, 0, ',', '.').' KB';
    }
}
