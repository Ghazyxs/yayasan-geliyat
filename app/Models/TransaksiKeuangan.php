<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Attributes\Table;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * Buku kas yayasan. Transaksi tidak pernah dihapus; pembatalan
 * dilakukan dengan status `void`. Seluruh agregasi saldo & grafik
 * WAJIB memakai scope `valid()`.
 *
 * @property int $id
 * @property string $kode_transaksi
 * @property string $tipe
 * @property string|null $sumber_dana
 * @property string $kategori
 * @property int $nominal
 * @property Carbon $tanggal_transaksi
 * @property int|null $donasi_id
 * @property string $status_transaksi
 * @property string $keterangan
 * @property string|null $bukti_nota
 * @property int $created_by
 */
#[Table('transaksi_keuangan')]
#[Fillable([
    'kode_transaksi',
    'tipe',
    'sumber_dana',
    'kategori',
    'nominal',
    'tanggal_transaksi',
    'donasi_id',
    'status_transaksi',
    'keterangan',
    'bukti_nota',
    'created_by',
])]
class TransaksiKeuangan extends Model
{
    public const TIPE_PEMASUKAN = 'pemasukan';

    public const TIPE_PENGELUARAN = 'pengeluaran';

    public const STATUS_VALID = 'valid';

    public const STATUS_VOID = 'void';

    public const SUMBER_DONASI = 'donasi';

    public const SUMBER_OPERASIONAL = 'operasional';

    protected function casts(): array
    {
        return [
            'nominal' => 'integer',
            'tanggal_transaksi' => 'date',
        ];
    }

    /** @return BelongsTo<Donasi, $this> */
    public function donasi(): BelongsTo
    {
        return $this->belongsTo(Donasi::class, 'donasi_id');
    }

    /** @return BelongsTo<User, $this> */
    public function pencatat(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    /** @param  Builder<TransaksiKeuangan>  $query */
    #[Scope]
    protected function valid(Builder $query): void
    {
        $query->where('status_transaksi', self::STATUS_VALID);
    }

    /** @param  Builder<TransaksiKeuangan>  $query */
    #[Scope]
    protected function pemasukan(Builder $query): void
    {
        $query->where('tipe', self::TIPE_PEMASUKAN);
    }

    /** @param  Builder<TransaksiKeuangan>  $query */
    #[Scope]
    protected function pengeluaran(Builder $query): void
    {
        $query->where('tipe', self::TIPE_PENGELUARAN);
    }

    /** @param  Builder<TransaksiKeuangan>  $query */
    #[Scope]
    protected function sumberOperasional(Builder $query): void
    {
        $query->whereNull('donasi_id')->where('sumber_dana', self::SUMBER_OPERASIONAL);
    }

    /** @param  Builder<TransaksiKeuangan>  $query */
    #[Scope]
    protected function belumTerklasifikasi(Builder $query): void
    {
        $query->whereNull('donasi_id')
            ->whereNull('sumber_dana');
    }

    /** Total donasi terverifikasi dan penerimaan donasi lama tanpa relasi. */
    public static function totalDonasiMasuk(): int
    {
        return Donasi::totalTerverifikasi() + (int) self::query()
            ->valid()
            ->pemasukan()
            ->whereNull('donasi_id')
            ->where('sumber_dana', self::SUMBER_DONASI)
            ->sum('nominal');
    }

    /** Total pengeluaran yang secara eksplisit menggunakan dana donasi. */
    public static function totalPengeluaranDonasi(): int
    {
        return (int) self::query()
            ->valid()
            ->pengeluaran()
            ->where('sumber_dana', self::SUMBER_DONASI)
            ->sum('nominal');
    }

    /** Saldo dana donasi amanah: donasi masuk valid - pengeluaran donasi valid. */
    public static function saldoDonasi(): int
    {
        return self::totalDonasiMasuk() - self::totalPengeluaranDonasi();
    }

    /** Total pemasukan kas operasional (non-donasi). */
    public static function totalPemasukanOperasional(): int
    {
        return (int) self::query()
            ->valid()
            ->pemasukan()
            ->sumberOperasional()
            ->sum('nominal');
    }

    /** Total pengeluaran operasional internal yayasan. */
    public static function totalPengeluaranOperasional(): int
    {
        return (int) self::query()
            ->valid()
            ->pengeluaran()
            ->sumberOperasional()
            ->sum('nominal');
    }

    /** Saldo kas operasional: pemasukan operasional - pengeluaran operasional. */
    public static function saldoOperasional(): int
    {
        return self::totalPemasukanOperasional() - self::totalPengeluaranOperasional();
    }

    /** Saldo kas konsolidasi (terklasifikasi): saldo donasi + saldo operasional. */
    public static function saldoKonsolidasi(): int
    {
        return self::saldoDonasi() + self::saldoOperasional();
    }

    /** Nominal transaksi valid non-donasi yang belum terklasifikasi sumber dananya (sumber_dana = NULL). */
    public static function totalBelumTerklasifikasi(): int
    {
        return (int) self::query()
            ->valid()
            ->whereNull('donasi_id')
            ->whereNull('sumber_dana')
            ->sum('nominal');
    }

    /**
     * Ringkasan terstruktur keuangan yayasan untuk dashboard Super Admin.
     *
     * @return array<string, array<string, int>>
     */
    public static function ringkasanKeuangan(): array
    {
        $row = self::query()
            ->valid()
            ->toBase()
            ->selectRaw(
                'COALESCE(SUM(CASE WHEN tipe = ? AND sumber_dana = ? AND donasi_id IS NULL THEN nominal ELSE 0 END), 0) as donasi_masuk,
                COALESCE(SUM(CASE WHEN tipe = ? AND sumber_dana = ? THEN nominal ELSE 0 END), 0) as donasi_keluar,
                COALESCE(SUM(CASE WHEN tipe = ? AND sumber_dana = ? AND donasi_id IS NULL THEN nominal ELSE 0 END), 0) as ops_masuk,
                COALESCE(SUM(CASE WHEN tipe = ? AND sumber_dana = ? AND donasi_id IS NULL THEN nominal ELSE 0 END), 0) as ops_keluar,
                COALESCE(SUM(CASE WHEN donasi_id IS NULL AND sumber_dana IS NULL THEN nominal ELSE 0 END), 0) as belum_terklasifikasi',
                [
                    self::TIPE_PEMASUKAN,
                    self::SUMBER_DONASI,
                    self::TIPE_PENGELUARAN,
                    self::SUMBER_DONASI,
                    self::TIPE_PEMASUKAN,
                    self::SUMBER_OPERASIONAL,
                    self::TIPE_PENGELUARAN,
                    self::SUMBER_OPERASIONAL,
                ]
            )
            ->first();

        $donasiMasuk = Donasi::totalTerverifikasi() + (int) ($row->donasi_masuk ?? 0);
        $donasiKeluar = (int) ($row->donasi_keluar ?? 0);
        $opsMasuk = (int) ($row->ops_masuk ?? 0);
        $opsKeluar = (int) ($row->ops_keluar ?? 0);
        $belumTerklasifikasi = (int) ($row->belum_terklasifikasi ?? 0);

        $saldoDonasi = $donasiMasuk - $donasiKeluar;
        $saldoOps = $opsMasuk - $opsKeluar;

        return [
            'donasi' => [
                'masuk' => $donasiMasuk,
                'keluar' => $donasiKeluar,
                'saldo' => $saldoDonasi,
            ],
            'operasional' => [
                'masuk' => $opsMasuk,
                'keluar' => $opsKeluar,
                'saldo' => $saldoOps,
            ],
            'konsolidasi' => [
                'total_pemasukan' => $donasiMasuk + $opsMasuk,
                'total_pengeluaran' => $donasiKeluar + $opsKeluar,
                'saldo_bersih' => $saldoDonasi + $saldoOps,
                'belum_terklasifikasi' => $belumTerklasifikasi,
            ],
        ];
    }

    /** Saldo kas bersih: pemasukan valid - pengeluaran valid. */
    public static function saldo(): int
    {
        $row = self::query()->sumberOperasional()
            ->valid()
            ->toBase()
            ->selectRaw(
                'COALESCE(SUM(CASE WHEN tipe = ? THEN nominal ELSE 0 END), 0) as pemasukan,
                COALESCE(SUM(CASE WHEN tipe = ? THEN nominal ELSE 0 END), 0) as pengeluaran',
                [self::TIPE_PEMASUKAN, self::TIPE_PENGELUARAN]
            )
            ->first();

        return (int) ($row->pemasukan ?? 0) - (int) ($row->pengeluaran ?? 0);
    }
}
