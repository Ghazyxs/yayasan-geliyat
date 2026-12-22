<?php

namespace App\Models;

use App\Mail\DonasiInvoiceMail;
use App\Mail\DonasiPendingMail;
use Carbon\CarbonInterface;
use DomainException;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Attributes\Table;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Throwable;

/**
 * @property int $id
 * @property string $kode_donasi
 * @property string $nama_donatur
 * @property string $jenis_donasi
 * @property int|null $anak_yatim_id
 * @property int|null $rekening_id
 * @property string|null $rekening_nama_bank
 * @property string|null $rekening_nomor
 * @property string|null $rekening_atas_nama
 * @property string $rekening_tujuan
 * @property int $nominal
 * @property int $nominal_refund
 * @property string $status_verifikasi
 * @property Carbon|null $verified_at
 * @property int|null $verified_by
 * @property string|null $no_whatsapp
 * @property string|null $email_donatur
 * @property string|null $metode_pembayaran
 * @property string|null $snap_token
 * @property string|null $snap_redirect_url
 * @property string|null $midtrans_transaction_id
 * @property string|null $midtrans_transaction_status
 * @property string|null $midtrans_payment_type
 * @property string|null $midtrans_fraud_status
 * @property array<string, mixed>|null $midtrans_payload
 * @property Carbon|null $paid_at
 * @property Carbon|null $payment_expires_at
 * @property Carbon|null $pending_email_sent_at
 * @property Carbon|null $invoice_sent_at
 */
#[Table('donasi')]
#[Fillable([
    'kode_donasi',
    'nama_donatur',
    'no_whatsapp',
    'jenis_donasi',
    'anak_yatim_id',
    'rekening_id',
    'rekening_nama_bank',
    'rekening_nomor',
    'rekening_atas_nama',
    'rekening_tujuan',
    'nominal',
    'nominal_refund',
    'pesan_doa',
    'bukti_transfer',
    'status_verifikasi',
    'verified_at',
    'verified_by',
    'catatan_verifikasi',
    'metode_pembayaran',
    'email_donatur',
    'snap_token',
    'snap_redirect_url',
    'midtrans_transaction_id',
    'midtrans_transaction_status',
    'midtrans_payment_type',
    'midtrans_fraud_status',
    'midtrans_payload',
    'midtrans_notified_at',
    'paid_at',
    'payment_expires_at',
    'pending_email_sent_at',
    'invoice_sent_at',
])]
class Donasi extends Model
{
    public const METODE_MIDTRANS = 'midtrans';

    public const METODE_MANUAL = 'manual';

    public const STATUS_MENUNGGU = 'menunggu';

    public const STATUS_TERVERIFIKASI = 'terverifikasi';

    public const STATUS_DITOLAK = 'ditolak';

    public const STATUS_DIBATALKAN = 'dibatalkan';

    public const STATUS_LIST = [
        self::STATUS_MENUNGGU,
        self::STATUS_TERVERIFIKASI,
        self::STATUS_DITOLAK,
        self::STATUS_DIBATALKAN,
    ];

    public const JENIS_DONASI_UMUM = 'Donasi Umum';

    public const JENIS_SANTUNAN_RUTIN = 'Santunan Rutin';

    public const JENIS_ORANG_TUA_ASUH = 'Orang Tua Asuh';

    public const JENIS_BIMBEL_SINAR = 'Bimbel Sinar';

    public const JENIS_ZAKAT = 'Zakat';

    public const JENIS_DONASI_LIST = [
        self::JENIS_DONASI_UMUM,
        self::JENIS_SANTUNAN_RUTIN,
        self::JENIS_ORANG_TUA_ASUH,
        self::JENIS_BIMBEL_SINAR,
        self::JENIS_ZAKAT,
    ];

    /**
     * Pilihan nominal donasi yang tersedia pada formulir publik.
     *
     * @var list<int>
     */
    public const NOMINAL_PILIHAN_PUBLIK = [
        5000,
        10000,
        15000,
        20000,
        25000,
        50000,
        100000,
    ];

    public const REKENING_DEFAULT_PUBLIK = 'Pembayaran Digital';

    /**
     * Buat kode donasi unik berformat DON-YYYYMMDD-XXXXXX.
     */
    public static function generateKodeDonasi(): string
    {
        do {
            $kode = sprintf('DON-%s-%s', now()->format('Ymd'), strtoupper(Str::random(6)));
        } while (self::query()->where('kode_donasi', $kode)->exists());

        return $kode;
    }

    /**
     * Terapkan snapshot rekening yayasan ke atribut donasi secara permanen.
     *
     * @param  array<string, mixed>  $attributes
     */
    public static function terapkanSnapshotRekening(array &$attributes, ?RekeningYayasan $rekening = null): void
    {
        if ($rekening !== null) {
            $attributes['rekening_id'] = $rekening->id;
            $attributes['rekening_nama_bank'] = $rekening->nama_bank;
            $attributes['rekening_nomor'] = $rekening->nomor_rekening;
            $attributes['rekening_atas_nama'] = $rekening->atas_nama;
            $attributes['rekening_tujuan'] = "{$rekening->nama_bank} - {$rekening->nomor_rekening}";
        }
    }

    protected function casts(): array
    {
        return [
            'nominal' => 'integer',
            'nominal_refund' => 'integer',
            'rekening_id' => 'integer',
            'verified_at' => 'datetime',
            'midtrans_payload' => 'array',
            'midtrans_notified_at' => 'datetime',
            'paid_at' => 'datetime',
            'payment_expires_at' => 'datetime',
            'pending_email_sent_at' => 'datetime',
            'invoice_sent_at' => 'datetime',
        ];
    }

    public function isMidtrans(): bool
    {
        return $this->metode_pembayaran === self::METODE_MIDTRANS;
    }

    /** @param  Builder<Donasi>  $query */
    #[Scope]
    protected function withoutSnapConfirmation(Builder $query): void
    {
        $query->where('metode_pembayaran', self::METODE_MIDTRANS)
            ->whereNull('snap_token')
            ->whereNull('midtrans_notified_at')
            ->whereNull('midtrans_transaction_id')
            ->whereNull('midtrans_transaction_status')
            ->whereNull('paid_at')
            ->whereNull('verified_at')
            ->doesntHave('transaksi');
    }

    /** @return Builder<Donasi> */
    public function unconfirmedSnapOrder(): Builder
    {
        return self::query()->whereKey($this->getKey())
            ->withoutSnapConfirmation()
            ->where('status_verifikasi', self::STATUS_DITOLAK)
            ->whereNull('bukti_transfer')
            ->whereNull('email_donatur')
            ->whereNull('no_whatsapp');
    }

    public function effectiveExpiresAt(): ?CarbonInterface
    {
        $rawExpiry = is_array($this->midtrans_payload) ? ($this->midtrans_payload['expiry_time'] ?? null) : null;

        if (is_string($rawExpiry) && trim($rawExpiry) !== '') {
            try {
                return Carbon::parse($rawExpiry, 'Asia/Jakarta')->timezone(config('app.timezone'));
            } catch (Throwable) {
                // Abaikan waktu yang tidak valid dari penyedia pembayaran.
            }
        }

        return $this->isMidtrans() ? null : $this->payment_expires_at;
    }

    public function isPaymentExpired(): bool
    {
        if ($this->status_verifikasi !== self::STATUS_MENUNGGU) {
            return false;
        }

        return $this->effectiveExpiresAt()?->isPast() === true;
    }

    /**
     * Tentukan apakah donasi belum dibayar aman untuk dihapus otomatis saat kedaluwarsa.
     */
    public function bisaDihapusOtomatis(): bool
    {
        return $this->status_verifikasi === self::STATUS_MENUNGGU
            && $this->paid_at === null
            && $this->verified_at === null
            && ! $this->transaksi()->exists();
    }

    public function formatPaymentMethodLabel(): string
    {
        if (! $this->isMidtrans()) {
            return $this->rekening_tujuan ?: self::REKENING_DEFAULT_PUBLIK;
        }

        return match (strtolower((string) $this->midtrans_payment_type)) {
            'qris' => 'QRIS',
            'bank_transfer', 'permata_va' => 'Transfer Bank (Virtual Account)',
            'echannel' => 'Mandiri Bill / Virtual Account',
            'gopay' => 'GoPay',
            'shopeepay' => 'ShopeePay',
            'cstore' => 'Minimarket',
            'credit_card' => 'Kartu Kredit / Debit',
            default => $this->midtrans_payment_type
                ? strtoupper(str_replace('_', ' ', (string) $this->midtrans_payment_type))
                : 'Pembayaran Digital (Midtrans)',
        };
    }

    /**
     * Kirim email informasi transaksi pending & link lanjutan pembayaran tepat satu kali.
     */
    public function kirimEmailPendingJikaPerlu(): void
    {
        if (! filled($this->email_donatur)) {
            return;
        }

        $claimed = self::query()
            ->whereKey($this->id)
            ->where('status_verifikasi', self::STATUS_MENUNGGU)
            ->whereNotNull('snap_token')
            ->whereNull('pending_email_sent_at')
            ->update(['pending_email_sent_at' => now()]);

        if ($claimed === 0) {
            return;
        }

        try {
            Mail::to($this->email_donatur)->send(new DonasiPendingMail($this->fresh()));
        } catch (Throwable $e) {
            self::query()->whereKey($this->id)->update(['pending_email_sent_at' => null]);
            Log::warning('Gagal mengirim email pending donasi: '.$e->getMessage(), [
                'kode_donasi' => $this->kode_donasi,
            ]);
        }
    }

    /**
     * Kirim email bukti invoice resmi donasi tepat satu kali (idempoten).
     */
    public function kirimEmailInvoiceJikaPerlu(): void
    {
        if (! filled($this->email_donatur)) {
            return;
        }

        $claimed = self::query()
            ->whereKey($this->id)
            ->whereNull('invoice_sent_at')
            ->update(['invoice_sent_at' => now()]);

        if ($claimed === 0) {
            return;
        }

        try {
            Mail::to($this->email_donatur)->send(new DonasiInvoiceMail($this->fresh()));
        } catch (Throwable $e) {
            self::query()->whereKey($this->id)->update(['invoice_sent_at' => null]);
            Log::warning('Gagal mengirim email invoice donasi: '.$e->getMessage(), [
                'kode_donasi' => $this->kode_donasi,
            ]);
        }
    }

    /** @return BelongsTo<RekeningYayasan, $this> */
    public function rekening(): BelongsTo
    {
        return $this->belongsTo(RekeningYayasan::class, 'rekening_id');
    }

    /** @return BelongsTo<AnakYatim, $this> */
    public function anakYatim(): BelongsTo
    {
        return $this->belongsTo(AnakYatim::class, 'anak_yatim_id');
    }

    /** @return BelongsTo<User, $this> */
    public function verifikator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'verified_by');
    }

    /** @return HasOne<TransaksiKeuangan, $this> */
    public function transaksi(): HasOne
    {
        return $this->hasOne(TransaksiKeuangan::class, 'donasi_id');
    }

    /**
     * Data operasional tersedia lintas bidang untuk akun yang berwenang.
     *
     * @param  Builder<Donasi>  $query
     */
    #[Scope]
    protected function visibleTo(Builder $query, User $user): void
    {
        if (Gate::forUser($user)->denies('viewAny', self::class)) {
            $query->whereRaw('1 = 0');
        }
    }

    public function nominalBersih(): int
    {
        return $this->nominal - $this->nominal_refund;
    }

    /**
     * Total bersih donasi terverifikasi setelah pengembalian dana.
     * Donasi menunggu, ditolak, dan dibatalkan TIDAK dihitung.
     */
    public static function totalTerverifikasi(?User $user = null): int
    {
        $query = self::query()->where('status_verifikasi', self::STATUS_TERVERIFIKASI);

        if ($user !== null) {
            $query->visibleTo($user);
        }

        return (int) $query->sum(DB::raw('nominal - nominal_refund'));
    }

    /**
     * Verifikasi donasi dan simpan catatan pemeriksa.
     *
     * @throws DomainException
     */
    public static function verifikasi(int $donasiId, User $verifikator, ?string $catatan = null): self
    {
        return DB::transaction(function () use ($donasiId, $verifikator, $catatan) {
            /** @var self $donasi */
            $donasi = self::query()->whereKey($donasiId)->lockForUpdate()->firstOrFail();

            if ($donasi->isMidtrans()) {
                throw new DomainException('Status pembayaran donasi ini dikelola oleh Midtrans.');
            }

            if ($donasi->status_verifikasi !== self::STATUS_MENUNGGU) {
                throw new DomainException('Hanya donasi berstatus menunggu yang dapat diverifikasi.');
            }

            $updateData = [
                'status_verifikasi' => self::STATUS_TERVERIFIKASI,
                'verified_at' => now(),
                'verified_by' => $verifikator->id,
            ];

            if ($catatan !== null && trim($catatan) !== '') {
                $updateData['catatan_verifikasi'] = trim($catatan);
            }

            $donasi->update($updateData);

            return $donasi->refresh();
        });
    }

    /**
     * Batalkan donasi yang sudah terverifikasi.
     * Transaksi pemasukan TIDAK dihapus, melainkan di-void sehingga
     * saldo & grafik (yang hanya menghitung status `valid`) tetap benar
     * dan jejak audit tetap utuh.
     *
     * @throws DomainException
     */
    public static function batalkan(int $donasiId, User $pengguna, string $alasan): self
    {
        return DB::transaction(function () use ($donasiId, $pengguna, $alasan) {
            /** @var self $donasi */
            $donasi = self::query()->whereKey($donasiId)->lockForUpdate()->firstOrFail();

            if ($donasi->isMidtrans()) {
                throw new DomainException('Status pembayaran donasi ini dikelola oleh Midtrans.');
            }

            if ($donasi->status_verifikasi !== self::STATUS_TERVERIFIKASI) {
                throw new DomainException('Hanya donasi terverifikasi yang dapat dibatalkan.');
            }

            $donasi->update([
                'status_verifikasi' => self::STATUS_DIBATALKAN,
                'catatan_verifikasi' => "Dibatalkan oleh {$pengguna->name}: {$alasan}",
            ]);

            $transaksi = TransaksiKeuangan::query()
                ->where('donasi_id', $donasi->id)
                ->lockForUpdate()
                ->first();

            if ($transaksi !== null && $transaksi->status_transaksi === TransaksiKeuangan::STATUS_VALID) {
                $transaksi->update([
                    'status_transaksi' => TransaksiKeuangan::STATUS_VOID,
                    'keterangan' => $transaksi->keterangan." [VOID: {$alasan}]",
                ]);
            }

            return $donasi->refresh();
        });
    }

    public function validateMidtransPayment(mixed $grossAmount): void
    {
        if (! $this->isMidtrans()) {
            throw new DomainException('Donasi ini tidak menggunakan Midtrans.');
        }

        // Nominal rupiah harus sama persis, tanpa pembulatan pecahan.
        $nominal = $this->nominal;
        if (! in_array($grossAmount, [$nominal, (string) $nominal, $nominal.'.0', $nominal.'.00'], true)) {
            Log::alert('Nominal Midtrans tidak cocok dengan donasi.', ['kode_donasi' => $this->kode_donasi]);

            throw new DomainException('Nominal pembayaran Midtrans tidak sesuai dengan nominal donasi.');
        }
    }

    private function parseRefundAmount(mixed $amount): int
    {
        if ((! is_string($amount) && ! is_int($amount))
            || ! preg_match('/\A[1-9][0-9]*(?:\.0{1,2})?\z/', (string) $amount)
            || (int) $amount > $this->nominal) {
            throw new DomainException('Nominal pengembalian dana Midtrans tidak valid.');
        }

        return (int) $amount;
    }

    /**
     * GET Status mengirim total kumulatif. Jika tersedia, periksa konfirmasi bank per refund.
     *
     * @param  array<string, mixed>  $payload
     */
    private function confirmedRefundAmount(array $payload): int
    {
        if ($payload['transaction_status'] === 'chargeback') {
            return $this->nominal;
        }

        $full = $payload['transaction_status'] === 'refund';
        $total = $full && ! array_key_exists('refund_amount', $payload)
            ? $this->nominal
            : $this->parseRefundAmount($payload['refund_amount'] ?? null);

        if ($full !== ($total === $this->nominal)) {
            throw new DomainException('Total pengembalian dana tidak sesuai dengan status Midtrans.');
        }

        if (! array_key_exists('refunds', $payload)) {
            return $total;
        }

        if (! is_array($payload['refunds']) || ! array_is_list($payload['refunds'])) {
            throw new DomainException('Rincian pengembalian dana Midtrans tidak valid.');
        }

        $confirmed = 0;
        $sum = 0;
        foreach ($payload['refunds'] as $refund) {
            $amount = $this->parseRefundAmount($refund['refund_amount'] ?? null);
            $sum += $amount;
            if (is_string($refund['bank_confirmed_at'] ?? null) && filled($refund['bank_confirmed_at'])) {
                $confirmed += $amount;
            }
        }

        if ($sum !== $total) {
            throw new DomainException('Rincian pengembalian dana tidak sesuai dengan total Midtrans.');
        }

        return $confirmed;
    }

    /**
     * Proses status transaksi dari GET Status Midtrans.
     * Simpan status pembayaran dan kirim invoice setelah pembayaran lunas.
     *
     * @param  array<string, mixed>  $payload
     *
     * @throws DomainException
     */
    public static function prosesNotifikasiMidtrans(array $payload): self
    {
        $orderId = (string) ($payload['order_id'] ?? '');
        $transactionStatus = (string) ($payload['transaction_status'] ?? '');
        $fraudStatus = (string) ($payload['fraud_status'] ?? '');
        $paymentType = (string) ($payload['payment_type'] ?? '');
        $transactionId = (string) ($payload['transaction_id'] ?? '');

        $donasi = DB::transaction(function () use ($orderId, $transactionStatus, $fraudStatus, $paymentType, $transactionId, $payload) {
            /** @var self $donasi */
            $donasi = self::query()->where('kode_donasi', $orderId)->lockForUpdate()->firstOrFail();
            $donasi->validateMidtransPayment($payload['gross_amount'] ?? null);

            $isPaid = in_array($transactionStatus, ['settlement', 'capture'], true);
            if ($isPaid) {
                $successCode = in_array($payload['status_code'] ?? null, ['200', 200], true);
                $requiresFraudCheck = $transactionStatus === 'capture' || array_key_exists('fraud_status', $payload);

                if (! $successCode || ($requiresFraudCheck && $fraudStatus !== 'accept')) {
                    throw new DomainException('Status pembayaran Midtrans belum memenuhi syarat verifikasi.');
                }
            }

            // Notifikasi berikutnya dapat tidak menyertakan batas waktu yang sudah diketahui.
            if (! filled($payload['expiry_time'] ?? null) && $donasi->effectiveExpiresAt() !== null) {
                $payload['expiry_time'] = $donasi->midtrans_payload['expiry_time'];
            }

            $commonUpdates = [
                'midtrans_transaction_id' => $transactionId ?: $donasi->midtrans_transaction_id,
                'midtrans_transaction_status' => $transactionStatus,
                'midtrans_payment_type' => $paymentType ?: $donasi->midtrans_payment_type,
                'midtrans_fraud_status' => $fraudStatus ?: $donasi->midtrans_fraud_status,
                'midtrans_payload' => $payload,
                'midtrans_notified_at' => now(),
            ];

            $isRefund = in_array($transactionStatus, ['refund', 'partial_refund', 'chargeback'], true);
            if (($donasi->status_verifikasi === self::STATUS_DIBATALKAN && $donasi->verified_at !== null)
                || ($donasi->nominal_refund > 0 && ! $isRefund)) {
                // Respons lama tidak boleh menimpa pembatalan atau pengembalian yang sudah tercatat.
                return $donasi;
            }

            if ($isRefund) {
                $refund = $donasi->confirmedRefundAmount($payload);
                if ($refund <= $donasi->nominal_refund) {
                    return $donasi;
                }

                $commonUpdates['nominal_refund'] = $refund;
                if ($refund === $donasi->nominal) {
                    $commonUpdates['status_verifikasi'] = self::STATUS_DIBATALKAN;
                    $commonUpdates['catatan_verifikasi'] = "Pembayaran Midtrans dibatalkan ({$transactionStatus}).";
                } elseif ($donasi->status_verifikasi === self::STATUS_TERVERIFIKASI) {
                    $commonUpdates['catatan_verifikasi'] = 'Pengembalian sebagian melalui Midtrans sebesar Rp '.number_format($refund, 0, ',', '.').'.';
                } else {
                    throw new DomainException('Pembayaran awal belum terverifikasi. Periksa transaksi Midtrans.');
                }

                $donasi->update($commonUpdates);

                return $donasi->refresh();
            }

            if ($isPaid) {
                // Idempoten: Jika sudah terverifikasi, perbarui metadata notifikasi tanpa mengubah tanggal verifikasi
                if ($donasi->status_verifikasi !== self::STATUS_TERVERIFIKASI) {
                    $commonUpdates['status_verifikasi'] = self::STATUS_TERVERIFIKASI;
                    $commonUpdates['verified_at'] = now();
                    $commonUpdates['paid_at'] = now();
                    $commonUpdates['catatan_verifikasi'] = "Pembayaran Midtrans berhasil ({$paymentType})";
                }

                $donasi->update($commonUpdates);

                return $donasi->refresh();
            }

            // 2. Pending: Menunggu pembayaran oleh donatur
            if ($transactionStatus === 'pending') {
                if ($donasi->status_verifikasi === self::STATUS_MENUNGGU
                    || ($donasi->status_verifikasi === self::STATUS_DITOLAK && $donasi->unconfirmedSnapOrder()->exists())) {
                    $commonUpdates['status_verifikasi'] = self::STATUS_MENUNGGU;
                    $commonUpdates['payment_expires_at'] = $donasi->payment_expires_at ?? now();
                    $commonUpdates['catatan_verifikasi'] = "Menunggu pembayaran ({$paymentType})";
                    $donasi->update($commonUpdates);
                } else {
                    $donasi->update([
                        'midtrans_transaction_id' => $commonUpdates['midtrans_transaction_id'],
                        'midtrans_transaction_status' => $transactionStatus,
                        'midtrans_payload' => $payload,
                        'midtrans_notified_at' => now(),
                    ]);
                }

                return $donasi->refresh();
            }

            // 3. Expire / Cancel: Kedaluwarsa atau Dibatalkan
            if ($transactionStatus === 'expire' || $transactionStatus === 'cancel') {
                if ($transactionStatus === 'expire' && $donasi->bisaDihapusOtomatis()) {
                    $buktiPath = $donasi->bukti_transfer;
                    $commonUpdates['status_verifikasi'] = self::STATUS_DIBATALKAN;
                    $commonUpdates['catatan_verifikasi'] = 'Waktu pembayaran Midtrans kedaluwarsa.';
                    $donasi->fill($commonUpdates);
                    $donasi->delete();

                    if (is_string($buktiPath) && $buktiPath !== '') {
                        DB::afterCommit(fn () => Storage::disk('local')->delete($buktiPath));
                    }

                    return $donasi;
                }

                if ($donasi->status_verifikasi !== self::STATUS_TERVERIFIKASI) {
                    $commonUpdates['status_verifikasi'] = self::STATUS_DIBATALKAN;
                    $commonUpdates['catatan_verifikasi'] = $transactionStatus === 'expire'
                        ? 'Waktu pembayaran Midtrans kedaluwarsa.'
                        : 'Pembayaran Midtrans dibatalkan.';
                }
                $donasi->update($commonUpdates);

                return $donasi->refresh();
            }

            // 4. Deny: Ditolak oleh payment provider / fraud detection
            if ($transactionStatus === 'deny') {
                if ($donasi->status_verifikasi !== self::STATUS_TERVERIFIKASI) {
                    $commonUpdates['status_verifikasi'] = self::STATUS_DITOLAK;
                    $commonUpdates['catatan_verifikasi'] = 'Pembayaran ditolak oleh Midtrans.';
                }
                $donasi->update($commonUpdates);

                return $donasi->refresh();
            }

            // Fallback status lainnya
            $donasi->update($commonUpdates);

            return $donasi->refresh();
        });

        if (! $donasi->exists) {
            return $donasi;
        }

        if ($donasi->status_verifikasi === self::STATUS_TERVERIFIKASI && $donasi->nominal_refund === 0) {
            $donasi->kirimEmailInvoiceJikaPerlu();
        }

        return $donasi->fresh();
    }
}
