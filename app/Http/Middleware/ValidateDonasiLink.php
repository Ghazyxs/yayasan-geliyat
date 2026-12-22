<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Routing\Exceptions\InvalidSignatureException;
use Illuminate\Support\Facades\URL;
use Symfony\Component\HttpFoundation\Response;

class ValidateDonasiLink
{
    /**
     * Handle an incoming request.
     *
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        // Midtrans dapat menambahkan parameter ini setelah pembayaran.
        $invoice = $request->routeIs('donasi.invoice');
        $ignore = $invoice ? ['order_id', 'status_code', 'transaction_status', 'action'] : [];
        if (! URL::hasCorrectSignature($request, true, $ignore)) {
            throw new InvalidSignatureException;
        }

        // Laravel juga menerima tanda tangan lama tanpa waktu kedaluwarsa.
        $expires = $request->query('expires');
        if (is_string($expires) && ctype_digit($expires) && (int) $expires > 0 && URL::signatureHasNotExpired($request)) {
            return $next($request);
        }

        if (! $invoice || $request->expectsJson()) {
            throw new InvalidSignatureException;
        }

        // Link lama yang autentik hanya dapat meminta pengiriman ke email tersimpan.
        return response()->view('donasi-link', [
            'resendUrl' => URL::temporarySignedRoute('donasi.resend', now()->addMinutes(10), [
                'kode' => $request->route('kode'),
            ]),
        ], 403);
    }
}
