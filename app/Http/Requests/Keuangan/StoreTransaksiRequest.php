<?php

namespace App\Http\Requests\Keuangan;

use App\Http\Requests\Concerns\HasSafeFileValidation;
use App\Models\TransaksiKeuangan;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;

class StoreTransaksiRequest extends FormRequest
{
    use HasSafeFileValidation;

    public function authorize(): bool
    {
        return Gate::allows('create', TransaksiKeuangan::class);
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'tipe' => [
                'required',
                Rule::in([
                    TransaksiKeuangan::TIPE_PEMASUKAN,
                    TransaksiKeuangan::TIPE_PENGELUARAN,
                ]),
            ],
            'sumber_dana' => [
                'sometimes',
                Rule::in([TransaksiKeuangan::SUMBER_OPERASIONAL]),
            ],
            'donasi_id' => ['prohibited'],
            'kategori' => ['required', 'string', 'max:100'],
            'nominal' => ['required', 'integer', 'min:1000', 'max:100000000000'],
            'tanggal_transaksi' => ['required', 'date', 'before_or_equal:today'],
            'keterangan' => ['required', 'string', 'max:1000'],
            'bukti_nota' => [
                'nullable',
                'file',
                'mimes:jpg,jpeg,png,webp,pdf',
                'mimetypes:image/jpeg,image/png,image/webp,application/pdf',
                'max:5120',
                $this->safeFilenameRule('bukti nota'),
            ],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'tipe.required' => 'Tipe transaksi wajib dipilih (Pemasukan atau Pengeluaran).',
            'tipe.in' => 'Tipe transaksi tidak valid.',
            'sumber_dana.in' => 'Transaksi keuangan hanya untuk kas operasional yayasan.',
            'kategori.required' => 'Kategori transaksi wajib diisi.',
            'nominal.required' => 'Nominal transaksi wajib diisi.',
            'nominal.integer' => 'Nominal transaksi harus berupa angka bulat.',
            'nominal.min' => 'Nominal transaksi minimal Rp 1.000.',
            'tanggal_transaksi.required' => 'Tanggal transaksi wajib diisi.',
            'tanggal_transaksi.before_or_equal' => 'Tanggal transaksi tidak boleh mendahului hari ini.',
            'keterangan.required' => 'Keterangan transaksi wajib diisi.',
            'bukti_nota.mimes' => 'Bukti nota harus berupa file gambar (JPG, PNG, WEBP) atau PDF.',
            'bukti_nota.mimetypes' => 'Tipe MIME file bukti nota tidak diizinkan.',
            'bukti_nota.max' => 'Ukuran file bukti nota maksimal 5 MB.',
        ];
    }
}
