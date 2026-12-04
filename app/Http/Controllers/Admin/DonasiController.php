<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Donasi\CancelDonasiRequest;
use App\Http\Requests\Donasi\StoreAdminDonasiRequest;
use App\Http\Requests\Donasi\VerifyDonasiRequest;
use App\Models\AnakYatim;
use App\Models\Donasi;
use App\Models\RekeningYayasan;
use App\Models\User;
use DomainException;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class DonasiController extends Controller
{
    /**
     * Tampilkan halaman daftar donasi sesuai cakupan bidang pengguna.
     */
    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', Donasi::class);

        $user = $request->user();
        $user->loadMissing('bidang');

        $search = trim((string) $request->input('search', ''));
        $statusVerifikasi = (string) $request->input('status_verifikasi', '');
        $metodePembayaran = (string) $request->input('metode_pembayaran', '');
        $jenisDonasi = (string) $request->input('jenis_donasi', '');
        $tanggalDari = (string) $request->input('tanggal_dari', '');
        $tanggalSampai = (string) $request->input('tanggal_sampai', '');
        $tanggal = (string) $request->input('tanggal', '');

        $baseQuery = Donasi::query()->visibleTo($user);

        // Statistik berdasarkan cakupan data yang berhak dilihat user.
        // Total donasi hanya menghitung donasi yang berstatus terverifikasi.
        $statsRow = (clone $baseQuery)
            ->toBase()
            ->selectRaw(
                'COUNT(*) as total,
                SUM(CASE WHEN status_verifikasi = ? THEN 1 ELSE 0 END) as menunggu,
                SUM(CASE WHEN status_verifikasi = ? THEN 1 ELSE 0 END) as terverifikasi,
                SUM(CASE WHEN status_verifikasi = ? THEN 1 ELSE 0 END) as dibatalkan,
                COALESCE(SUM(CASE WHEN status_verifikasi = ? THEN nominal ELSE 0 END), 0) as total_nominal_terverifikasi,
                COALESCE(SUM(CASE WHEN status_verifikasi = ? THEN nominal ELSE 0 END), 0) as nominal_menunggu',
                [
                    Donasi::STATUS_MENUNGGU,
                    Donasi::STATUS_TERVERIFIKASI,
                    Donasi::STATUS_DIBATALKAN,
                    Donasi::STATUS_TERVERIFIKASI,
                    Donasi::STATUS_MENUNGGU,
                ]
            )
            ->first();

        $stats = [
            'total' => (int) ($statsRow->total ?? 0),
            'menunggu' => (int) ($statsRow->menunggu ?? 0),
            'terverifikasi' => (int) ($statsRow->terverifikasi ?? 0),
            'dibatalkan' => (int) ($statsRow->dibatalkan ?? 0),
            'total_nominal_terverifikasi' => (int) ($statsRow->total_nominal_terverifikasi ?? 0),
            'nominal_menunggu' => (int) ($statsRow->nominal_menunggu ?? 0),
        ];

        $query = clone $baseQuery;

        if ($search !== '') {
            $like = "%{$search}%";
            $query->where(function (Builder $q) use ($like) {
                $q->where('kode_donasi', 'like', $like)
                    ->orWhere('nama_donatur', 'like', $like)
                    ->orWhere('email_donatur', 'like', $like)
                    ->orWhere('no_whatsapp', 'like', $like)
                    ->orWhere('rekening_tujuan', 'like', $like)
                    ->orWhere('midtrans_payment_type', 'like', $like)
                    ->orWhere('pesan_doa', 'like', $like)
                    ->orWhere('catatan_verifikasi', 'like', $like)
                    ->orWhereHas('anakYatim', function (Builder $sub) use ($like) {
                        $sub->where('nama_lengkap', 'like', $like);
                    });
            });
        }

        if (in_array($statusVerifikasi, Donasi::STATUS_LIST, true)) {
            $query->where('status_verifikasi', $statusVerifikasi);
        } elseif ($statusVerifikasi !== 'semua') {
            $statusVerifikasi = '';
            $query->whereIn('status_verifikasi', [Donasi::STATUS_MENUNGGU, Donasi::STATUS_TERVERIFIKASI]);
        }

        if ($metodePembayaran !== '' && in_array($metodePembayaran, [Donasi::METODE_MIDTRANS, Donasi::METODE_MANUAL], true)) {
            $query->where('metode_pembayaran', $metodePembayaran);
        }

        if ($jenisDonasi !== '' && in_array($jenisDonasi, Donasi::JENIS_DONASI_LIST, true)) {
            $query->where('jenis_donasi', $jenisDonasi);
        }

        if ($tanggal !== '') {
            $query->whereDate('created_at', $tanggal);
        }

        if ($tanggalDari !== '') {
            $query->whereDate('created_at', '>=', $tanggalDari);
        }

        if ($tanggalSampai !== '') {
            $query->whereDate('created_at', '<=', $tanggalSampai);
        }

        $donasi = $query
            ->with([
                'anakYatim:id,nama_lengkap,jenjang,kelurahan',
                'anakYatim.bidang:id,kode,nama',
                'verifikator:id,name',
                'transaksi:id,donasi_id,kode_transaksi,tipe,kategori,nominal,status_transaksi,tanggal_transaksi,keterangan',
            ])
            ->latest('id')
            ->paginate(10)
            ->withQueryString()
            ->through(fn (Donasi $item) => $this->formatDonasiItem($item, $user));

        return Inertia::render('admin/donasi/index', [
            'donasi' => $donasi,
            'stats' => $stats,
            'filters' => [
                'search' => $search,
                'status_verifikasi' => $statusVerifikasi,
                'metode_pembayaran' => $metodePembayaran,
                'tanggal_dari' => $tanggalDari,
                'tanggal_sampai' => $tanggalSampai,
                'tanggal' => $tanggal,
            ],
            'permissions' => [
                'is_super_admin' => $user->isSuperAdmin(),
                'can_create' => Gate::forUser($user)->allows('create', Donasi::class),
                'user_bidang' => $user->bidang ? [
                    'id' => $user->bidang->id,
                    'kode' => $user->bidang->kode,
                    'nama' => $user->bidang->nama,
                ] : null,
            ],
        ]);
    }

    /**
     * Tampilkan halaman catat donasi manual.
     */
    public function create(): Response
    {
        Gate::authorize('create', Donasi::class);

        return Inertia::render('admin/donasi/create', [
            'nominalOptions' => Donasi::NOMINAL_PILIHAN_PUBLIK,
        ]);
    }

    /**
     * Catat pengajuan donasi manual baru melalui dashboard admin dengan status menunggu.
     */
    public function store(StoreAdminDonasiRequest $request): RedirectResponse
    {
        Gate::authorize('create', Donasi::class);

        $validated = $request->validated();

        $anakYatimId = null;
        if (! empty($validated['anak_yatim_id'])) {
            $anak = AnakYatim::query()->findOrFail((int) $validated['anak_yatim_id']);
            Gate::authorize('view', $anak);
            $anakYatimId = $anak->id;
        }

        $buktiPath = null;
        if ($request->hasFile('bukti_transfer')) {
            $file = $request->file('bukti_transfer');
            $ext = strtolower((string) ($file->guessExtension() ?: $file->getClientOriginalExtension()));
            if (! in_array($ext, ['jpg', 'jpeg', 'png', 'webp', 'pdf'], true)) {
                $ext = 'jpg';
            }

            $filename = Str::uuid()->toString().'.'.$ext;
            $buktiPath = $file->storeAs('bukti-transfer/'.now()->format('Y/m'), $filename, 'local');
        }

        $jenisDonasi = ! empty($validated['jenis_donasi'])
            ? $validated['jenis_donasi']
            : Donasi::JENIS_DONASI_UMUM;

        $rekeningTujuan = ! empty($validated['rekening_tujuan'])
            ? trim($validated['rekening_tujuan'])
            : 'Donasi Manual';

        $rekening = null;
        if (! empty($validated['rekening_id'])) {
            $rekening = RekeningYayasan::query()->find((int) $validated['rekening_id']);
        } elseif (! empty($validated['rekening_tujuan'])) {
            $rekening = RekeningYayasan::where(function ($query) use ($validated) {
                $query->whereRaw("CONCAT(nama_bank, ' - ', nomor_rekening) = ?", [trim($validated['rekening_tujuan'])])
                    ->orWhere('nomor_rekening', trim($validated['rekening_tujuan']));
            })->first();
        }

        $adminId = $request->user()->getKey();
        $donasi = DB::transaction(function () use ($validated, $anakYatimId, $buktiPath, $jenisDonasi, $rekeningTujuan, $rekening, $adminId) {
            $attributes = [
                'kode_donasi' => Donasi::generateKodeDonasi(),
                'nama_donatur' => trim($validated['nama_donatur']),
                'no_whatsapp' => ! empty($validated['no_whatsapp']) ? trim($validated['no_whatsapp']) : null,
                'email_donatur' => ! empty($validated['email']) ? trim($validated['email']) : null,
                'jenis_donasi' => $jenisDonasi,
                'anak_yatim_id' => $anakYatimId,
                'rekening_tujuan' => $rekeningTujuan,
                'nominal' => (int) $validated['nominal'],
                'pesan_doa' => ! empty($validated['pesan_doa']) ? trim($validated['pesan_doa']) : null,
                'bukti_transfer' => $buktiPath,
                'metode_pembayaran' => Donasi::METODE_MANUAL,
                'status_verifikasi' => Donasi::STATUS_TERVERIFIKASI,
                'verified_at' => now(),
                'verified_by' => $adminId,
            ];

            Donasi::terapkanSnapshotRekening($attributes, $rekening);

            return Donasi::create($attributes);
        });

        return redirect()
            ->route('admin.donasi')
            ->with('success', "Penerimaan donasi {$donasi->kode_donasi} berhasil dicatat.");
    }

    /**
     * Tampilkan detail donasi beserta informasi verifikasi & transaksi terkait.
     */
    public function show(Request $request, Donasi $donasi): Response|JsonResponse
    {
        Gate::authorize('view', $donasi);

        $donasi->load([
            'anakYatim:id,nama_lengkap,jenjang,kelurahan',
            'anakYatim.bidang:id,kode,nama',
            'verifikator:id,name',
            'transaksi:id,donasi_id,kode_transaksi,tipe,kategori,nominal,status_transaksi,tanggal_transaksi,keterangan',
        ]);

        if ($request->expectsJson() && ! $request->header('X-Inertia')) {
            return response()->json([
                'status' => 'success',
                'data' => $this->formatDonasiItem($donasi, $request->user()),
            ]);
        }

        return Inertia::render('admin/donasi/show', [
            'donasi' => $this->formatDonasiItem($donasi, $request->user()),
        ]);
    }

    /**
     * Sajikan file bukti transfer secara aman (hanya pengguna yang lolos otorisasi view donasi).
     */
    public function buktiTransfer(Donasi $donasi): StreamedResponse
    {
        Gate::authorize('view', $donasi);

        if (
            $donasi->bukti_transfer === null
            || $donasi->bukti_transfer === ''
            || ! Storage::disk('local')->exists($donasi->bukti_transfer)
        ) {
            abort(404, 'Bukti transfer tidak ditemukan.');
        }

        return Storage::disk('local')->response(
            $donasi->bukti_transfer,
            basename($donasi->bukti_transfer),
            [
                'X-Content-Type-Options' => 'nosniff',
                'Cache-Control' => 'private, no-store, no-cache, must-revalidate',
            ]
        );
    }

    /**
     * Verifikasi donasi berstatus menunggu.
     */
    public function verify(VerifyDonasiRequest $request, Donasi $donasi): RedirectResponse|JsonResponse
    {
        Gate::authorize('verify', $donasi);

        try {
            $verified = Donasi::verifikasi(
                $donasi->id,
                $request->user(),
                $request->validated('catatan_verifikasi')
            );
        } catch (DomainException $e) {
            if ($request->expectsJson()) {
                return response()->json(['message' => $e->getMessage()], 422);
            }

            return back()->with('error', $e->getMessage());
        }

        return redirect()
            ->route('admin.donasi')
            ->with(
                'success',
                "Donasi {$verified->kode_donasi} berhasil diverifikasi."
            );
    }

    /**
     * Batalkan donasi terverifikasi (khusus Super Admin) dan ubah transaksi terkait menjadi VOID.
     */
    public function cancel(CancelDonasiRequest $request, Donasi $donasi): RedirectResponse|JsonResponse
    {
        Gate::authorize('cancel', $donasi);

        try {
            $cancelled = Donasi::batalkan(
                $donasi->id,
                $request->user(),
                (string) $request->validated('catatan_verifikasi')
            );
        } catch (DomainException $e) {
            if ($request->expectsJson()) {
                return response()->json(['message' => $e->getMessage()], 422);
            }

            return back()->with('error', $e->getMessage());
        }

        return redirect()
            ->route('admin.donasi')
            ->with(
                'success',
                "Donasi {$cancelled->kode_donasi} telah dibatalkan."
            );
    }

    /**
     * Format item donasi untuk frontend tanpa mengekspos path internal filesystem.
     *
     * @return array<string, mixed>
     */
    private function formatDonasiItem(Donasi $donasi, User $user): array
    {
        $hasBukti = $donasi->bukti_transfer !== null && $donasi->bukti_transfer !== '';

        return [
            'id' => $donasi->id,
            'kode_donasi' => $donasi->kode_donasi,
            'nama_donatur' => $donasi->nama_donatur,
            'no_whatsapp' => $donasi->no_whatsapp,
            'jenis_donasi' => $donasi->jenis_donasi,
            'anak_yatim_id' => $donasi->anak_yatim_id,
            'rekening_tujuan' => $donasi->rekening_tujuan,
            'nominal' => (int) $donasi->nominal,
            'pesan_doa' => $donasi->pesan_doa,
            'metode_pembayaran' => $donasi->metode_pembayaran,
            'metode_label' => $donasi->formatPaymentMethodLabel(),
            'midtrans_transaction_id' => $donasi->midtrans_transaction_id,
            'midtrans_payment_type' => $donasi->midtrans_payment_type,
            'midtrans_transaction_status' => $donasi->midtrans_transaction_status,
            'email_donatur' => $donasi->email_donatur,
            'paid_at' => $donasi->paid_at?->format('d M Y, H:i'),
            'status_verifikasi' => $donasi->status_verifikasi,
            'verified_at' => $donasi->verified_at?->toIso8601String(),
            'verified_at_formatted' => $donasi->verified_at?->format('d M Y, H:i'),
            'verified_by' => $donasi->verified_by,
            'catatan_verifikasi' => $donasi->catatan_verifikasi,
            'created_at' => $donasi->created_at?->toIso8601String(),
            'created_at_formatted' => $donasi->created_at?->format('d M Y, H:i'),
            'created_date' => $donasi->created_at?->format('Y-m-d'),
            'has_bukti_transfer' => $hasBukti,
            'bukti_transfer_url' => $hasBukti ? route('admin.donasi.bukti', $donasi->id) : null,
            'bukti_transfer_is_pdf' => $hasBukti && str_ends_with(strtolower((string) $donasi->bukti_transfer), '.pdf'),
            'anak_yatim' => $donasi->relationLoaded('anakYatim') && $donasi->anakYatim ? [
                'id' => $donasi->anakYatim->id,
                'nama_lengkap' => $donasi->anakYatim->nama_lengkap,
                'jenjang' => $donasi->anakYatim->jenjang,
                'kelurahan' => $donasi->anakYatim->kelurahan,
                'bidang' => $donasi->anakYatim->relationLoaded('bidang')
                    ? $donasi->anakYatim->bidang->map(fn ($b) => [
                        'id' => $b->id,
                        'kode' => $b->kode,
                        'nama' => $b->nama,
                    ])->values()->all()
                    : [],
            ] : null,
            'verifikator' => $donasi->relationLoaded('verifikator') && $donasi->verifikator ? [
                'id' => $donasi->verifikator->id,
                'name' => $donasi->verifikator->name,
            ] : null,
            'transaksi' => $donasi->relationLoaded('transaksi') && $donasi->transaksi ? [
                'id' => $donasi->transaksi->id,
                'kode_transaksi' => $donasi->transaksi->kode_transaksi,
                'tipe' => $donasi->transaksi->tipe,
                'kategori' => $donasi->transaksi->kategori,
                'nominal' => (int) $donasi->transaksi->nominal,
                'status_transaksi' => $donasi->transaksi->status_transaksi,
                'tanggal_transaksi' => $donasi->transaksi->tanggal_transaksi->format('Y-m-d'),
                'keterangan' => $donasi->transaksi->keterangan,
            ] : null,
            'can_verify' => $donasi->status_verifikasi === Donasi::STATUS_MENUNGGU && Gate::forUser($user)->allows('verify', $donasi),
            'can_cancel' => $donasi->status_verifikasi === Donasi::STATUS_TERVERIFIKASI && Gate::forUser($user)->allows('cancel', $donasi),
        ];
    }
}
