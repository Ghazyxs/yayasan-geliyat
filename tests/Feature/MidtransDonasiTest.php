<?php

use App\Mail\DonasiInvoiceMail;
use App\Mail\DonasiLinkMail;
use App\Mail\DonasiPendingMail;
use App\Models\AnakYatim;
use App\Models\Bidang;
use App\Models\Donasi;
use App\Models\TransaksiKeuangan;
use App\Models\User;
use App\Support\DonasiLink;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\URL;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    Http::preventStrayRequests();
    Config::set('services.midtrans.server_key', 'SB-Mid-server-TESTKEY123456');
    Config::set('services.midtrans.signature_secret_key', 'SB-Mid-signature-TESTKEY789012');
    Config::set('services.midtrans.client_key', 'SB-Mid-client-TESTKEY123456');
    Config::set('services.midtrans.is_production', false);

    $bidangKemanusiaan = Bidang::firstOrCreate(
        ['kode' => Bidang::KEMANUSIAAN],
        ['nama' => 'Bidang Kemanusiaan', 'deskripsi' => 'Fokus kemanusiaan']
    );

    User::firstOrCreate(
        ['email' => 'admin.midtrans@geliyat.or.id'],
        [
            'name' => 'Admin Midtrans',
            'password' => 'secret123',
            'role' => 'admin',
            'bidang_id' => $bidangKemanusiaan->id,
            'is_active' => true,
        ]
    );
});

function generateMidtransSignature(string $orderId, string $statusCode, string $grossAmount, string $signatureSecretKey): string
{
    return hash('sha512', $orderId.$statusCode.$grossAmount.$signatureSecretKey);
}

function fakeMidtransStatus(Donasi $donasi, string $status, array $fields = []): void
{
    Http::fake([
        'https://api.sandbox.midtrans.com/v2/'.$donasi->kode_donasi.'/status' => Http::response($fields + [
            'order_id' => $donasi->kode_donasi,
            'gross_amount' => $donasi->nominal.'.00',
            'transaction_status' => $status,
            'status_code' => '200',
        ]),
    ]);
}

test('public donation submission allows optional email and null whatsapp, rejects invalid email format, requests Snap Token, and sends pending email once', function () {
    Mail::fake();
    $this->freezeTime();

    Http::fake([
        'https://app.sandbox.midtrans.com/snap/v1/transactions' => Http::response([
            'token' => 'dummy-snap-token-abc123xyz',
            'redirect_url' => 'https://app.sandbox.midtrans.com/snap/v2/vtweb/dummy-snap-token-abc123xyz',
        ], 201),
    ]);

    // Email bersifat opsional: tanpa email tetap berhasil dan tidak mengirim email pending
    $this->postJson(route('donasi.store'), [
        'nama_donatur' => 'Ahmad Tanpa Email',
        'nominal' => 50000,
    ])->assertOk()
        ->assertJson([
            'status' => 'success',
            'nama_donatur' => 'Ahmad Tanpa Email',
            'nominal' => 50000,
        ]);
    Mail::assertNothingSent();

    // Tolak jika email diisi dengan format yang tidak valid
    $this->postJson(route('donasi.store'), [
        'nama_donatur' => 'Ahmad Email Salah',
        'email' => 'bukan-email-valid',
        'nominal' => 50000,
    ])->assertUnprocessable()
        ->assertJsonValidationErrors(['email']);

    // Berhasil hanya dengan nama, email valid, dan nominal (tanpa no_whatsapp)
    $response = $this->postJson(route('donasi.store'), [
        'nama_donatur' => 'Ahmad Fauzi',
        'email' => 'ahmad.fauzi@example.com',
        'nominal' => 50000,
        'pesan_doa' => 'Semoga berkah untuk adik-adik binaan.',
    ]);

    $response->assertOk()
        ->assertJson([
            'status' => 'success',
            'snap_token' => 'dummy-snap-token-abc123xyz',
            'nominal' => 50000,
            'nama_donatur' => 'Ahmad Fauzi',
        ])
        ->assertJsonPath('invoice_url', fn (string $url) => str_contains($url, '/donasi/invoice/DON-') && str_contains($url, 'signature='))
        ->assertJsonPath('status_url', fn (string $url) => str_contains($url, '/donasi/status/DON-') && str_contains($url, 'signature='));

    $donasi = Donasi::where('nama_donatur', 'Ahmad Fauzi')->latest('id')->firstOrFail();
    $deadline = now()->addHours(24);
    $response->assertJsonPath('invoice_url', URL::temporarySignedRoute('donasi.invoice', $deadline, ['kode' => $donasi->kode_donasi]))
        ->assertJsonPath('status_url', URL::temporarySignedRoute('donasi.status', $deadline, ['kode' => $donasi->kode_donasi]))
        ->assertHeaderContains('Cache-Control', 'no-store');
    expect($donasi->status_verifikasi)->toBe(Donasi::STATUS_MENUNGGU)
        ->and($donasi->nominal)->toBe(50000)
        ->and($donasi->metode_pembayaran)->toBe(Donasi::METODE_MIDTRANS)
        ->and($donasi->snap_token)->toBe('dummy-snap-token-abc123xyz')
        ->and($donasi->email_donatur)->toBe('ahmad.fauzi@example.com')
        ->and($donasi->no_whatsapp)->toBeNull()
        ->and($donasi->pending_email_sent_at)->not->toBeNull();

    Mail::assertSent(DonasiPendingMail::class, function (DonasiPendingMail $mail) use ($donasi, $response) {
        $html = $mail->render();

        return $mail->hasTo('ahmad.fauzi@example.com')
            && $mail->donasi->is($donasi)
            && str_contains($html, $donasi->kode_donasi)
            && str_contains($html, 'Lanjutkan Pembayaran')
            && str_contains($html, e($response->json('invoice_url')));
    });

    // Pastikan belum masuk ke transaksi buku kas saat berstatus menunggu
    expect(TransaksiKeuangan::where('donasi_id', $donasi->id)->count())->toBe(0);
});

function snapSubmissionWithProof(): array
{
    return [
        'nama_donatur' => 'Donatur Uji',
        'email' => 'uji@example.com',
        'no_whatsapp' => '081234567890',
        'pesan_doa' => 'Doa pribadi',
        'nominal' => 25000,
        'bukti_transfer' => UploadedFile::fake()->createWithContent('bukti.pdf', "%PDF-1.4\n%%EOF"),
    ];
}

test('missing Snap credentials fail before saving any donor data', function (string $credential) {
    Storage::fake('local');
    Mail::fake();
    Config::set('services.midtrans.'.$credential, null);

    $this->postJson(route('donasi.store'), snapSubmissionWithProof())->assertStatus(503)
        ->assertJsonMissingPath('invoice_url');

    Http::assertNothingSent();
    Mail::assertNothingSent();
    expect(Donasi::count())->toBe(0)
        ->and(Storage::disk('local')->allFiles())->toBeEmpty();
})->with(['server_key', 'signature_secret_key']);

test('a definite Snap rejection leaves no donation, upload, payment link or success message', function (int $code, string $error) {
    Storage::fake('local');
    Mail::fake();
    Http::fake([
        'https://app.sandbox.midtrans.com/snap/v1/transactions' => Http::response(['error_messages' => [$error]], $code),
    ]);

    $this->postJson(route('donasi.store'), snapSubmissionWithProof())->assertStatus(502)
        ->assertJsonPath('status', 'error')
        ->assertJsonMissingPath('invoice_url')
        ->assertDontSee($error);
    $this->post(route('donasi.store'), snapSubmissionWithProof())->assertRedirect(route('donasi'))
        ->assertSessionHasErrors('payment')
        ->assertSessionMissing('success')
        ->assertSessionMissing('donasi_submitted');

    expect(Donasi::count())->toBe(0)
        ->and(Storage::disk('local')->allFiles())->toBeEmpty();
    Mail::assertNothingSent();
})->with([
    [401, 'Access denied'],
    [400, 'transaction_details.gross_amount is not equal to the sum of item_details'],
]);

test('ambiguous Snap failure keeps only an anonymous order for bounded reconciliation and late settlement', function (int $code, array $body) {
    Storage::fake('local');
    Mail::fake();
    Http::fake([
        'https://app.sandbox.midtrans.com/snap/v1/transactions' => $code === 0
            ? Http::failedConnection()
            : Http::response($body, $code),
    ]);

    $this->postJson(route('donasi.store'), snapSubmissionWithProof())->assertStatus(502)
        ->assertJsonMissingPath('snap_token')->assertJsonMissingPath('invoice_url');

    $donasi = Donasi::sole();
    expect($donasi->status_verifikasi)->toBe(Donasi::STATUS_DITOLAK)
        ->and($donasi->nama_donatur)->not->toBe('Donatur Uji')
        ->and($donasi->email_donatur)->toBeNull()
        ->and($donasi->no_whatsapp)->toBeNull()
        ->and($donasi->pesan_doa)->toBeNull()
        ->and($donasi->bukti_transfer)->toBeNull()
        ->and($donasi->snap_token)->toBeNull()
        ->and(Storage::disk('local')->allFiles())->toBeEmpty();
    Mail::assertNothingSent();

    Http::fakeSequence('https://api.sandbox.midtrans.com/v2/'.$donasi->kode_donasi.'/status')
        ->push(['status_code' => '404'])
        ->push([
            'order_id' => $donasi->kode_donasi,
            'transaction_status' => 'settlement',
            'status_code' => '200',
            'gross_amount' => '25000.00',
        ]);
    $this->travelTo($donasi->payment_expires_at->addMinute());
    $this->artisan('donasi:prune-expired')->assertSuccessful();
    $this->artisan('donasi:prune-expired')->assertSuccessful();
    expect($donasi->refresh()->payment_expires_at)->toBeNull()
        ->and(Donasi::totalTerverifikasi())->toBe(0);

    $this->postJson(route('midtrans.webhook'), signedMidtransNotification($donasi))->assertOk();
    expect(Donasi::totalTerverifikasi())->toBe(25000);
    Mail::assertNothingSent();
})->with([
    'connection lost' => [0, []],
    'internal error' => [500, []],
    'missing token' => [201, []],
    'empty token' => [201, ['token' => '   ']],
    'order already used' => [400, ['error_messages' => ['transaction_details.order_id has been paid and utilized']]],
]);

test('Snap success saves the uploaded proof and donor details only after the token arrives', function () {
    Storage::fake('local');
    Mail::fake();
    Http::fake(function ($request) {
        expect(Donasi::sole()->email_donatur)->toBeNull()
            ->and(Storage::disk('local')->allFiles())->toBeEmpty()
            ->and($request['customer_details']['email'])->toBe('uji@example.com');

        return Http::response(['token' => 'test-token'], 201);
    });

    $this->postJson(route('donasi.store'), snapSubmissionWithProof())->assertOk();
    $donasi = Donasi::sole();
    expect($donasi->email_donatur)->toBe('uji@example.com')
        ->and($donasi->status_verifikasi)->toBe(Donasi::STATUS_MENUNGGU);
    Storage::disk('local')->assertExists($donasi->bukti_transfer);
    Mail::assertSent(DonasiPendingMail::class, 1);
});

test('a payment confirmed during Snap creation survives a late response without a stray proof or reminder', function (int $code) {
    Storage::fake('local');
    Mail::fake();
    Http::fake(function () use ($code) {
        $order = Donasi::sole();
        $order->update([
            'status_verifikasi' => Donasi::STATUS_TERVERIFIKASI,
            'paid_at' => now(),
            'verified_at' => now(),
            'midtrans_transaction_status' => 'settlement',
        ]);

        return Http::response($code === 201 ? ['token' => 'late-token'] : [], $code);
    });

    $this->postJson(route('donasi.store'), snapSubmissionWithProof())->assertStatus($code === 201 ? 503 : 502);

    expect(Donasi::sole()->status_verifikasi)->toBe(Donasi::STATUS_TERVERIFIKASI)
        ->and(Donasi::totalTerverifikasi())->toBe(25000)
        ->and(Storage::disk('local')->allFiles())->toBeEmpty();
    Mail::assertNothingSent();
})->with([201, 401]);

test('scheduled reconciliation restores a payment that was started during a Snap timeout', function () {
    Mail::fake();
    Http::fake([
        'https://app.sandbox.midtrans.com/snap/v1/transactions' => Http::failedConnection(),
    ]);
    $this->postJson(route('donasi.store'), ['nama_donatur' => 'Donatur Uji', 'nominal' => 25000])->assertStatus(502);
    $donasi = Donasi::sole();
    $this->travelTo($donasi->payment_expires_at->addMinute());
    fakeMidtransStatus($donasi, 'pending', ['transaction_id' => 'confirmed-id', 'status_code' => '201']);

    $this->artisan('donasi:prune-expired')->assertSuccessful();

    expect($donasi->refresh()->status_verifikasi)->toBe(Donasi::STATUS_MENUNGGU)
        ->and($donasi->midtrans_transaction_id)->toBe('confirmed-id')
        ->and($donasi->payment_expires_at)->not->toBeNull()
        ->and(Donasi::totalTerverifikasi())->toBe(0);
    Mail::assertNothingSent();
});

test('midtrans webhook settlement updates donation to verified without posting to internal cash', function () {
    $donasi = Donasi::create([
        'kode_donasi' => Donasi::generateKodeDonasi(),
        'nama_donatur' => 'Siti Aisyah',
        'no_whatsapp' => '081234567890',
        'jenis_donasi' => Donasi::JENIS_DONASI_UMUM,
        'rekening_tujuan' => Donasi::REKENING_DEFAULT_PUBLIK,
        'nominal' => 100000,
        'metode_pembayaran' => Donasi::METODE_MIDTRANS,
        'status_verifikasi' => Donasi::STATUS_MENUNGGU,
    ]);

    $signatureSecretKey = config('services.midtrans.signature_secret_key');
    $statusCode = '200';
    $grossAmount = '100000.00';
    $signatureKey = generateMidtransSignature($donasi->kode_donasi, $statusCode, $grossAmount, $signatureSecretKey);

    $webhookPayload = [
        'order_id' => $donasi->kode_donasi,
        'status_code' => $statusCode,
        'gross_amount' => $grossAmount,
        'signature_key' => $signatureKey,
        'transaction_status' => 'settlement',
        'payment_type' => 'qris',
        'transaction_id' => 'midtrans-trx-uuid-001',
        'transaction_time' => '2026-11-12 10:00:00',
    ];

    fakeMidtransStatus($donasi, 'settlement', [
        'payment_type' => 'qris',
        'transaction_id' => 'midtrans-trx-uuid-001',
    ]);
    $response = $this->postJson(route('midtrans.webhook'), $webhookPayload);

    $response->assertOk()
        ->assertJson([
            'status' => 'success',
        ]);

    $donasi->refresh();
    expect($donasi->status_verifikasi)->toBe(Donasi::STATUS_TERVERIFIKASI)
        ->and($donasi->midtrans_transaction_status)->toBe('settlement')
        ->and($donasi->midtrans_payment_type)->toBe('qris')
        ->and($donasi->midtrans_transaction_id)->toBe('midtrans-trx-uuid-001')
        ->and($donasi->paid_at)->not->toBeNull();

    expect($donasi->transaksi)->toBeNull();
});

test('midtrans webhook is idempotent against repeated notifications and prevents duplicate financial records and invoice emails', function () {
    Mail::fake();

    $donasi = Donasi::create([
        'kode_donasi' => Donasi::generateKodeDonasi(),
        'nama_donatur' => 'Donatur Replay Test',
        'email_donatur' => 'replay@example.com',
        'jenis_donasi' => Donasi::JENIS_DONASI_UMUM,
        'rekening_tujuan' => Donasi::REKENING_DEFAULT_PUBLIK,
        'nominal' => 25000,
        'metode_pembayaran' => Donasi::METODE_MIDTRANS,
        'status_verifikasi' => Donasi::STATUS_MENUNGGU,
    ]);

    $signatureSecretKey = config('services.midtrans.signature_secret_key');
    $statusCode = '200';
    $grossAmount = '25000.00';
    $signatureKey = generateMidtransSignature($donasi->kode_donasi, $statusCode, $grossAmount, $signatureSecretKey);

    $webhookPayload = [
        'order_id' => $donasi->kode_donasi,
        'status_code' => $statusCode,
        'gross_amount' => $grossAmount,
        'signature_key' => $signatureKey,
        'transaction_status' => 'settlement',
        'payment_type' => 'bank_transfer',
        'transaction_id' => 'midtrans-trx-uuid-002',
    ];

    fakeMidtransStatus($donasi, 'settlement', ['payment_type' => 'bank_transfer']);

    // Kirim notifikasi pertama kali
    $this->postJson(route('midtrans.webhook'), $webhookPayload)->assertOk();
    expect(TransaksiKeuangan::where('donasi_id', $donasi->id)->count())->toBe(0);
    expect($donasi->fresh()->invoice_sent_at)->not->toBeNull();

    // Kirim notifikasi berulang (duplikat webhook dari Midtrans)
    $this->postJson(route('midtrans.webhook'), $webhookPayload)->assertOk();
    expect(TransaksiKeuangan::where('donasi_id', $donasi->id)->count())->toBe(0);

    // Pastikan email invoice hanya terkirim tepat 1 kali meskipun webhook masuk dua kali
    Mail::assertSent(DonasiInvoiceMail::class, 1);
    Mail::assertSent(DonasiInvoiceMail::class, function (DonasiInvoiceMail $mail) use ($donasi) {
        $html = $mail->render();

        return $mail->hasTo('replay@example.com')
            && str_contains($html, $donasi->kode_donasi)
            && str_contains($html, 'LUNAS / TERVERIFIKASI')
            && str_contains($html, 'signature=');
    });
    // Simulasikan donasi Midtrans yang dibatalkan sebelum aksi manual dibatasi.
    $donasi->update(['status_verifikasi' => Donasi::STATUS_DIBATALKAN]);
    $this->postJson(route('midtrans.webhook'), $webhookPayload)->assertOk();
    expect($donasi->fresh()->status_verifikasi)->toBe(Donasi::STATUS_DIBATALKAN);
    expect(Donasi::totalTerverifikasi())->toBe(0);

});

test('midtrans webhook handles pending, expire, cancel, and deny correctly', function () {
    $signatureSecretKey = config('services.midtrans.signature_secret_key');

    // 1. Pending
    $donasiPending = Donasi::create([
        'kode_donasi' => Donasi::generateKodeDonasi(),
        'nama_donatur' => 'Donatur Pending',
        'metode_pembayaran' => Donasi::METODE_MIDTRANS,
        'no_whatsapp' => '081234567890',
        'jenis_donasi' => Donasi::JENIS_DONASI_UMUM,
        'rekening_tujuan' => Donasi::REKENING_DEFAULT_PUBLIK,
        'nominal' => 15000,
        'status_verifikasi' => Donasi::STATUS_MENUNGGU,
    ]);

    fakeMidtransStatus($donasiPending, 'pending', ['status_code' => '201']);
    $sigPending = generateMidtransSignature($donasiPending->kode_donasi, '201', '15000.00', $signatureSecretKey);
    $this->postJson(route('midtrans.webhook'), [
        'order_id' => $donasiPending->kode_donasi,
        'status_code' => '201',
        'gross_amount' => '15000.00',
        'signature_key' => $sigPending,
        'transaction_status' => 'pending',
        'payment_type' => 'echannel',
    ])->assertOk();

    expect($donasiPending->refresh()->status_verifikasi)->toBe(Donasi::STATUS_MENUNGGU);

    // 2. Expire
    $donasiExpire = Donasi::create([
        'kode_donasi' => Donasi::generateKodeDonasi(),
        'nama_donatur' => 'Donatur Expire',
        'metode_pembayaran' => Donasi::METODE_MIDTRANS,
        'no_whatsapp' => '081234567890',
        'jenis_donasi' => Donasi::JENIS_DONASI_UMUM,
        'rekening_tujuan' => Donasi::REKENING_DEFAULT_PUBLIK,
        'nominal' => 20000,
        'status_verifikasi' => Donasi::STATUS_MENUNGGU,
    ]);

    $sigExpire = generateMidtransSignature($donasiExpire->kode_donasi, '200', '20000.00', $signatureSecretKey);
    $expirePayload = [
        'order_id' => $donasiExpire->kode_donasi,
        'status_code' => '200',
        'gross_amount' => '20000.00',
        'signature_key' => $sigExpire,
        'transaction_status' => 'expire',
        'payment_type' => 'bank_transfer',
    ];

    fakeMidtransStatus($donasiExpire, 'expire');
    $this->postJson(route('midtrans.webhook'), $expirePayload)->assertOk();

    // Donasi menunggu yang expire dihapus otomatis dari database
    expect(Donasi::find($donasiExpire->id))->toBeNull();

    // Webhook expire ulang untuk kode yang sudah terhapus tetap mengembalikan 200 agar Midtrans berhenti retry
    $this->postJson(route('midtrans.webhook'), $expirePayload)->assertOk();

    // 3. Cancel
    $donasiCancel = Donasi::create([
        'kode_donasi' => Donasi::generateKodeDonasi(),
        'nama_donatur' => 'Donatur Cancel',
        'metode_pembayaran' => Donasi::METODE_MIDTRANS,
        'no_whatsapp' => '081234567890',
        'jenis_donasi' => Donasi::JENIS_DONASI_UMUM,
        'rekening_tujuan' => Donasi::REKENING_DEFAULT_PUBLIK,
        'nominal' => 10000,
        'status_verifikasi' => Donasi::STATUS_MENUNGGU,
    ]);

    fakeMidtransStatus($donasiCancel, 'cancel');
    $sigCancel = generateMidtransSignature($donasiCancel->kode_donasi, '200', '10000.00', $signatureSecretKey);
    $this->postJson(route('midtrans.webhook'), [
        'order_id' => $donasiCancel->kode_donasi,
        'status_code' => '200',
        'gross_amount' => '10000.00',
        'signature_key' => $sigCancel,
        'transaction_status' => 'cancel',
        'payment_type' => 'gopay',
    ])->assertOk();

    expect($donasiCancel->refresh()->status_verifikasi)->toBe(Donasi::STATUS_DIBATALKAN);

    // 4. Deny
    $donasiDeny = Donasi::create([
        'kode_donasi' => Donasi::generateKodeDonasi(),
        'nama_donatur' => 'Donatur Deny',
        'metode_pembayaran' => Donasi::METODE_MIDTRANS,
        'no_whatsapp' => '081234567890',
        'jenis_donasi' => Donasi::JENIS_DONASI_UMUM,
        'rekening_tujuan' => Donasi::REKENING_DEFAULT_PUBLIK,
        'nominal' => 5000,
        'status_verifikasi' => Donasi::STATUS_MENUNGGU,
    ]);

    fakeMidtransStatus($donasiDeny, 'deny', ['status_code' => '202']);
    $sigDeny = generateMidtransSignature($donasiDeny->kode_donasi, '202', '5000.00', $signatureSecretKey);
    $this->postJson(route('midtrans.webhook'), [
        'order_id' => $donasiDeny->kode_donasi,
        'status_code' => '202',
        'gross_amount' => '5000.00',
        'signature_key' => $sigDeny,
        'transaction_status' => 'deny',
        'payment_type' => 'credit_card',
    ])->assertOk();

    expect($donasiDeny->refresh()->status_verifikasi)->toBe(Donasi::STATUS_DITOLAK);
});

test('midtrans webhook rejects forged signature with 401 unauthorized', function () {
    $donasi = Donasi::create([
        'kode_donasi' => Donasi::generateKodeDonasi(),
        'nama_donatur' => 'Fake Hacker',
        'no_whatsapp' => '081234567890',
        'jenis_donasi' => Donasi::JENIS_DONASI_UMUM,
        'rekening_tujuan' => Donasi::REKENING_DEFAULT_PUBLIK,
        'nominal' => 100000,
        'status_verifikasi' => Donasi::STATUS_MENUNGGU,
    ]);

    $response = $this->postJson(route('midtrans.webhook'), [
        'order_id' => $donasi->kode_donasi,
        'status_code' => '200',
        'gross_amount' => '100000.00',
        'signature_key' => 'invalid-forged-signature-string',
        'transaction_status' => 'settlement',
    ]);

    $response->assertStatus(401);
    Http::assertNothingSent();
    expect($donasi->refresh()->status_verifikasi)->toBe(Donasi::STATUS_MENUNGGU);
});

test('midtrans settlement for orang tua asuh verifies donation without posting to internal cash', function () {
    $admin = User::where('email', 'admin.midtrans@geliyat.or.id')->firstOrFail();

    $anak = AnakYatim::create([
        'nik' => '3273111122229999',
        'nama_lengkap' => 'Bintang Al-Fatih',
        'anak_ke' => 1,
        'jenis_kelamin' => 'L',
        'status_santunan' => AnakYatim::STATUS_SANTUNAN_MENUNGGU,
        'tempat_lahir' => 'Bandung',
        'tanggal_lahir' => '2016-01-01',
        'jenjang' => 'SD',
        'kelurahan' => 'Cigending',
        'alamat_detail' => 'Jl. Cigending No. 10',
        'nama_ibu_kandung' => 'Ibu Aminah',
        'status_binaan' => 'aktif',
        'created_by' => $admin->id,
    ]);

    $donasi = Donasi::create([
        'kode_donasi' => Donasi::generateKodeDonasi(),
        'nama_donatur' => 'Orang Tua Asuh Dermawan',
        'no_whatsapp' => '081234567890',
        'jenis_donasi' => Donasi::JENIS_ORANG_TUA_ASUH,
        'anak_yatim_id' => $anak->id,
        'rekening_tujuan' => Donasi::REKENING_DEFAULT_PUBLIK,
        'nominal' => 100000,
        'metode_pembayaran' => Donasi::METODE_MIDTRANS,
        'status_verifikasi' => Donasi::STATUS_MENUNGGU,
    ]);

    $signatureSecretKey = config('services.midtrans.signature_secret_key');
    $statusCode = '200';
    $grossAmount = '100000.00';
    $signatureKey = generateMidtransSignature($donasi->kode_donasi, $statusCode, $grossAmount, $signatureSecretKey);

    fakeMidtransStatus($donasi, 'settlement', ['payment_type' => 'bca_va']);
    $this->postJson(route('midtrans.webhook'), [
        'order_id' => $donasi->kode_donasi,
        'status_code' => $statusCode,
        'gross_amount' => $grossAmount,
        'signature_key' => $signatureKey,
        'transaction_status' => 'settlement',
        'payment_type' => 'bca_va',
        'transaction_id' => 'midtrans-trx-ota-001',
    ])->assertOk();

    expect($donasi->refresh()->status_verifikasi)->toBe(Donasi::STATUS_TERVERIFIKASI);
    expect($donasi->transaksi)->toBeNull();
});

test('public donation invoice page supports resuming pending payment, masks donor email, hides expired or settled snap tokens, and returns 404 for unknown codes', function () {
    Http::fake([
        'https://api.sandbox.midtrans.com/v2/*' => Http::response([
            'status_code' => '404',
            'status_message' => "Transaction doesn't exist.",
        ], 200),
    ]);

    // 1. Transaksi menunggu & belum kedaluwarsa -> boleh lanjut bayar, email disamarkan
    $pending = Donasi::create([
        'kode_donasi' => Donasi::generateKodeDonasi(),
        'nama_donatur' => 'Ahmad Fauzi',
        'email_donatur' => 'ahmad.fauzi@example.com',
        'no_whatsapp' => '081234567890',
        'jenis_donasi' => Donasi::JENIS_DONASI_UMUM,
        'rekening_tujuan' => Donasi::REKENING_DEFAULT_PUBLIK,
        'nominal' => 50000,
        'metode_pembayaran' => Donasi::METODE_MIDTRANS,
        'snap_token' => 'snap-token-pending-001',
        'snap_redirect_url' => 'https://app.sandbox.midtrans.com/snap/v2/vtweb/snap-token-pending-001',
        'payment_expires_at' => now()->addHours(12),
        'status_verifikasi' => Donasi::STATUS_MENUNGGU,
    ]);

    // 0. Akses tanpa signature / signature palsu ke halaman invoice maupun status ditolak (403 Forbidden)
    $this->get(route('donasi.invoice', $pending->kode_donasi))->assertForbidden();
    $this->get(route('donasi.invoice', $pending->kode_donasi).'?signature=forged')->assertForbidden();
    $this->getJson(route('donasi.status', $pending->kode_donasi))->assertForbidden();

    // 1. Transaksi menunggu & belum kedaluwarsa dengan Signed URL -> boleh lanjut bayar, email disamarkan
    $signedInvoiceUrl = DonasiLink::issue($pending)->invoiceUrl();
    $pendingResponse = $this->get($signedInvoiceUrl);
    $pendingResponse->assertOk()
        ->assertInertia(
            fn (Assert $page) => $page
                ->component('public/donasi-invoice')
                ->where('donasi.kode_donasi', $pending->kode_donasi)
                ->where('donasi.email_masked', 'ah***@example.com')
                ->where('donasi.can_resume', true)
                ->where('donasi.snap_token', 'snap-token-pending-001')
                ->where('donasi.is_expired', false)
                ->where('donasi.expires_at_iso', null)
                ->where('donasi.status_url', fn (string $url) => str_contains($url, 'signature='))
                ->missing('donasi.email_donatur')
                ->missing('donasi.no_whatsapp')
        );

    // 1b. Redirect kembali dari Midtrans dengan tambahan query order_id/status_code/transaction_status tetap valid
    $this->get($signedInvoiceUrl.'&order_id='.$pending->kode_donasi.'&status_code=200&transaction_status=settlement')
        ->assertOk();

    expect($pendingResponse->getContent())
        ->not->toContain('ahmad.fauzi@example.com')
        ->not->toContain('081234567890');

    // 2. Transaksi sudah terverifikasi -> status lunas & snap_token disembunyikan
    $verified = Donasi::create([
        'kode_donasi' => Donasi::generateKodeDonasi(),
        'nama_donatur' => 'Siti Aminah',
        'email_donatur' => 'siti.aminah@example.com',
        'jenis_donasi' => Donasi::JENIS_DONASI_UMUM,
        'rekening_tujuan' => Donasi::REKENING_DEFAULT_PUBLIK,
        'nominal' => 100000,
        'metode_pembayaran' => Donasi::METODE_MIDTRANS,
        'midtrans_payment_type' => 'qris',
        'snap_token' => 'snap-token-verified-002',
        'paid_at' => now(),
        'verified_at' => now(),
        'status_verifikasi' => Donasi::STATUS_TERVERIFIKASI,
    ]);

    $this->get(DonasiLink::issue($verified)->invoiceUrl())
        ->assertOk()
        ->assertInertia(
            fn (Assert $page) => $page
                ->component('public/donasi-invoice')
                ->where('donasi.status_verifikasi', Donasi::STATUS_TERVERIFIKASI)
                ->where('donasi.metode_label', 'QRIS')
                ->where('donasi.can_resume', false)
                ->where('donasi.snap_token', null)
        );

    // 3. Timer lokal habis, tetapi status Midtrans belum tersedia.
    $expired = Donasi::create([
        'kode_donasi' => Donasi::generateKodeDonasi(),
        'nama_donatur' => 'Budi Santoso',
        'email_donatur' => 'budi@example.com',
        'jenis_donasi' => Donasi::JENIS_DONASI_UMUM,
        'rekening_tujuan' => Donasi::REKENING_DEFAULT_PUBLIK,
        'nominal' => 25000,
        'metode_pembayaran' => Donasi::METODE_MIDTRANS,
        'snap_token' => 'snap-token-expired-003',
        'payment_expires_at' => now()->subMinutes(10),
        'status_verifikasi' => Donasi::STATUS_MENUNGGU,
    ]);

    $this->get(DonasiLink::issue($expired)->invoiceUrl())
        ->assertOk()
        ->assertInertia(
            fn (Assert $page) => $page
                ->component('public/donasi-invoice')
                ->where('donasi.status_verifikasi', Donasi::STATUS_MENUNGGU)
                ->where('donasi.expires_at_iso', null)
        );

    expect(Donasi::find($expired->id))->not->toBeNull();

    // 4. Kode donasi tidak dikenal dengan Signed URL -> 404
    $this->get(URL::temporarySignedRoute('donasi.invoice', now()->addHour(), ['kode' => 'DON-TIDAK-ADA']))->assertNotFound();
});

test('switching between invoice and status preserves the original access deadline', function () {
    $this->freezeTime();
    $donasi = pendingDonationPastLocalDeadline();
    fakeMidtransStatus($donasi, 'pending', ['status_code' => '201']);
    $link = DonasiLink::issue($donasi);
    $this->travel(23)->hours();

    $invoice = $this->get($link->invoiceUrl().'&order_id='.$donasi->kode_donasi.'&action=check')
        ->assertOk()->assertHeader('Referrer-Policy', 'no-referrer')
        ->assertHeader('X-Robots-Tag', 'noindex, nofollow')
        ->assertDontSee('<link rel="canonical"', false)
        ->assertDontSee('property="og:url"', false)
        ->assertHeaderContains('Cache-Control', 'no-store');
    $statusUrl = $invoice->inertiaProps('donasi.status_url');
    expect($statusUrl)->toBe($link->statusUrl());

    $this->getJson($statusUrl)->assertOk()
        ->assertHeader('X-Robots-Tag', 'noindex, nofollow')
        ->assertHeaderContains('Cache-Control', 'no-store')
        ->assertJsonPath('invoice_url', $link->invoiceUrl());

    $this->travel(61)->minutes();
    $this->getJson($statusUrl)->assertForbidden()->assertDontSee('pending-snap-token');
    $this->get($link->invoiceUrl())->assertForbidden()->assertDontSee($donasi->nama_donatur);
    Http::assertSentCount(2);
    expect($donasi->refresh()->status_verifikasi)->toBe(Donasi::STATUS_MENUNGGU);
});

test('tampered donation links cannot disclose data or request a replacement', function (string $route) {
    $donasi = pendingDonationPastLocalDeadline();
    $deadline = now()->addHour();
    $url = URL::temporarySignedRoute($route, $deadline, ['kode' => $donasi->kode_donasi]);
    $changed = str_replace('expires='.$deadline->timestamp, 'expires='.now()->addDay()->timestamp, $url);
    foreach ([$changed, str_replace($donasi->kode_donasi, 'DON-OTHER', $url)] as $invalid) {
        $this->get($invalid)->assertForbidden()
            ->assertDontSee('pending-snap-token')->assertDontSee('Kirim tautan baru');
    }
    Http::assertNothingSent();
})->with(['donasi.invoice', 'donasi.status']);

test('old and expired invoice links can only request a fresh link by registered email', function (bool $legacy) {
    $this->freezeTime();
    Mail::fake();
    $donasi = pendingDonationPastLocalDeadline();
    $params = ['kode' => $donasi->kode_donasi];
    $old = $legacy ? URL::signedRoute('donasi.invoice', $params)
        : URL::temporarySignedRoute('donasi.invoice', now()->subMinute(), $params);
    $this->getJson(URL::signedRoute('donasi.status', $params))->assertForbidden();
    $expired = $this->get($old.'&transaction_status=settlement')->assertForbidden()
        ->assertSee('Kirim tautan baru')->assertDontSee('pending-snap-token')
        ->assertDontSee($donasi->nama_donatur)->assertDontSee($donasi->email_donatur);
    Mail::assertNothingSent();

    $resend = $expired->viewData('resendUrl');
    $this->post(route('donasi.resend', $params))->assertForbidden();
    $this->post($resend, ['email' => 'other@example.com'])->assertOk()
        ->assertDontSee($donasi->email_donatur)->assertDontSee('signature=');
    Mail::assertSent(DonasiLinkMail::class, 1);
    Mail::assertSent(DonasiLinkMail::class, function (DonasiLinkMail $mail) use ($donasi) {
        return $mail->hasTo($donasi->email_donatur) && ! $mail->hasTo('other@example.com')
            && str_contains($mail->render(), e(DonasiLink::issue($donasi)->invoiceUrl()));
    });
    expect($donasi->refresh()->invoice_sent_at)->toBeNull()
        ->and($donasi->pending_email_sent_at)->toBeNull();
    $this->travel(11)->minutes();
    $this->post($resend)->assertForbidden();
    Mail::assertSent(DonasiLinkMail::class, 1);
    Http::assertNothingSent();
})->with([true, false]);

test('resend never accepts a new recipient for donations without an email and limits requests per order', function () {
    Mail::fake();
    $donasi = pendingDonationPastLocalDeadline();
    $donasi->update(['email_donatur' => null]);
    $expired = URL::temporarySignedRoute('donasi.invoice', now()->subMinute(), ['kode' => $donasi->kode_donasi]);
    $url = $this->get($expired)->assertForbidden()->viewData('resendUrl');
    for ($i = 0; $i < 3; $i++) {
        $this->post($url, ['email' => 'other@example.com'])->assertOk()->assertSee('Permintaan diterima');
    }
    $this->post($url)->assertTooManyRequests();
    Mail::assertNothingSent();
});

test('a paid invoice email grants seven days of access without extending the original link', function () {
    $this->freezeTime();
    $donasi = pendingDonationPastLocalDeadline();
    $initial = DonasiLink::issue($donasi);
    $donasi->update(['status_verifikasi' => Donasi::STATUS_TERVERIFIKASI, 'paid_at' => now()]);
    $receipt = URL::temporarySignedRoute('donasi.invoice', now()->addDays(7), ['kode' => $donasi->kode_donasi]);
    expect((new DonasiInvoiceMail($donasi))->render())->toContain(e($receipt));
    $this->travel(2)->days();
    $this->get($initial->invoiceUrl())->assertForbidden();
    $this->get($receipt)->assertOk();
    $this->travel(6)->days();
    $this->get($receipt)->assertForbidden();
    Http::assertNothingSent();
});

test('public midtrans donation uses 15-minute payment expiry by default', function () {
    Mail::fake();
    Config::set('services.midtrans.expiry_minutes', 15);

    Http::fake([
        'https://app.sandbox.midtrans.com/snap/v1/transactions' => Http::response([
            'token' => 'snap-token-15-min',
            'redirect_url' => 'https://app.sandbox.midtrans.com/snap/v2/vtweb/snap-token-15-min',
        ], 201),
    ]);

    $this->postJson(route('donasi.store'), [
        'nama_donatur' => 'Donatur Lima Belas Menit',
        'email' => 'lima.belas@example.com',
        'nominal' => 25000,
    ])->assertOk()->assertJsonPath('payment_expires_at', null);

    Http::assertSent(function ($request) {
        $finishUrl = (string) data_get($request->data(), 'callbacks.finish', '');

        return $request->url() === 'https://app.sandbox.midtrans.com/snap/v1/transactions'
            && data_get($request->data(), 'expiry.unit') === 'minute'
            && data_get($request->data(), 'expiry.duration') === 15
            && str_contains($finishUrl, '/donasi/invoice/DON-')
            && str_contains($finishUrl, 'signature=')
            && str_contains($finishUrl, 'expires=');
    });

    $donasi = Donasi::where('nama_donatur', 'Donatur Lima Belas Menit')->latest('id')->firstOrFail();
    $diffMinutes = (int) round($donasi->created_at->diffInMinutes($donasi->payment_expires_at));
    expect($diffMinutes)->toBe(15);
});

test('expired unpaid midtrans donations are automatically pruned without removing active, verified, or manual donations', function () {
    $expiredMidtrans = Donasi::create([
        'kode_donasi' => Donasi::generateKodeDonasi(),
        'nama_donatur' => 'Kedaluwarsa Midtrans',
        'jenis_donasi' => Donasi::JENIS_DONASI_UMUM,
        'rekening_tujuan' => Donasi::REKENING_DEFAULT_PUBLIK,
        'nominal' => 20000,
        'metode_pembayaran' => Donasi::METODE_MIDTRANS,
        'status_verifikasi' => Donasi::STATUS_MENUNGGU,
        'payment_expires_at' => now()->subMinute(),
    ]);

    $activePendingMidtrans = Donasi::create([
        'kode_donasi' => Donasi::generateKodeDonasi(),
        'nama_donatur' => 'Masih Aktif Midtrans',
        'jenis_donasi' => Donasi::JENIS_DONASI_UMUM,
        'rekening_tujuan' => Donasi::REKENING_DEFAULT_PUBLIK,
        'nominal' => 30000,
        'metode_pembayaran' => Donasi::METODE_MIDTRANS,
        'status_verifikasi' => Donasi::STATUS_MENUNGGU,
        'payment_expires_at' => now()->addMinutes(10),
    ]);

    $verifiedMidtrans = Donasi::create([
        'kode_donasi' => Donasi::generateKodeDonasi(),
        'nama_donatur' => 'Sudah Lunas Midtrans',
        'jenis_donasi' => Donasi::JENIS_DONASI_UMUM,
        'rekening_tujuan' => Donasi::REKENING_DEFAULT_PUBLIK,
        'nominal' => 50000,
        'metode_pembayaran' => Donasi::METODE_MIDTRANS,
        'status_verifikasi' => Donasi::STATUS_TERVERIFIKASI,
        'paid_at' => now()->subHours(2),
        'verified_at' => now()->subHours(2),
        'payment_expires_at' => now()->subHour(),
    ]);

    $manualDonation = Donasi::create([
        'kode_donasi' => Donasi::generateKodeDonasi(),
        'nama_donatur' => 'Donatur Manual',
        'jenis_donasi' => Donasi::JENIS_DONASI_UMUM,
        'rekening_tujuan' => 'BSI - 123456',
        'nominal' => 40000,
        'metode_pembayaran' => Donasi::METODE_MANUAL,
        'status_verifikasi' => Donasi::STATUS_MENUNGGU,
        'payment_expires_at' => now()->subHour(),
    ]);

    fakeMidtransStatus($expiredMidtrans, 'expire');

    $this->artisan('donasi:prune-expired')->assertSuccessful();
    Http::assertSentCount(1);

    expect(Donasi::find($expiredMidtrans->id))->toBeNull()
        ->and(Donasi::find($activePendingMidtrans->id))->not->toBeNull()
        ->and(Donasi::find($verifiedMidtrans->id))->not->toBeNull()
        ->and(Donasi::find($manualDonation->id))->not->toBeNull();
});

test('invoice uses the Midtrans expiry and keeps it if the next status omits it', function () {
    $donasi = pendingDonationPastLocalDeadline();
    $expiry = now('Asia/Jakarta')->addMinutes(10)->startOfSecond();
    $pending = [
        'order_id' => $donasi->kode_donasi,
        'gross_amount' => '25000.00',
        'transaction_status' => 'pending',
    ];

    Http::fake([
        'https://api.sandbox.midtrans.com/v2/*' => Http::sequence()
            ->push($pending + ['expiry_time' => $expiry->format('Y-m-d H:i:s')])
            ->push($pending),
    ]);

    $url = DonasiLink::issue($donasi)->statusUrl();
    $iso = $expiry->copy()->timezone(config('app.timezone'))->toIso8601String();

    for ($i = 0; $i < 2; $i++) {
        $this->getJson($url)->assertOk()
            ->assertJsonPath('payment_expires_at', $iso)
            ->assertJsonPath('is_expired', false)
            ->assertJsonPath('snap_token', 'pending-snap-token');
    }

    expect($donasi->refresh()->status_verifikasi)->toBe(Donasi::STATUS_MENUNGGU);
});

test('cleanup records a settled payment even if Laravel still showed pending at the deadline', function () {
    Mail::fake();
    $donasi = pendingDonationPastLocalDeadline();

    fakeMidtransStatus($donasi, 'settlement', ['payment_type' => 'qris']);

    $this->artisan('donasi:prune-expired')->assertSuccessful();
    $this->artisan('donasi:prune-expired')->assertSuccessful();

    $paidAt = $donasi->refresh()->paid_at;
    $this->travel(10)->minutes();
    $this->postJson(route('midtrans.webhook'), [
        'order_id' => $donasi->kode_donasi,
        'transaction_status' => 'settlement',
        'payment_type' => 'qris',
        'status_code' => '200',
        'gross_amount' => '25000.00',
        'signature_key' => generateMidtransSignature($donasi->kode_donasi, '200', '25000.00', config('services.midtrans.signature_secret_key')),
    ])->assertOk();

    expect($donasi->refresh()->status_verifikasi)->toBe(Donasi::STATUS_TERVERIFIKASI)
        ->and($paidAt)->not->toBeNull()
        ->and($donasi->paid_at)->toEqual($paidAt);
    Mail::assertSent(DonasiInvoiceMail::class, 1);
    Http::assertSentCount(2);
});

test('cleanup retains orders unless the matching Midtrans order is confirmed expired', function (array $providerResponse, int $status) {
    $donasi = pendingDonationPastLocalDeadline();
    Http::fake([
        'https://api.sandbox.midtrans.com/v2/*' => Http::response(
            $providerResponse + ['order_id' => $donasi->kode_donasi, 'gross_amount' => '25000.00'],
            $status
        ),
        'https://app.sandbox.midtrans.com/snap/v1/transactions/pending-snap-token/cancel' => Http::response([
            'error_messages' => ['token not found'],
        ], 404),
    ]);

    $this->artisan('donasi:prune-expired')->assertSuccessful();

    expect($donasi->refresh()->status_verifikasi)->toBe(Donasi::STATUS_MENUNGGU);
})->with([
    'still pending' => [['transaction_status' => 'pending'], 200],
    'check unavailable' => [[], 503],
    'transaction not started' => [['status_code' => '404'], 200],
    'wrong order' => [['order_id' => 'another-order', 'transaction_status' => 'expire'], 200],
    'malformed status' => [[], 200],
]);

test('cleanup deletes an unused order after Midtrans confirms the Snap session is closed', function (array $cancelResponse, int $cancelStatus) {
    $donasi = pendingDonationPastLocalDeadline();
    Http::fake([
        'https://api.sandbox.midtrans.com/v2/'.$donasi->kode_donasi.'/status' => Http::sequence()
            ->push(['status_code' => '404'])
            ->push(['status_code' => '404']),
        'https://app.sandbox.midtrans.com/snap/v1/transactions/pending-snap-token/cancel' => Http::response($cancelResponse, $cancelStatus),
    ]);

    $this->artisan('donasi:prune-expired')->assertSuccessful();

    expect(Donasi::find($donasi->id))->toBeNull();
    expect(Http::recorded()->map(fn (array $exchange) => $exchange[0]->method())->all())->toBe(['GET', 'POST', 'GET']);
})->with([
    'session closed' => [['canceled_at' => '2026-12-04T10:00:00+07:00'], 200],
    'session closed on a previous attempt' => [['error_messages' => ['token already canceled']], 400],
]);

test('cleanup retains an order when Snap reports that payment already started', function () {
    $donasi = pendingDonationPastLocalDeadline();
    Http::fake([
        'https://api.sandbox.midtrans.com/v2/'.$donasi->kode_donasi.'/status' => Http::response(['status_code' => '404']),
        'https://app.sandbox.midtrans.com/snap/v1/transactions/pending-snap-token/cancel' => Http::response([
            'error_messages' => ['Transaction is on progress'],
        ], 400),
    ]);

    $this->artisan('donasi:prune-expired')->assertSuccessful();

    expect($donasi->refresh()->status_verifikasi)->toBe(Donasi::STATUS_MENUNGGU);
    Http::assertSentCount(2);
});

test('cleanup reconciles payment when the follow-up check finds a settled transaction', function () {
    Mail::fake();
    $donasi = pendingDonationPastLocalDeadline();
    Http::fake([
        'https://api.sandbox.midtrans.com/v2/'.$donasi->kode_donasi.'/status' => Http::sequence()
            ->push(['status_code' => '404'])
            ->push([
                'order_id' => $donasi->kode_donasi,
                'transaction_status' => 'settlement',
                'status_code' => '200',
                'gross_amount' => '25000.00',
                'payment_type' => 'qris',
            ]),
        'https://app.sandbox.midtrans.com/snap/v1/transactions/pending-snap-token/cancel' => Http::response([
            'canceled_at' => '2026-12-04T10:00:00+07:00',
        ]),
    ]);

    $this->artisan('donasi:prune-expired')->assertSuccessful();

    expect($donasi->refresh()->status_verifikasi)->toBe(Donasi::STATUS_TERVERIFIKASI);
    Mail::assertSent(DonasiInvoiceMail::class, 1);
});

function pendingDonationPastLocalDeadline(): Donasi
{
    return Donasi::create([
        'kode_donasi' => Donasi::generateKodeDonasi(),
        'nama_donatur' => 'Donatur Uji',
        'email_donatur' => 'donatur@example.com',
        'jenis_donasi' => Donasi::JENIS_DONASI_UMUM,
        'rekening_tujuan' => Donasi::REKENING_DEFAULT_PUBLIK,
        'nominal' => 25000,
        'metode_pembayaran' => Donasi::METODE_MIDTRANS,
        'snap_token' => 'pending-snap-token',
        'payment_expires_at' => now()->subMinute(),
        'status_verifikasi' => Donasi::STATUS_MENUNGGU,
    ]);
}

function signedMidtransNotification(Donasi $donasi): array
{
    $amount = $donasi->nominal.'.00';

    return [
        'order_id' => $donasi->kode_donasi,
        'status_code' => '200',
        'gross_amount' => $amount,
        'signature_key' => generateMidtransSignature($donasi->kode_donasi, '200', $amount, config('services.midtrans.signature_secret_key')),
        'transaction_status' => 'settlement',
        'fraud_status' => 'accept',
    ];
}

test('midtrans webhook rejects a server key signature even if the signature secret is missing', function (?string $secret) {
    $donasi = pendingDonationPastLocalDeadline();
    $notice = signedMidtransNotification($donasi);
    $notice['signature_key'] = generateMidtransSignature(
        $notice['order_id'], $notice['status_code'], $notice['gross_amount'], config('services.midtrans.server_key')
    );
    Config::set('services.midtrans.signature_secret_key', $secret);

    $this->postJson(route('midtrans.webhook'), $notice)->assertUnauthorized();

    Http::assertNothingSent();
    expect($donasi->refresh()->status_verifikasi)->toBe(Donasi::STATUS_MENUNGGU);
})->with(['different secret', null, '']);

test('both webhook routes use the current provider status even when a signed notification says paid', function (string $path) {
    Mail::fake();
    $donasi = pendingDonationPastLocalDeadline();
    fakeMidtransStatus($donasi, 'pending', ['status_code' => '201', 'transaction_id' => 'provider-id']);

    $this->postJson($path, signedMidtransNotification($donasi))->assertOk();

    Http::assertSentCount(1);
    Http::assertSent(fn ($request) => $request->method() === 'GET'
        && $request->hasHeader('Authorization', 'Basic '.base64_encode(config('services.midtrans.server_key').':'))
        && $request->url() === 'https://api.sandbox.midtrans.com/v2/'.$donasi->kode_donasi.'/status');
    expect($donasi->refresh()->status_verifikasi)->toBe(Donasi::STATUS_MENUNGGU)
        ->and($donasi->midtrans_transaction_status)->toBe('pending')
        ->and($donasi->midtrans_transaction_id)->toBe('provider-id')
        ->and($donasi->midtrans_payload)->not->toHaveKey('signature_key')
        ->and($donasi->paid_at)->toBeNull()
        ->and($donasi->invoice_sent_at)->toBeNull();
    Mail::assertNothingSent();
})->with(['/midtrans/webhook', '/api/midtrans/webhook']);

test('webhook leaves the donation untouched without valid confirmation', function (array $fields, int $httpStatus, int $expected) {
    Mail::fake();
    $donasi = pendingDonationPastLocalDeadline();
    Http::fake([
        'https://api.sandbox.midtrans.com/v2/'.$donasi->kode_donasi.'/status' => Http::response($fields + [
            'order_id' => $donasi->kode_donasi,
            'transaction_status' => 'settlement',
            'status_code' => '200',
        ], $httpStatus),
    ]);

    $this->postJson(route('midtrans.webhook'), signedMidtransNotification($donasi))->assertStatus($expected);

    expect($donasi->refresh()->status_verifikasi)->toBe(Donasi::STATUS_MENUNGGU)
        ->and($donasi->verified_at)->toBeNull()
        ->and($donasi->paid_at)->toBeNull()
        ->and($donasi->midtrans_notified_at)->toBeNull()
        ->and($donasi->invoice_sent_at)->toBeNull();
    Mail::assertNothingSent();
})->with([
    'provider unavailable' => [[], 503, 503],
    'order not found' => [['status_code' => '404'], 200, 503],
    'wrong order' => [['order_id' => 'other-order', 'gross_amount' => '25000.00'], 200, 503],
    'missing amount' => [[], 200, 422],
    'different amount' => [['gross_amount' => '1000.00'], 200, 422],
    'fractional amount' => [['gross_amount' => '25000.01'], 200, 422],
    'unsuccessful code' => [['gross_amount' => '25000.00', 'status_code' => '202'], 200, 422],
    'fraud denied' => [['gross_amount' => '25000.00', 'fraud_status' => 'deny'], 200, 422],
    'capture not accepted' => [['gross_amount' => '25000.00', 'transaction_status' => 'capture'], 200, 422],
]);

test('a confirmed capture with accepted fraud status issues an invoice', function () {
    Mail::fake();
    $donasi = pendingDonationPastLocalDeadline();
    fakeMidtransStatus($donasi, 'capture', ['fraud_status' => 'accept']);

    $this->postJson(route('midtrans.webhook'), signedMidtransNotification($donasi))->assertOk();

    expect($donasi->refresh()->status_verifikasi)->toBe(Donasi::STATUS_TERVERIFIKASI)
        ->and($donasi->midtrans_transaction_status)->toBe('capture');
    Mail::assertSent(DonasiInvoiceMail::class, 1);
});

test('a signed notification cannot convert a manual donation to Midtrans', function () {
    Mail::fake();
    $donasi = pendingDonationPastLocalDeadline();
    $donasi->update(['metode_pembayaran' => Donasi::METODE_MANUAL]);

    $this->postJson(route('midtrans.webhook'), signedMidtransNotification($donasi))->assertUnprocessable();

    Http::assertNothingSent();
    expect($donasi->refresh()->metode_pembayaran)->toBe(Donasi::METODE_MANUAL)
        ->and($donasi->status_verifikasi)->toBe(Donasi::STATUS_MENUNGGU);
    Mail::assertNothingSent();
});

test('expire webhook reconciles with Midtrans instead of deleting an already settled order', function () {
    Mail::fake();
    $donasi = pendingDonationPastLocalDeadline();
    fakeMidtransStatus($donasi, 'settlement', ['payment_type' => 'qris']);

    $notice = signedMidtransNotification($donasi);
    $notice['transaction_status'] = 'expire';
    $this->postJson(route('midtrans.webhook'), $notice)->assertOk();

    expect($donasi->refresh()->status_verifikasi)->toBe(Donasi::STATUS_TERVERIFIKASI);
    Mail::assertSent(DonasiInvoiceMail::class, 1);
});

test('midtrans webhook rejects mismatched gross_amount and marks refunded donations as dibatalkan', function () {
    Mail::fake();
    $signatureSecretKey = (string) config('services.midtrans.signature_secret_key');

    $donasi = Donasi::create([
        'kode_donasi' => 'DON-20261207-AMT001',
        'nama_donatur' => 'Donatur Nominal',
        'email_donatur' => 'nominal@example.com',
        'jenis_donasi' => Donasi::JENIS_DONASI_UMUM,
        'rekening_tujuan' => Donasi::REKENING_DEFAULT_PUBLIK,
        'nominal' => 100000,
        'metode_pembayaran' => Donasi::METODE_MIDTRANS,
        'status_verifikasi' => Donasi::STATUS_MENUNGGU,
    ]);

    // 1. Settlement dengan gross_amount berbeda dari nominal DB harus ditolak (422)
    $this->postJson(route('midtrans.webhook'), [
        'order_id' => $donasi->kode_donasi,
        'status_code' => '200',
        'gross_amount' => '1000.00',
        'signature_key' => generateMidtransSignature($donasi->kode_donasi, '200', '1000.00', $signatureSecretKey),
        'transaction_status' => 'settlement',
        'payment_type' => 'qris',
    ])->assertUnprocessable();

    expect($donasi->refresh()->status_verifikasi)->toBe(Donasi::STATUS_MENUNGGU);
    Mail::assertNothingSent();

    // 2. Settlement dengan gross_amount cocok berhasil diverifikasi
    Http::assertNothingSent();
    $payment = ['order_id' => $donasi->kode_donasi, 'gross_amount' => '100000.00', 'status_code' => '200'];
    Http::fakeSequence('https://api.sandbox.midtrans.com/v2/'.$donasi->kode_donasi.'/status')
        ->push($payment + ['transaction_status' => 'settlement'])
        ->push($payment + ['transaction_status' => 'refund']);

    $this->postJson(route('midtrans.webhook'), [
        'order_id' => $donasi->kode_donasi,
        'status_code' => '200',
        'gross_amount' => '100000.00',
        'signature_key' => generateMidtransSignature($donasi->kode_donasi, '200', '100000.00', $signatureSecretKey),
        'transaction_status' => 'settlement',
        'payment_type' => 'qris',
    ])->assertOk();

    expect($donasi->refresh()->status_verifikasi)->toBe(Donasi::STATUS_TERVERIFIKASI);

    // 3. Refund dari Midtrans mengubah status donasi menjadi dibatalkan
    $this->postJson(route('midtrans.webhook'), [
        'order_id' => $donasi->kode_donasi,
        'status_code' => '200',
        'gross_amount' => '100000.00',
        'signature_key' => generateMidtransSignature($donasi->kode_donasi, '200', '100000.00', $signatureSecretKey),
        'transaction_status' => 'refund',
        'payment_type' => 'qris',
    ])->assertOk();

    expect($donasi->refresh()->status_verifikasi)->toBe(Donasi::STATUS_DIBATALKAN);
    expect($donasi->nominal_refund)->toBe(100000)
        ->and($donasi->nominalBersih())->toBe(0);
});

test('cumulative partial refunds reduce the verified net donation only once across reports and invoices', function () {
    Mail::fake();
    $donasi = pendingDonationPastLocalDeadline();
    $donasi->update(['nominal' => 100000]);
    $notice = signedMidtransNotification($donasi);
    $payment = ['order_id' => $donasi->kode_donasi, 'gross_amount' => '100000.00', 'status_code' => '200'];
    $paid = $payment + ['transaction_status' => 'settlement'];
    $partial = $payment + ['transaction_status' => 'partial_refund'];
    $first = $partial + ['refund_amount' => '25000.00'];
    $full = $payment + ['transaction_status' => 'refund', 'refund_amount' => '100000.00'];

    Http::fakeSequence('https://api.sandbox.midtrans.com/v2/'.$donasi->kode_donasi.'/status')
        ->push($paid)
        ->push($first)
        ->push($first)
        ->push($partial + ['refund_amount' => '40000.00'])
        ->push($first)
        ->push($paid)
        ->push($full)
        ->push($paid);

    $this->postJson(route('midtrans.webhook'), $notice)->assertOk();
    $paidAt = $donasi->refresh()->paid_at;
    $notice['transaction_status'] = 'partial_refund';
    $notice['refund_amount'] = '99000.00';
    for ($i = 0; $i < 2; $i++) {
        $this->postJson(route('midtrans.webhook'), $notice)->assertOk();
        expect($donasi->refresh()->status_verifikasi)->toBe(Donasi::STATUS_TERVERIFIKASI)
            ->and($donasi->nominal)->toBe(100000)
            ->and($donasi->nominal_refund)->toBe(25000)
            ->and($donasi->paid_at)->toEqual($paidAt)
            ->and(Donasi::totalTerverifikasi())->toBe(75000)
            ->and(TransaksiKeuangan::totalDonasiMasuk())->toBe(75000)
            ->and(TransaksiKeuangan::ringkasanKeuangan()['donasi']['masuk'])->toBe(75000);
    }

    $this->getJson(DonasiLink::issue($donasi)->statusUrl())
        ->assertOk()->assertJsonPath('nominal_bersih', 75000);
    $this->get(DonasiLink::issue($donasi)->invoiceUrl())
        ->assertInertia(fn (Assert $page) => $page
            ->where('donasi.nominal', 100000)
            ->where('donasi.nominal_refund', 25000)
            ->where('donasi.nominal_bersih', 75000)
            ->missing('donasi.midtrans_payload'));

    $this->actingAs(User::where('email', 'admin.midtrans@geliyat.or.id')->firstOrFail());
    $this->get(route('admin.donasi'))->assertInertia(fn (Assert $page) => $page
        ->where('stats.total_nominal_terverifikasi', 75000)
        ->where('donasi.data.0.nominal_bersih', 75000));
    $this->get(route('dashboard'))->assertInertia(fn (Assert $page) => $page
        ->where('totalDonasiMasuk', 75000)
        ->where('trenDonasiMasuk.5.total', 75000));

    foreach ([60000, 60000, 60000, 0, 0] as $expected) {
        $this->postJson(route('midtrans.webhook'), $notice)->assertOk();
        expect(Donasi::totalTerverifikasi())->toBe($expected);
    }

    expect($donasi->refresh()->status_verifikasi)->toBe(Donasi::STATUS_DIBATALKAN)
        ->and($donasi->nominal_refund)->toBe(100000)
        ->and($donasi->nominal)->toBe(100000)
        ->and($donasi->transaksi)->toBeNull();
    Mail::assertSent(DonasiInvoiceMail::class, 1);
});

test('when refund details are available only bank-confirmed entries reduce the total', function () {
    Mail::fake();
    $donasi = pendingDonationPastLocalDeadline();
    $notice = signedMidtransNotification($donasi);
    $payment = ['order_id' => $donasi->kode_donasi, 'gross_amount' => '25000.00', 'status_code' => '200'];
    $partial = $payment + ['transaction_status' => 'partial_refund', 'refund_amount' => '15000.00'];
    $confirmed = ['refund_amount' => '10000.00', 'bank_confirmed_at' => '2026-12-01 12:00:00'];
    $next = ['refund_amount' => '5000.00'];

    Http::fakeSequence('https://api.sandbox.midtrans.com/v2/'.$donasi->kode_donasi.'/status')
        ->push($payment + ['transaction_status' => 'settlement'])
        ->push($partial + ['refunds' => [$confirmed, $next]])
        ->push($partial + ['refunds' => [$confirmed, $next + ['bank_confirmed_at' => '2026-12-02 12:00:00']]])
        ->push($payment + ['transaction_status' => 'chargeback']);

    foreach ([25000, 15000, 10000, 0] as $expected) {
        $this->postJson(route('midtrans.webhook'), $notice)->assertOk();
        expect(Donasi::totalTerverifikasi())->toBe($expected);
    }
    Mail::assertSent(DonasiInvoiceMail::class, 1);
});

test('invalid partial refunds leave the original payment intact', function (array $fields) {
    Mail::fake();
    $donasi = pendingDonationPastLocalDeadline();
    $donasi->update(['status_verifikasi' => Donasi::STATUS_TERVERIFIKASI, 'verified_at' => now()]);
    fakeMidtransStatus($donasi, 'partial_refund', $fields);

    $this->postJson(route('midtrans.webhook'), signedMidtransNotification($donasi))->assertUnprocessable();
    expect($donasi->refresh()->nominal_refund)->toBe(0)
        ->and(Donasi::totalTerverifikasi())->toBe(25000);
    Mail::assertNothingSent();
})->with([
    'missing' => [[]],
    'negative' => [['refund_amount' => '-1000.00']],
    'zero' => [['refund_amount' => 0]],
    'fractional' => [['refund_amount' => '5000.01']],
    'excessive' => [['refund_amount' => '30000.00']],
    'full amount with partial status' => [['refund_amount' => '25000.00']],
    'inconsistent details' => [['refund_amount' => '5000.00', 'refunds' => [['refund_amount' => '9000.00']]]],
]);
