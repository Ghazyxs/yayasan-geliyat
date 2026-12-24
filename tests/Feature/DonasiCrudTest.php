<?php

use App\Models\AnakYatim;
use App\Models\Bidang;
use App\Models\Donasi;
use App\Models\TransaksiKeuangan;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

/**
 * Buat file JPEG valid dengan header JFIF asli tanpa bergantung pada ekstensi GD PHP.
 */
function buatFileJpgTest(string $filename = 'bukti-transfer-bsi.jpg'): UploadedFile
{
    $jpegBytes = "\xFF\xD8\xFF\xE0\x00\x10JFIF\x00\x01\x01\x01\x00\x60\x00\x60\x00\x00\xFF\xDB\x00\x43\x00"
        .str_repeat("\x08", 64)
        ."\xFF\xC0\x00\x0B\x08\x00\x01\x00\x01\x01\x01\x11\x00\xFF\xDA\x00\x08\x01\x01\x00\x00\x3F\x00\xD2\xCF\x20\xFF\xD9";

    return UploadedFile::fake()->createWithContent($filename, $jpegBytes);
}

beforeEach(function () {
    Storage::fake('local');
    Mail::fake();
    config([
        'services.midtrans.server_key' => 'test-server-key',
        'services.midtrans.signature_secret_key' => 'test-signature-secret-key',
        'services.midtrans.client_key' => 'test-client-key',
        'services.midtrans.is_production' => false,
    ]);
    Http::preventStrayRequests();
    Http::fake([
        'https://app.sandbox.midtrans.com/snap/v1/transactions' => Http::response(['token' => 'test-snap-token'], 201),
    ]);

    $this->bidangKemanusiaan = Bidang::where('kode', Bidang::KEMANUSIAAN)->firstOrFail();
    $this->bidangPendidikan = Bidang::where('kode', Bidang::PENDIDIKAN)->firstOrFail();
    $this->bidangEkonomi = Bidang::where('kode', Bidang::EKONOMI)->firstOrFail();

    $this->superAdmin = User::create([
        'name' => 'Ketua Yayasan',
        'email' => 'ketua.donasi@geliyat.or.id',
        'password' => 'secret123',
        'role' => 'super_admin',
        'bidang_id' => null,
        'is_active' => true,
    ]);

    $this->adminKemanusiaan = User::create([
        'name' => 'Admin Kemanusiaan',
        'email' => 'admin.kemanusiaan.donasi@geliyat.or.id',
        'password' => 'secret123',
        'role' => 'admin',
        'bidang_id' => $this->bidangKemanusiaan->id,
        'is_active' => true,
    ]);

    $this->adminPendidikan = User::create([
        'name' => 'Admin Pendidikan',
        'email' => 'admin.pendidikan.donasi@geliyat.or.id',
        'password' => 'secret123',
        'role' => 'admin',
        'bidang_id' => $this->bidangPendidikan->id,
        'is_active' => true,
    ]);

    $this->adminEkonomi = User::create([
        'name' => 'Admin Ekonomi',
        'email' => 'admin.ekonomi.donasi@geliyat.or.id',
        'password' => 'secret123',
        'role' => 'admin',
        'bidang_id' => $this->bidangEkonomi->id,
        'is_active' => true,
    ]);

    $this->adminTanpaBidang = User::create([
        'name' => 'Admin Tanpa Bidang',
        'email' => 'admin.nobidang.donasi@geliyat.or.id',
        'password' => 'secret123',
        'role' => 'admin',
        'bidang_id' => null,
        'is_active' => true,
    ]);

    $this->anakKemanusiaan = AnakYatim::create([
        'nik' => '3273111122220001',
        'nama_lengkap' => 'Nadia Safitri',
        'anak_ke' => 1,
        'jenis_kelamin' => 'P',
        'status_santunan' => AnakYatim::STATUS_SANTUNAN_MENUNGGU,
        'tempat_lahir' => 'Bandung',
        'tanggal_lahir' => '2015-03-10',
        'jenjang' => 'SD',
        'kelurahan' => 'Cigending',
        'alamat_detail' => 'Jl. Cigending No. 5',
        'nama_ibu_kandung' => 'Ibu Siti',
        'status_binaan' => 'aktif',
        'created_by' => $this->adminKemanusiaan->id,
    ]);
    $this->anakKemanusiaan->bidang()->attach($this->bidangKemanusiaan->id);

    $this->anakPendidikan = AnakYatim::create([
        'nik' => '3273111122220002',
        'nama_lengkap' => 'Farhan Maulana',
        'anak_ke' => 2,
        'jenis_kelamin' => 'L',
        'status_santunan' => AnakYatim::STATUS_SANTUNAN_MENUNGGU,
        'tempat_lahir' => 'Bandung',
        'tanggal_lahir' => '2012-07-22',
        'jenjang' => 'SMP',
        'kelurahan' => 'Pasanggrahan',
        'alamat_detail' => 'Jl. Pasanggrahan No. 9',
        'nama_ibu_kandung' => 'Ibu Sari',
        'status_binaan' => 'aktif',
        'created_by' => $this->adminPendidikan->id,
    ]);
    $this->anakPendidikan->bidang()->attach($this->bidangPendidikan->id);
});

test('public donor can view simplified donation page and submit preset nominal donation in waiting status without creating transaction', function () {
    // 1. Halaman publik donasi menampilkan pilihan nominal preset yang disederhanakan
    $this->get(route('donasi'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('public/donasi')
            ->has('nominalOptions', 7)
            ->where('nominalOptions', [5000, 10000, 15000, 20000, 25000, 50000, 100000])
            ->missing('rekeningList')
            ->missing('anakYatimList')
        );

    // 2. Donatur mengajukan donasi menggunakan pilihan nominal (termasuk Rp5.000) tanpa jenis_donasi, rekening_tujuan, dan bukti_transfer
    $response = $this->post(route('donasi.store'), [
        'nama_donatur' => 'Abdullah Syakir',
        'email' => 'abdullah.syakir@example.com',
        'nominal' => 5000,
        'pesan_doa' => 'Semoga ananda sehat dan semangat belajar.',
    ]);

    $response->assertRedirect(route('donasi'))
        ->assertSessionHas('success')
        ->assertSessionHas('donasi_submitted', fn (array $submitted) => $submitted['nama_donatur'] === 'Abdullah Syakir'
            && $submitted['nominal'] === 5000
            && $submitted['status_verifikasi'] === Donasi::STATUS_MENUNGGU
        );

    // 3. Donasi tersimpan di database dengan status 'menunggu'
    $donasi = Donasi::where('nama_donatur', 'Abdullah Syakir')->firstOrFail();
    expect($donasi->status_verifikasi)->toBe(Donasi::STATUS_MENUNGGU);
    expect($donasi->nominal)->toBe(5000);
    expect($donasi->email_donatur)->toBe('abdullah.syakir@example.com');
    expect($donasi->no_whatsapp)->toBeNull();
    expect($donasi->jenis_donasi)->toBe(Donasi::JENIS_DONASI_UMUM);
    expect($donasi->rekening_tujuan)->toBe(Donasi::REKENING_DEFAULT_PUBLIK);
    expect($donasi->anak_yatim_id)->toBeNull();
    expect($donasi->bukti_transfer)->toBeNull();
    expect($donasi->verified_by)->toBeNull();
    expect($donasi->verified_at)->toBeNull();

    // 4. Nominal kustom (bebas) kini diterima selama memenuhi batas minimal (>= Rp1.000)
    $this->from(route('donasi'))->post(route('donasi.store'), [
        'nama_donatur' => 'Donatur Nominal Bebas',
        'email' => 'bebas@example.com',
        'nominal' => 12000,
    ])->assertRedirect(route('donasi'))
        ->assertSessionHasNoErrors();

    // 4b. Nominal di bawah batas minimal (kurang dari Rp1.000) ditolak oleh validasi
    $this->from(route('donasi'))->post(route('donasi.store'), [
        'nama_donatur' => 'Donatur Di Bawah Batas',
        'email' => 'dibawah@example.com',
        'nominal' => 500,
    ])->assertRedirect(route('donasi'))
        ->assertSessionHasErrors('nominal');

    // 4c. Nama donatur mengandung angka ditolak oleh validasi
    $this->from(route('donasi'))->post(route('donasi.store'), [
        'nama_donatur' => 'Rafi Ghazy 202',
        'email' => 'rafi@example.com',
        'nominal' => 10000,
    ])->assertRedirect(route('donasi'))
        ->assertSessionHasErrors('nama_donatur');

    // 5. Donasi berstatus menunggu TIDAK menghasilkan transaksi pemasukan
    expect(TransaksiKeuangan::count())->toBe(0);
    expect(TransaksiKeuangan::saldo())->toBe(0);
    expect(Donasi::totalTerverifikasi())->toBe(0);
});

test('file upload validation rejects invalid mime types, oversized files, and malicious filenames', function () {
    // 1. File bukan gambar/PDF (mis. script .php atau .exe) ditolak
    $maliciousPhp = UploadedFile::fake()->create('shell.php', 100, 'application/x-php');

    $this->from(route('donasi'))->post(route('donasi.store'), [
        'nama_donatur' => 'Penyerang',
        'email' => 'penyerang1@example.com',
        'jenis_donasi' => Donasi::JENIS_DONASI_UMUM,
        'rekening_tujuan' => 'BSI - 7256194821',
        'nominal' => 50000,
        'bukti_transfer' => $maliciousPhp,
    ])->assertRedirect(route('donasi'))
        ->assertSessionHasErrors('bukti_transfer');

    // 2. File dengan double extension berbahaya (mis. bukti.php.jpg) ditolak
    $doubleExtFile = buatFileJpgTest('bukti.php.jpg');

    $this->from(route('donasi'))->post(route('donasi.store'), [
        'nama_donatur' => 'Penyerang Kedua',
        'email' => 'penyerang2@example.com',
        'jenis_donasi' => Donasi::JENIS_DONASI_UMUM,
        'rekening_tujuan' => 'BSI - 7256194821',
        'nominal' => 50000,
        'bukti_transfer' => $doubleExtFile,
    ])->assertRedirect(route('donasi'))
        ->assertSessionHasErrors('bukti_transfer');

    // 3. Ukuran file > 5 MB (5120 KB) ditolak
    $oversizedFile = UploadedFile::fake()->create('resi-besar.pdf', 6000, 'application/pdf');

    $this->from(route('donasi'))->post(route('donasi.store'), [
        'nama_donatur' => 'Donatur File Besar',
        'email' => 'filebesar@example.com',
        'jenis_donasi' => Donasi::JENIS_DONASI_UMUM,
        'rekening_tujuan' => 'BSI - 7256194821',
        'nominal' => 50000,
        'bukti_transfer' => $oversizedFile,
    ])->assertRedirect(route('donasi'))
        ->assertSessionHasErrors('bukti_transfer');

    expect(Donasi::count())->toBe(0);
});

test('authorized admin can verify donation without creating a cash transaction and cannot verify twice', function () {
    $buktiPath = buatFileJpgTest('bukti.jpg')->storeAs('bukti-transfer/2026/11', 'bukti-test.jpg', 'local');

    $donasi = Donasi::create([
        'kode_donasi' => 'DON-20261103-VER001',
        'nama_donatur' => 'Ibu Hj. Rahmawati',
        'no_whatsapp' => '081322334455',
        'jenis_donasi' => Donasi::JENIS_ORANG_TUA_ASUH,
        'anak_yatim_id' => $this->anakKemanusiaan->id,
        'rekening_tujuan' => 'BSI - 7256194821',
        'nominal' => 500000,
        'bukti_transfer' => $buktiPath,
        'status_verifikasi' => Donasi::STATUS_MENUNGGU,
    ]);

    // Admin Kemanusiaan memverifikasi donasi
    $this->actingAs($this->adminKemanusiaan)
        ->post(route('admin.donasi.verify', $donasi->id), [
            'catatan_verifikasi' => 'Dana masuk di mutasi rekening BSI.',
        ])
        ->assertRedirect(route('admin.donasi'))
        ->assertSessionHas('success');

    $donasi->refresh();
    expect($donasi->status_verifikasi)->toBe(Donasi::STATUS_TERVERIFIKASI);
    expect($donasi->verified_by)->toBe($this->adminKemanusiaan->id);
    expect($donasi->verified_at)->not->toBeNull();
    expect($donasi->catatan_verifikasi)->toBe('Dana masuk di mutasi rekening BSI.');

    expect($donasi->transaksi)->toBeNull();

    // Percobaan verifikasi ulang oleh Super Admin atau Admin ditolak (anti duplikasi transaksi)
    $this->actingAs($this->superAdmin)
        ->postJson(route('admin.donasi.verify', $donasi->id))
        ->assertStatus(422);

    expect(TransaksiKeuangan::count())->toBe(0);
    expect(TransaksiKeuangan::saldo())->toBe(0);
});

test('cancelling a verified donation is restricted to super admin and voids the associated transaction', function () {
    $donasi = Donasi::create([
        'kode_donasi' => 'DON-20261103-CAN001',
        'nama_donatur' => 'Bpk. Kurniawan',
        'no_whatsapp' => '081299887766',
        'jenis_donasi' => Donasi::JENIS_ORANG_TUA_ASUH,
        'anak_yatim_id' => $this->anakKemanusiaan->id,
        'rekening_tujuan' => 'BSI - 7256194821',
        'nominal' => 400000,
        'status_verifikasi' => Donasi::STATUS_MENUNGGU,
    ]);

    Donasi::verifikasi($donasi->id, $this->adminKemanusiaan);
    // Snapshot buku kas yang dibuat oleh versi lama aplikasi.
    TransaksiKeuangan::create([
        'kode_transaksi' => 'TRX-LEGACY-DONASI',
        'tipe' => TransaksiKeuangan::TIPE_PEMASUKAN,
        'sumber_dana' => TransaksiKeuangan::SUMBER_DONASI,
        'kategori' => 'Donasi Terverifikasi',
        'nominal' => $donasi->nominal,
        'tanggal_transaksi' => now()->toDateString(),
        'donasi_id' => $donasi->id,
        'keterangan' => 'Riwayat verifikasi',
        'created_by' => $this->superAdmin->id,
    ]);
    expect(TransaksiKeuangan::saldo())->toBe(0);
    expect(Donasi::totalTerverifikasi())->toBe(400000);

    // 1. Admin biasa DITOLAK (403 Forbidden) ketika mencoba membatalkan donasi terverifikasi
    $this->actingAs($this->adminKemanusiaan)
        ->post(route('admin.donasi.cancel', $donasi->id), [
            'catatan_verifikasi' => 'Coba batalkan sebagai admin',
        ])
        ->assertForbidden();

    expect($donasi->fresh()->status_verifikasi)->toBe(Donasi::STATUS_TERVERIFIKASI);
    expect(TransaksiKeuangan::saldo())->toBe(0);

    // 2. Super Admin BERHASIL membatalkan donasi terverifikasi
    $this->actingAs($this->superAdmin)
        ->post(route('admin.donasi.cancel', $donasi->id), [
            'catatan_verifikasi' => 'Koreksi salah nominal pencatatan transfer.',
        ])
        ->assertRedirect(route('admin.donasi'))
        ->assertSessionHas('success');

    $donasi->refresh();
    expect($donasi->status_verifikasi)->toBe(Donasi::STATUS_DIBATALKAN);
    expect($donasi->catatan_verifikasi)->toContain('Koreksi salah nominal pencatatan transfer.');

    // Transaksi terkait tidak dihapus tetapi berstatus VOID
    $transaksi = $donasi->transaksi()->first();
    expect($transaksi)->not->toBeNull();
    expect($transaksi->status_transaksi)->toBe(TransaksiKeuangan::STATUS_VOID);

    // Saldo kas dan total donasi terverifikasi kembali menjadi 0
    expect(TransaksiKeuangan::saldo())->toBe(0);
    expect(Donasi::totalTerverifikasi())->toBe(0);
});

test('active admins can list view and verify manual donations across bidang', function () {
    $donasiAnakKemanusiaan = Donasi::create([
        'kode_donasi' => 'DON-BID-KEM01',
        'nama_donatur' => 'Donatur Anak Kemanusiaan',
        'no_whatsapp' => '081111111111',
        'jenis_donasi' => Donasi::JENIS_ORANG_TUA_ASUH,
        'anak_yatim_id' => $this->anakKemanusiaan->id,
        'rekening_tujuan' => 'BSI - 7256194821',
        'nominal' => 300000,
        'status_verifikasi' => Donasi::STATUS_MENUNGGU,
    ]);

    $donasiAnakPendidikan = Donasi::create([
        'kode_donasi' => 'DON-BID-PEN01',
        'nama_donatur' => 'Donatur Anak Pendidikan',
        'no_whatsapp' => '082222222222',
        'jenis_donasi' => Donasi::JENIS_BIMBEL_SINAR,
        'anak_yatim_id' => $this->anakPendidikan->id,
        'rekening_tujuan' => 'BSI - 7256194821',
        'nominal' => 200000,
        'status_verifikasi' => Donasi::STATUS_MENUNGGU,
    ]);

    // 1. Admin Pendidikan dapat mengakses dan memverifikasi donasi anak Kemanusiaan
    $this->actingAs($this->adminPendidikan)
        ->getJson(route('admin.donasi.show', $donasiAnakKemanusiaan->id))
        ->assertOk();

    $this->actingAs($this->adminPendidikan)
        ->post(route('admin.donasi.verify', $donasiAnakKemanusiaan->id))
        ->assertSessionHas('success');
    expect($donasiAnakKemanusiaan->fresh()->status_verifikasi)->toBe(Donasi::STATUS_TERVERIFIKASI);

    // 2. Admin Ekonomi memiliki hak akses yang sama
    $this->actingAs($this->adminEkonomi)
        ->getJson(route('admin.donasi.show', $donasiAnakPendidikan->id))
        ->assertOk();

    $this->actingAs($this->adminEkonomi)
        ->post(route('admin.donasi.verify', $donasiAnakPendidikan->id))
        ->assertSessionHas('success');
    expect($donasiAnakPendidikan->fresh()->status_verifikasi)->toBe(Donasi::STATUS_TERVERIFIKASI);

    // 3. Admin tanpa afiliasi juga dapat membuka daftar
    $this->actingAs($this->adminTanpaBidang)
        ->get(route('admin.donasi'))
        ->assertOk();

    // 4. Daftar Admin Pendidikan mencakup kedua bidang
    $this->actingAs($this->adminPendidikan)
        ->get(route('admin.donasi'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/donasi/index')
            ->has('donasi.data', 2)
        );

    // 5. Super Admin dapat melihat dan mengakses seluruh donasi lintas bidang
    $this->actingAs($this->superAdmin)
        ->get(route('admin.donasi'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/donasi/index')
            ->has('donasi.data', 2)
        );

    $this->actingAs($this->superAdmin)
        ->getJson(route('admin.donasi.show', $donasiAnakKemanusiaan->id))
        ->assertOk();

    $this->actingAs($this->superAdmin)
        ->getJson(route('admin.donasi.show', $donasiAnakPendidikan->id))
        ->assertOk();
});

test('proof of transfer file is protected and cannot be accessed without proper authorization', function () {
    $buktiPath = buatFileJpgTest('resi-rahasia.jpg')->storeAs('bukti-transfer/2026/11', 'resi-rahasia.jpg', 'local');

    $donasiAnakKemanusiaan = Donasi::create([
        'kode_donasi' => 'DON-FILE-001',
        'nama_donatur' => 'Donatur Privasi',
        'no_whatsapp' => '081234560000',
        'jenis_donasi' => Donasi::JENIS_ORANG_TUA_ASUH,
        'anak_yatim_id' => $this->anakKemanusiaan->id,
        'rekening_tujuan' => 'BSI - 7256194821',
        'nominal' => 500000,
        'bukti_transfer' => $buktiPath,
        'status_verifikasi' => Donasi::STATUS_MENUNGGU,
    ]);

    // 1. Pengunjung belum login (guest) ditolak / dialihkan ke halaman login
    $this->get(route('admin.donasi.bukti', $donasiAnakKemanusiaan->id))
        ->assertRedirect(route('login'));

    // 2. Admin Pendidikan dapat membuka bukti transfer lintas bidang
    $this->actingAs($this->adminPendidikan)
        ->get(route('admin.donasi.bukti', $donasiAnakKemanusiaan->id))
        ->assertOk();

    // 3. Admin tanpa afiliasi dapat membuka bukti transfer
    $this->actingAs($this->adminTanpaBidang)
        ->get(route('admin.donasi.bukti', $donasiAnakKemanusiaan->id))
        ->assertOk();

    // 4. Admin Kemanusiaan yang berwenang berhasil mengakses bukti transfer (200 OK)
    $this->actingAs($this->adminKemanusiaan)
        ->get(route('admin.donasi.bukti', $donasiAnakKemanusiaan->id))
        ->assertOk();

    // 5. Super Admin berhasil mengakses bukti transfer (200 OK)
    $this->actingAs($this->superAdmin)
        ->get(route('admin.donasi.bukti', $donasiAnakKemanusiaan->id))
        ->assertOk();
});

test('total donation and financial income do not experience double counting across all donation statuses', function () {
    // 1. Donasi Menunggu (Rp 150.000) -> tidak dihitung
    $donasiMenunggu = Donasi::create([
        'kode_donasi' => 'DON-CALC-001',
        'nama_donatur' => 'Donatur Menunggu',
        'no_whatsapp' => '081100000001',
        'jenis_donasi' => Donasi::JENIS_DONASI_UMUM,
        'rekening_tujuan' => 'BSI - 7256194821',
        'nominal' => 150000,
        'status_verifikasi' => Donasi::STATUS_MENUNGGU,
    ]);

    // 2. Donasi Ditolak (Rp 250.000) -> tidak dihitung
    Donasi::create([
        'kode_donasi' => 'DON-CALC-002',
        'nama_donatur' => 'Donatur Ditolak',
        'no_whatsapp' => '081100000002',
        'jenis_donasi' => Donasi::JENIS_DONASI_UMUM,
        'rekening_tujuan' => 'BSI - 7256194821',
        'nominal' => 250000,
        'status_verifikasi' => Donasi::STATUS_DITOLAK,
        'catatan_verifikasi' => 'Pembayaran ditolak oleh Midtrans.',
    ]);

    // 3. Donasi Terverifikasi 1 (Rp 500.000) -> dihitung 1x
    $donasiValid1 = Donasi::create([
        'kode_donasi' => 'DON-CALC-003',
        'nama_donatur' => 'Donatur Valid 1',
        'no_whatsapp' => '081100000003',
        'jenis_donasi' => Donasi::JENIS_DONASI_UMUM,
        'rekening_tujuan' => 'BSI - 7256194821',
        'nominal' => 500000,
        'status_verifikasi' => Donasi::STATUS_MENUNGGU,
    ]);
    Donasi::verifikasi($donasiValid1->id, $this->adminKemanusiaan);

    // 4. Donasi Terverifikasi 2 (Rp 300.000) lalu Dibatalkan (Void) -> tidak dihitung
    $donasiVoid = Donasi::create([
        'kode_donasi' => 'DON-CALC-004',
        'nama_donatur' => 'Donatur Void',
        'no_whatsapp' => '081100000004',
        'jenis_donasi' => Donasi::JENIS_ZAKAT,
        'rekening_tujuan' => 'BSI - 7256194821',
        'nominal' => 300000,
        'status_verifikasi' => Donasi::STATUS_MENUNGGU,
    ]);
    Donasi::verifikasi($donasiVoid->id, $this->adminKemanusiaan);
    Donasi::batalkan($donasiVoid->id, $this->superAdmin, 'Salah input nominal');

    // 5. Transaksi pemasukan non-donasi langsung di buku kas (Rp 200.000)
    TransaksiKeuangan::create([
        'kode_transaksi' => 'TRX-MANUAL-001',
        'sumber_dana' => TransaksiKeuangan::SUMBER_OPERASIONAL,
        'tipe' => TransaksiKeuangan::TIPE_PEMASUKAN,
        'kategori' => 'Hibah Operasional',
        'nominal' => 200000,
        'tanggal_transaksi' => now()->toDateString(),
        'donasi_id' => null,
        'status_transaksi' => TransaksiKeuangan::STATUS_VALID,
        'keterangan' => 'Hibah operasional yayasan',
        'created_by' => $this->superAdmin->id,
    ]);

    // Total donasi terverifikasi HANYA menghitung donasiValid1 (Rp 500.000)
    expect(Donasi::totalTerverifikasi())->toBe(500000);

    // Hanya hibah operasional masuk ke kas.
    $totalPemasukanValid = (int) TransaksiKeuangan::query()->valid()->pemasukan()->sum('nominal');
    expect($totalPemasukanValid)->toBe(200000);
    expect(TransaksiKeuangan::saldo())->toBe(200000);

    // Verifikasi stats yang dikirim ke halaman Inertia admin/donasi/index (tanpa kategori ditolak)
    $this->actingAs($this->superAdmin)
        ->get(route('admin.donasi'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('donasi.data', 2)
            ->where('donasi.data.0.status_verifikasi', Donasi::STATUS_TERVERIFIKASI)
            ->where('donasi.data.1.status_verifikasi', Donasi::STATUS_MENUNGGU)
            ->where('stats.total', 4)
            ->where('stats.menunggu', 1)
            ->where('stats.terverifikasi', 1)
            ->where('stats.dibatalkan', 1)
            ->missing('stats.ditolak')
            ->where('stats.total_nominal_terverifikasi', 500000)
            ->where('stats.nominal_menunggu', 150000)
        );
    $this->get(route('admin.donasi', ['status_verifikasi' => 'semua']))
        ->assertInertia(fn (Assert $page) => $page->has('donasi.data', 4));

    $this->get(route('admin.donasi', ['status_verifikasi' => Donasi::STATUS_DIBATALKAN]))
        ->assertInertia(fn (Assert $page) => $page->has('donasi.data', 1)->where('donasi.data.0.id', $donasiVoid->id));

});

test('super admin cannot manually change a Midtrans donation status', function (string $action, string $status) {
    $donasi = Donasi::create([
        'kode_donasi' => Donasi::generateKodeDonasi(),
        'nama_donatur' => 'Donatur Midtrans',
        'jenis_donasi' => Donasi::JENIS_DONASI_UMUM,
        'rekening_tujuan' => Donasi::REKENING_DEFAULT_PUBLIK,
        'nominal' => 150000,
        'metode_pembayaran' => Donasi::METODE_MIDTRANS,
        'status_verifikasi' => $status,
    ]);

    $this->actingAs($this->superAdmin)
        ->postJson(route('admin.donasi.'.$action, $donasi), ['catatan_verifikasi' => 'Koreksi status donasi'])
        ->assertForbidden();

    expect($donasi->refresh()->status_verifikasi)->toBe($status);

    $this->get(route('admin.donasi.show', $donasi))
        ->assertInertia(fn (Assert $page) => $page
            ->where('donasi.can_verify', false)
            ->where('donasi.can_cancel', false));
})->with([
    'verify pending checkout' => ['verify', Donasi::STATUS_MENUNGGU],
    'cancel a paid order' => ['cancel', Donasi::STATUS_TERVERIFIKASI],
]);

test('manual donation rejects invalid donor names', function (string $name) {
    $this->actingAs($this->superAdmin)
        ->post(route('admin.donasi.store'), ['nama_donatur' => $name, 'nominal' => 75000])
        ->assertSessionHasErrors(['nama_donatur' => 'Nama donatur hanya boleh berisi huruf dan spasi.']);

    $this->assertDatabaseMissing('donasi', ['nama_donatur' => $name]);
})->with(['Budi123', 'Budi@']);

test('admin can manually record donation without optional fields, assign donations across bidang, and filter by payment method', function () {
    // 1. Admin Pendidikan dapat mencatat donasi untuk anak Kemanusiaan
    $this->actingAs($this->adminPendidikan)
        ->post(route('admin.donasi.store'), [
            'nama_donatur' => 'Donasi Antarbidang',
            'anak_yatim_id' => $this->anakKemanusiaan->id,
            'nominal' => 200000,
        ])
        ->assertRedirect(route('admin.donasi'))
        ->assertSessionHas('success');

    $this->assertDatabaseHas('donasi', [
        'nama_donatur' => 'Donasi Antarbidang',
        'anak_yatim_id' => $this->anakKemanusiaan->id,
    ]);

    // 2. Admin Pendidikan berhasil mencatat donasi manual TANPA no_whatsapp, rekening_tujuan, jenis_donasi, maupun bukti_transfer
    $this->actingAs($this->adminPendidikan)
        ->post(route('admin.donasi.store'), [
            'nama_donatur' => 'Ibu Kartika Sari',
            'no_whatsapp' => '',
            'anak_yatim_id' => $this->anakPendidikan->id,
            'nominal' => 275000,
            'pesan_doa' => 'Semoga bermanfaat untuk pendidikan adik-adik.',
        ])
        ->assertRedirect(route('admin.donasi'))
        ->assertSessionHas('success');

    $recorded = Donasi::where('nama_donatur', 'Ibu Kartika Sari')->firstOrFail();
    expect($recorded->no_whatsapp)->toBeNull();
    expect($recorded->rekening_tujuan)->toBe('Donasi Manual');
    expect($recorded->metode_pembayaran)->toBe(Donasi::METODE_MANUAL);
    expect($recorded->bukti_transfer)->toBeNull();
    expect($recorded->status_verifikasi)->toBe(Donasi::STATUS_TERVERIFIKASI);
    expect($recorded->verified_by)->toBe($this->adminPendidikan->id);
    expect($recorded->verified_at)->not->toBeNull();

    // Buat 1 transaksi Midtrans pembanding
    Donasi::create([
        'kode_donasi' => 'DON-MID-FILTER-01',
        'nama_donatur' => 'Donatur Midtrans',
        'email_donatur' => 'midtrans@example.com',
        'jenis_donasi' => Donasi::JENIS_DONASI_UMUM,
        'rekening_tujuan' => Donasi::REKENING_DEFAULT_PUBLIK,
        'nominal' => 150000,
        'metode_pembayaran' => Donasi::METODE_MIDTRANS,
        'midtrans_payment_type' => 'qris',
        'status_verifikasi' => Donasi::STATUS_MENUNGGU,
    ]);

    // 3. Filter pencarian & filter metode_pembayaran berjalan akurat
    $this->actingAs($this->superAdmin)
        ->get(route('admin.donasi', [
            'search' => 'Kartika',
            'metode_pembayaran' => Donasi::METODE_MANUAL,
            'status_verifikasi' => Donasi::STATUS_TERVERIFIKASI,
        ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('donasi.data', 1)
            ->where('donasi.data.0.nama_donatur', 'Ibu Kartika Sari')
            ->where('donasi.data.0.nominal', 275000)
            ->where('donasi.data.0.can_verify', false)
            ->where('donasi.data.0.can_cancel', true)
        );

    $this->actingAs($this->superAdmin)
        ->get(route('admin.donasi', [
            'metode_pembayaran' => Donasi::METODE_MIDTRANS,
        ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('donasi.data', 1)
            ->where('donasi.data.0.kode_donasi', 'DON-MID-FILTER-01')
        );
});

test('super admin can view dedicated create and show donasi inertia pages', function () {
    $donasi = Donasi::create([
        'kode_donasi' => 'DON-PAGE-01',
        'nama_donatur' => 'H. Sulaiman',
        'jenis_donasi' => Donasi::JENIS_DONASI_UMUM,
        'rekening_tujuan' => 'Donasi Manual',
        'nominal' => 300000,
        'metode_pembayaran' => Donasi::METODE_MANUAL,
        'status_verifikasi' => Donasi::STATUS_MENUNGGU,
    ]);

    $this->actingAs($this->superAdmin)
        ->get(route('admin.donasi.create'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/donasi/create')
            ->where('nominalOptions', Donasi::NOMINAL_PILIHAN_PUBLIK)
        );

    $this->actingAs($this->superAdmin)
        ->get(route('admin.donasi.show', $donasi))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/donasi/show')
            ->where('donasi.kode_donasi', 'DON-PAGE-01')
            ->where('donasi.nama_donatur', 'H. Sulaiman')
        );
});

test('public donation page includes csrf meta tag and shared csrf_token prop', function () {
    $response = $this->get(route('donasi'));

    $response->assertOk()
        ->assertSee('<meta name="csrf-token"', false)
        ->assertInertia(fn (Assert $page) => $page
            ->component('public/donasi')
            ->where('csrf_token', fn ($token) => is_string($token) && $token !== '')
        );
});

test('public donation submission ignores anak_yatim_id enumeration and enforces rate limiting', function () {
    // 1. Mengirim anak_yatim_id tidak valid TIDAK membocorkan error eksistensi anak & tidak terikat ke anak manapun
    $this->post(route('donasi.store'), [
        'nama_donatur' => 'Donatur Publik',
        'email' => 'donatur.publik@example.com',
        'nominal' => 10000,
        'anak_yatim_id' => 999999,
    ])
        ->assertRedirect(route('donasi'))
        ->assertSessionHasNoErrors();

    $donasi = Donasi::where('email_donatur', 'donatur.publik@example.com')->firstOrFail();
    expect($donasi->anak_yatim_id)->toBeNull();

    // 2. Mengirim lebih dari 3 kali ke email tujuan yang sama dalam 1 menit dibatasi (429 Too Many Requests)
    for ($i = 0; $i < 2; $i++) {
        $this->post(route('donasi.store'), [
            'nama_donatur' => 'Donatur Publik',
            'email' => 'donatur.publik@example.com',
            'nominal' => 10000,
        ])->assertRedirect(route('donasi'));
    }

    $this->post(route('donasi.store'), [
        'nama_donatur' => 'Donatur Publik',
        'email' => 'donatur.publik@example.com',
        'nominal' => 10000,
    ])->assertTooManyRequests();
});
