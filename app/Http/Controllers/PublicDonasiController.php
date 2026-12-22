<?php

namespace App\Http\Controllers;

use App\Http\Requests\Donasi\StorePublicDonasiRequest;
use App\Mail\DonasiLinkMail;
use App\Models\Donasi;
use App\Models\RekeningYayasan;
use App\Services\Midtrans\MidtransException;
use App\Services\Midtrans\MidtransService;
use App\Support\DonasiLink;
use Exception;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

class PublicDonasiController extends Controller
{
    /**
     * Tampilkan halaman donasi publik dengan pilihan nominal yang tersedia dan konfigurasi Midtrans publik.
     */
    public function index(Request $request, MidtransService $midtrans): Response
    {
        return Inertia::render('public/donasi', [
            'nominalOptions' => Donasi::NOMINAL_PILIHAN_PUBLIK,
            'donasiSubmitted' => $request->session()->get('donasi_submitted'),
            'midtransClientKey' => $midtrans->clientKey(),
            'midtransSnapJsUrl' => $midtrans->snapJsUrl(),
        ]);
    }

    /**
     * Simpan pengajuan donasi baru dari donatur publik dan buat token Midtrans Snap.
     */
    public function store(StorePublicDonasiRequest $request, MidtransService $midtrans): RedirectResponse|JsonResponse
    {
        $validated = $request->validated();

        if (! $midtrans->isConfigured()) {
            return $this->snapFailure($request, 503);
        }

        $jenisDonasi = ! empty($validated['jenis_donasi'])
            ? $validated['jenis_donasi']
            : Donasi::JENIS_DONASI_UMUM;

        $rekeningTujuan = ! empty($validated['rekening_tujuan'])
            ? trim($validated['rekening_tujuan'])
            : Donasi::REKENING_DEFAULT_PUBLIK;

        $rekening = null;
        if (! empty($validated['rekening_id'])) {
            $rekening = RekeningYayasan::query()->find((int) $validated['rekening_id']);
        } elseif (! empty($validated['rekening_tujuan'])) {
            $rekening = RekeningYayasan::where(function ($query) use ($validated) {
                $query->whereRaw("CONCAT(nama_bank, ' - ', nomor_rekening) = ?", [trim($validated['rekening_tujuan'])])
                    ->orWhere('nomor_rekening', trim($validated['rekening_tujuan']));
            })->first();
        }

        // Pesan kode unik sebelum memanggil Snap. Jika koneksi terputus, webhook
        // tetap bisa mencocokkan order tanpa menyimpan identitas atau berkas donatur.
        $donasi = Donasi::create([
            'kode_donasi' => Donasi::generateKodeDonasi(),
            'nama_donatur' => 'Hamba Allah',
            'jenis_donasi' => $jenisDonasi,
            'rekening_tujuan' => Donasi::REKENING_DEFAULT_PUBLIK,
            'nominal' => (int) $validated['nominal'],
            'metode_pembayaran' => Donasi::METODE_MIDTRANS,
            'status_verifikasi' => Donasi::STATUS_DITOLAK,
            'catatan_verifikasi' => 'Pembuatan sesi Snap belum terkonfirmasi.',
            'payment_expires_at' => now()->addMinutes($midtrans->expiryMinutes()),
        ]);

        $attributes = [
            'nama_donatur' => trim($validated['nama_donatur']),
            'no_whatsapp' => $validated['no_whatsapp'] ?? null,
            'email_donatur' => $validated['email'] ?? null,
            'pesan_doa' => $validated['pesan_doa'] ?? null,
            'rekening_tujuan' => $rekeningTujuan,
        ];
        Donasi::terapkanSnapshotRekening($attributes, $rekening);

        try {
            $snap = $midtrans->createSnapTransaction($donasi->fill($attributes));
        } catch (MidtransException $e) {
            Log::warning('Pembuatan sesi Snap gagal.', [
                'kode_donasi' => $donasi->kode_donasi,
                'status' => $e->getCode(),
            ]);

            return $this->snapFailure($request, 502);
        }

        $buktiPath = null;
        try {
            if ($request->hasFile('bukti_transfer')) {
                $buktiPath = $request->file('bukti_transfer')->store('bukti-transfer/'.now()->format('Y/m'), 'local');
                if ($buktiPath === false) {
                    return $this->snapFailure($request, 503);
                }
            }

            // Jangan timpa status jika webhook sudah memproses pembayaran.
            $saved = $donasi->unconfirmedSnapOrder()->update($attributes + [
                'snap_token' => $snap['token'],
                'snap_redirect_url' => $snap['redirect_url'],
                'bukti_transfer' => $buktiPath,
                'status_verifikasi' => Donasi::STATUS_MENUNGGU,
                'catatan_verifikasi' => null,
            ]);
        } catch (Exception $e) {
            Log::error('Gagal menyimpan sesi Snap.', ['kode_donasi' => $donasi->kode_donasi, 'exception' => $e::class]);
            $saved = 0;
        }

        if ($saved !== 1) {
            if (is_string($buktiPath)) {
                Storage::disk('local')->delete($buktiPath);
            }

            return $this->snapFailure($request, 503);
        }

        $donasi->refresh();
        // Kirim email pengingat pending + link lanjutan pembayaran ke email donatur
        $donasi->kirimEmailPendingJikaPerlu();

        $link = DonasiLink::issue($donasi);
        $invoiceUrl = $link->invoiceUrl();
        $statusUrl = $link->statusUrl();
        $expiresAtIso = $donasi->effectiveExpiresAt()?->toIso8601String();

        if ($request->expectsJson() || $request->wantsJson()) {
            return response()->json([
                'status' => 'success',
                'kode_donasi' => $donasi->kode_donasi,
                'snap_token' => $donasi->snap_token,
                'redirect_url' => $donasi->snap_redirect_url,
                'nominal' => $donasi->nominal,
                'nama_donatur' => $donasi->nama_donatur,
                'invoice_url' => $invoiceUrl,
                'status_url' => $statusUrl,
                'payment_expires_at' => $expiresAtIso,
            ]);
        }

        return redirect()
            ->route('donasi')
            ->with(
                'success',
                "Pengajuan donasi ({$donasi->kode_donasi}) sebesar Rp ".number_format($donasi->nominal, 0, ',', '.').' berhasil dicatat.'
            )
            ->with('donasi_submitted', [
                'kode_donasi' => $donasi->kode_donasi,
                'nama_donatur' => $donasi->nama_donatur,
                'nominal' => $donasi->nominal,
                'status_verifikasi' => $donasi->status_verifikasi,
                'snap_token' => $donasi->snap_token,
                'snap_redirect_url' => $donasi->snap_redirect_url,
                'invoice_url' => $invoiceUrl,
                'status_url' => $statusUrl,
                'payment_expires_at' => $expiresAtIso,
            ]);
    }

    private function snapFailure(Request $request, int $status): RedirectResponse|JsonResponse
    {
        $message = 'Sesi pembayaran belum tersedia. Jika saldo sudah terpotong, hubungi yayasan sebelum mencoba lagi.';

        if ($request->expectsJson() || $request->wantsJson()) {
            return response()->json(['status' => 'error', 'message' => $message], $status);
        }

        return redirect()->route('donasi')->withErrors(['payment' => $message]);
    }

    /**
     * Periksa status donasi terkini (digunakan oleh polling frontend / halaman invoice).
     */
    public function checkStatus(string $kode, MidtransService $midtrans, Request $request): JsonResponse
    {
        $donasi = Donasi::where('kode_donasi', $kode)->first();

        if (! $donasi) {
            return response()->json([
                'status' => 'error',
                'message' => 'Donasi tidak ditemukan.',
            ], 404);
        }

        $donasi = $this->syncPendingDonationStatus($donasi, $midtrans);
        $isExpired = ! $donasi->exists || $donasi->isPaymentExpired();
        $canResume = $donasi->exists
            && $donasi->status_verifikasi === Donasi::STATUS_MENUNGGU
            && ! $isExpired;

        return response()->json([
            'status' => 'success',
            'kode_donasi' => $donasi->kode_donasi,
            'status_verifikasi' => $donasi->status_verifikasi,
            'nominal' => $donasi->nominal,
            'nominal_refund' => $donasi->nominal_refund,
            'nominal_bersih' => $donasi->nominalBersih(),
            'metode_pembayaran' => $donasi->metode_pembayaran,
            'midtrans_payment_type' => $donasi->midtrans_payment_type,
            'metode_label' => $donasi->formatPaymentMethodLabel(),
            'paid_at' => $donasi->paid_at?->toIso8601String(),
            'payment_expires_at' => $donasi->effectiveExpiresAt()?->toIso8601String(),
            'is_expired' => $isExpired,
            'deleted' => ! $donasi->exists,
            'invoice_url' => DonasiLink::fromRequest($request)->invoiceUrl(),
            'snap_token' => $canResume ? $donasi->snap_token : null,
        ]);
    }

    /**
     * Tampilkan halaman status pembayaran, lanjut bayar, dan bukti invoice donasi.
     */
    public function invoice(string $kode, MidtransService $midtrans, Request $request): Response
    {
        $link = DonasiLink::fromRequest($request);
        $donasi = Donasi::where('kode_donasi', $kode)->firstOrFail();
        $donasi = $this->syncPendingDonationStatus($donasi, $midtrans);

        $isExpired = ! $donasi->exists || $donasi->isPaymentExpired();
        $canResume = $donasi->exists
            && $donasi->status_verifikasi === Donasi::STATUS_MENUNGGU
            && ! $isExpired
            && filled($donasi->snap_token);

        return Inertia::render('public/donasi-invoice', [
            'donasi' => [
                'kode_donasi' => $donasi->kode_donasi,
                'nama_donatur' => $donasi->nama_donatur,
                'email_masked' => $this->maskEmail($donasi->email_donatur),
                'jenis_donasi' => $donasi->jenis_donasi,
                'nominal' => $donasi->nominal,
                'nominal_refund' => $donasi->nominal_refund,
                'nominal_bersih' => $donasi->nominalBersih(),
                'pesan_doa' => $donasi->pesan_doa,
                'status_verifikasi' => $donasi->status_verifikasi,
                'metode_pembayaran' => $donasi->metode_pembayaran,
                'metode_label' => $donasi->formatPaymentMethodLabel(),
                'created_at_iso' => $donasi->created_at?->toIso8601String(),
                'paid_at_iso' => ($donasi->paid_at ?? $donasi->verified_at)?->toIso8601String(),
                'expires_at_iso' => $donasi->effectiveExpiresAt()?->toIso8601String(),
                'is_expired' => $isExpired,
                'can_resume' => $canResume,
                'snap_token' => $canResume ? $donasi->snap_token : null,
                'snap_redirect_url' => $canResume ? $donasi->snap_redirect_url : null,
                'status_url' => $link->statusUrl(),
                'link_expires_at_iso' => $link->expiresAt->toIso8601String(),
                'catatan_verifikasi' => $donasi->catatan_verifikasi,
            ],
            'midtransClientKey' => $midtrans->clientKey(),
            'midtransSnapJsUrl' => $midtrans->snapJsUrl(),
        ]);
    }

    public function resend(string $kode): \Illuminate\Http\Response
    {
        $donasi = Donasi::where('kode_donasi', $kode)->first();
        if ($donasi && filled($donasi->email_donatur)) {
            try {
                Mail::to($donasi->email_donatur)->send(new DonasiLinkMail(DonasiLink::issue($donasi)));
            } catch (Exception $e) {
                Log::warning('Gagal mengirim ulang tautan donasi.', [
                    'kode_donasi' => $kode,
                    'exception' => $e::class,
                ]);
            }
        }

        return response()->view('donasi-link', ['resendUrl' => null]);
    }

    /**
     * Sinkronkan transaksi yang masih menunggu tanpa menyimpulkan status dari timer.
     */
    private function syncPendingDonationStatus(Donasi $donasi, MidtransService $midtrans): Donasi
    {
        if (! $donasi->isMidtrans() || $donasi->status_verifikasi !== Donasi::STATUS_MENUNGGU) {
            return $donasi;
        }

        if ($midtrans->isConfigured()) {
            try {
                $donasi = $midtrans->reconcileDonation($donasi) ?? $donasi;
            } catch (Exception $e) {
                Log::info("Check status check failed for {$donasi->kode_donasi}: ".$e->getMessage());
            }
        }

        return $donasi->exists ? $donasi->refresh() : $donasi;
    }

    /**
     * Samarkan sebagian alamat email untuk keamanan pada halaman invoice publik.
     */
    private function maskEmail(?string $email): ?string
    {
        if (! is_string($email) || trim($email) === '' || ! str_contains($email, '@')) {
            return null;
        }

        [$local, $domain] = explode('@', trim($email), 2);
        $len = mb_strlen($local);
        $prefixLen = $len <= 2 ? 1 : 2;

        return mb_substr($local, 0, $prefixLen).'***@'.$domain;
    }
}
