<?php

namespace App\Services\Midtrans;

use App\Models\Donasi;
use App\Support\DonasiLink;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * Klien Midtrans berbasis Laravel HTTP Client (tanpa SDK tambahan).
 *
 * - Snap API   : membuat Snap Token untuk donasi.
 * - Core API   : memeriksa status transaksi (server-to-server).
 * - Signature  : memverifikasi keaslian HTTP Notification (webhook).
 *
 * Server Key hanya dibaca dari config/env dan tidak pernah dikembalikan ke frontend.
 */
class MidtransService
{
    private const SNAP_SANDBOX = 'https://app.sandbox.midtrans.com';

    private const SNAP_PRODUCTION = 'https://app.midtrans.com';

    private const API_SANDBOX = 'https://api.sandbox.midtrans.com';

    private const API_PRODUCTION = 'https://api.midtrans.com';

    public function isConfigured(): bool
    {
        return filled($this->serverKey())
            && filled($this->clientKey())
            && filled($this->signatureSecretKey());
    }

    public function isProduction(): bool
    {
        return (bool) config('services.midtrans.is_production', false);
    }

    public function clientKey(): ?string
    {
        $key = config('services.midtrans.client_key');

        return is_string($key) && $key !== '' ? $key : null;
    }

    /** URL snap.js yang dimuat di browser (publik). */
    public function snapJsUrl(): string
    {
        return ($this->isProduction() ? self::SNAP_PRODUCTION : self::SNAP_SANDBOX).'/snap/snap.js';
    }

    public function expiryMinutes(): int
    {
        return max(15, (int) config('services.midtrans.expiry_minutes', 15));
    }

    /**
     * Minta Snap Token untuk donasi. Nominal (gross_amount) selalu diambil
     * dari database, bukan dari input frontend.
     *
     * @return array{token: string, redirect_url: string|null}
     *
     * @throws MidtransException
     */
    public function createSnapTransaction(Donasi $donasi): array
    {
        if (! $this->isConfigured()) {
            throw new MidtransException('Midtrans credentials (Server Key / Client Key / Signature Secret Key) belum dikonfigurasi.');
        }

        $payload = [
            'transaction_details' => [
                'order_id' => $donasi->kode_donasi,
                'gross_amount' => (int) $donasi->nominal,
            ],
            'item_details' => [[
                'id' => 'DONASI',
                'price' => (int) $donasi->nominal,
                'quantity' => 1,
                'name' => Str::limit("Donasi {$donasi->jenis_donasi} Yayasan Geliyat", 47, ''),
            ]],
            'customer_details' => array_filter([
                'first_name' => Str::limit($donasi->nama_donatur, 50, ''),
                'phone' => $donasi->no_whatsapp,
                'email' => $donasi->email_donatur,
            ]),
            'expiry' => [
                'unit' => 'minute',
                'duration' => $this->expiryMinutes(),
            ],
            'callbacks' => [
                'finish' => DonasiLink::issue($donasi)->invoiceUrl(),
            ],
        ];

        try {
            $response = $this->client()
                ->post($this->snapBaseUrl().'/snap/v1/transactions', $payload);
        } catch (ConnectionException $e) {
            throw new MidtransException('Tidak dapat terhubung ke Midtrans.', previous: $e);
        }

        $token = $response->json('token');
        $redirect = $response->json('redirect_url');
        if (! $response->successful() || ! is_string($token) || blank($token) || strlen($token) > 255) {
            // HTTP 400 juga bisa berarti order_id sudah dibayar. Hapus reservasi
            // anonim hanya saat autentikasi atau validasi input jelas ditolak.
            $error = $response->json('error_messages.0');
            $validationFailed = $response->status() === 400 && is_string($error)
                && Str::startsWith($error, ['transaction_details.gross_amount', 'customer_details.', 'item_details.']);
            if ($response->status() === 401 || $validationFailed) {
                $donasi->unconfirmedSnapOrder()->delete();
            }

            throw new MidtransException('Gagal membuat transaksi pembayaran.', $response->status());
        }

        return [
            'token' => $token,
            'redirect_url' => is_string($redirect) && strlen($redirect) <= 500 ? $redirect : null,
        ];
    }

    /**
     * Ambil status transaksi langsung dari Midtrans (server-to-server, terautentikasi
     * dengan Server Key). Mengembalikan null bila transaksi belum ada di Midtrans
     * (mis. donatur belum memilih metode pembayaran).
     *
     * @return array<string, mixed>|null
     *
     * @throws MidtransException
     */
    public function getTransactionStatus(string $orderId): ?array
    {
        try {
            $response = $this->client()
                ->get($this->apiBaseUrl().'/v2/'.rawurlencode($orderId).'/status');
        } catch (ConnectionException $e) {
            throw new MidtransException('Tidak dapat terhubung ke Midtrans.', previous: $e);
        }

        if (! $response->successful()) {
            throw new MidtransException('Gagal memeriksa status transaksi.', $response->status());
        }

        $data = $response->json();

        // Midtrans mengembalikan HTTP 200 dengan status_code "404" bila transaksi belum dibuat.
        if (in_array($data['status_code'] ?? null, ['404', 404], true)) {
            return null;
        }

        if (! is_array($data) || ! is_string($data['transaction_status'] ?? null) || $data['transaction_status'] === '') {
            throw new MidtransException('Respons status transaksi Midtrans tidak valid.');
        }

        return $data;
    }

    /**
     * Gunakan status yang diperoleh langsung dari Midtrans untuk order yang sama.
     */
    public function reconcileDonation(Donasi $donasi, bool $cancelUnusedSnap = false): ?Donasi
    {
        $payload = $this->getTransactionStatus($donasi->kode_donasi);

        if ($payload === null && $cancelUnusedSnap && $this->cancelUnusedSnapSession($donasi)) {
            $payload = $this->getTransactionStatus($donasi->kode_donasi);

            if ($payload === null) {
                return $this->deleteDonationWithClosedSnapSession($donasi);
            }
        }

        if ($payload === null || ($payload['order_id'] ?? null) !== $donasi->kode_donasi) {
            return null;
        }

        return Donasi::prosesNotifikasiMidtrans($payload);
    }

    private function cancelUnusedSnapSession(Donasi $donasi): bool
    {
        if (blank($donasi->snap_token) || filled($donasi->midtrans_transaction_id) || filled($donasi->midtrans_transaction_status)) {
            return false;
        }

        $response = $this->client()
            ->post($this->snapBaseUrl().'/snap/v1/transactions/'.rawurlencode($donasi->snap_token).'/cancel');

        return ($response->successful() && filled($response->json('canceled_at')))
            || ($response->clientError() && $response->json('error_messages.0') === 'token already canceled');
    }

    private function deleteDonationWithClosedSnapSession(Donasi $donasi): ?Donasi
    {
        return DB::transaction(function () use ($donasi): ?Donasi {
            $current = Donasi::query()->whereKey($donasi->getKey())->lockForUpdate()->first();

            if ($current === null
                || ! $current->isMidtrans()
                || $current->snap_token !== $donasi->snap_token
                || filled($current->midtrans_transaction_id)
                || filled($current->midtrans_transaction_status)
                || ! $current->bisaDihapusOtomatis()) {
                return null;
            }

            $buktiPath = $current->bukti_transfer;
            $current->delete();

            if (is_string($buktiPath) && $buktiPath !== '') {
                DB::afterCommit(fn () => Storage::disk('local')->delete($buktiPath));
            }

            return $current;
        });
    }

    /**
     * Verifikasi signature_key HTTP Notification:
     * SHA512(order_id + status_code + gross_amount + SignatureSecretKey).
     *
     * @param  array<string, mixed>  $payload
     */
    public function verifySignature(array $payload): bool
    {
        $signatureSecretKey = $this->signatureSecretKey();

        foreach (['order_id', 'status_code', 'gross_amount', 'signature_key'] as $field) {
            if (! isset($payload[$field]) || ! is_scalar($payload[$field])) {
                return false;
            }
        }

        if ($signatureSecretKey === null) {
            return false;
        }

        $expected = hash(
            'sha512',
            $payload['order_id'].$payload['status_code'].$payload['gross_amount'].$signatureSecretKey
        );

        return hash_equals($expected, (string) $payload['signature_key']);
    }

    private function client(): PendingRequest
    {
        return Http::withBasicAuth((string) $this->serverKey(), '')
            ->acceptJson()
            ->asJson()
            ->timeout(15);
    }

    private function serverKey(): ?string
    {
        $key = config('services.midtrans.server_key');

        return is_string($key) && $key !== '' ? $key : null;
    }

    private function signatureSecretKey(): ?string
    {
        $key = config('services.midtrans.signature_secret_key');

        return is_string($key) && trim($key) !== '' ? $key : null;
    }

    private function snapBaseUrl(): string
    {
        return $this->isProduction() ? self::SNAP_PRODUCTION : self::SNAP_SANDBOX;
    }

    private function apiBaseUrl(): string
    {
        return $this->isProduction() ? self::API_PRODUCTION : self::API_SANDBOX;
    }
}
