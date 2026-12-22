<?php

namespace App\Support;

use App\Models\Donasi;
use Carbon\CarbonImmutable;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\URL;

final readonly class DonasiLink
{
    private function __construct(
        private string $kode,
        public CarbonImmutable $expiresAt,
    ) {}

    public static function issue(Donasi $donasi): self
    {
        $expiresAt = $donasi->status_verifikasi === Donasi::STATUS_TERVERIFIKASI
            ? CarbonImmutable::now()->addDays(7)
            : CarbonImmutable::now()->addHours(24);

        return new self($donasi->kode_donasi, $expiresAt);
    }

    /** Link turunan mewarisi tenggat yang sudah diperiksa oleh ValidateDonasiLink. */
    public static function fromRequest(Request $request): self
    {
        return new self(
            (string) $request->route('kode'),
            CarbonImmutable::createFromTimestamp((int) $request->query('expires')),
        );
    }

    public function invoiceUrl(): string
    {
        return URL::temporarySignedRoute('donasi.invoice', $this->expiresAt, ['kode' => $this->kode]);
    }

    public function statusUrl(): string
    {
        return URL::temporarySignedRoute('donasi.status', $this->expiresAt, ['kode' => $this->kode]);
    }

    public function deadlineLabel(): string
    {
        return $this->expiresAt->timezone('Asia/Jakarta')->translatedFormat('d M Y, H:i').' WIB';
    }
}
