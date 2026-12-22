<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Donasi;
use App\Services\Midtrans\MidtransException;
use App\Services\Midtrans\MidtransService;
use DomainException;
use Exception;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

class MidtransWebhookController extends Controller
{
    public function __construct(
        protected MidtransService $midtrans
    ) {}

    /**
     * Menangani HTTP Notification webhook dari Midtrans.
     * Memverifikasi SHA512 signature, memperbarui status donasi secara aman & idempoten.
     */
    public function handle(Request $request): JsonResponse
    {
        $payload = $request->all();

        Log::info('Midtrans Webhook Received', [
            'order_id' => $payload['order_id'] ?? null,
            'status' => $payload['transaction_status'] ?? null,
        ]);

        if (! $this->midtrans->verifySignature($payload)) {
            Log::warning('Midtrans Webhook: Invalid Signature', [
                'order_id' => isset($payload['order_id']) && is_scalar($payload['order_id']) ? (string) $payload['order_id'] : null,
                'status_code' => isset($payload['status_code']) && is_scalar($payload['status_code']) ? (string) $payload['status_code'] : null,
                'transaction_status' => isset($payload['transaction_status']) && is_scalar($payload['transaction_status']) ? (string) $payload['transaction_status'] : null,
                'ip' => $request->ip(),
            ]);

            return response()->json([
                'status' => 'error',
                'message' => 'Invalid signature key.',
            ], 401);
        }

        $orderId = (string) ($payload['order_id'] ?? '');
        $donasi = Donasi::where('kode_donasi', $orderId)->first();

        if (! $donasi) {
            if (in_array((string) ($payload['transaction_status'] ?? ''), ['expire', 'cancel'], true)) {
                return response()->json([
                    'status' => 'ignored',
                    'message' => 'Expired or cancelled donation has already been removed.',
                ]);
            }

            Log::warning("Midtrans Webhook: Donasi [{$orderId}] not found.");

            return response()->json([
                'status' => 'error',
                'message' => "Donasi with order ID {$orderId} not found.",
            ], 404);
        }

        try {
            $donasi->validateMidtransPayment($payload['gross_amount']);

            // Signature tidak mencakup transaction_status dan fraud_status.
            // Hanya hasil GET Status untuk order ini yang boleh mengubah donasi.
            if ($this->midtrans->reconcileDonation($donasi) === null) {
                throw new MidtransException('Status order Midtrans belum dapat dikonfirmasi.');
            }

            return response()->json([
                'status' => 'success',
                'message' => 'Notification processed successfully.',
            ]);
        } catch (MidtransException $e) {
            Log::warning('Midtrans Webhook: '.$e->getMessage(), ['order_id' => $orderId]);

            return response()->json([
                'status' => 'pending',
                'message' => 'Transaction status could not be confirmed.',
            ], 503);
        } catch (DomainException $e) {
            Log::warning('Midtrans Webhook Rejected: '.$e->getMessage(), [
                'order_id' => $orderId,
            ]);

            return response()->json([
                'status' => 'error',
                'message' => $e->getMessage(),
            ], 422);
        } catch (Exception $e) {
            Log::error('Midtrans Webhook Error: '.$e->getMessage(), [
                'order_id' => $orderId,
                'trace' => $e->getTraceAsString(),
            ]);

            return response()->json([
                'status' => 'error',
                'message' => 'Internal server error while processing webhook.',
            ], 500);
        }
    }
}
