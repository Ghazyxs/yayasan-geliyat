import { Head, Link, useForm } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';
import type { FormEvent } from 'react';
import { BrandSelect } from '@/components/admin/brand-select';
import { DateInput } from '@/components/admin/date-input';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { dashboard } from '@/routes';
import { keuangan } from '@/routes/admin';
import { create } from '@/routes/admin/keuangan';
import { store } from '@/routes/admin/transaksi';

type TipeTransaksi = 'pemasukan' | 'pengeluaran';

interface KeuanganCreateProps {
    defaultTipe: TipeTransaksi;
    defaultTanggal: string;
}

export default function KeuanganCreate({
    defaultTipe,
    defaultTanggal,
}: KeuanganCreateProps) {
    const form = useForm({
        tipe: defaultTipe,
        kategori: '',
        nominal: '',
        tanggal_transaksi: defaultTanggal,
        keterangan: '',
        bukti_nota: null as File | null,
    });

    const title =
        form.data.tipe === 'pemasukan'
            ? 'Catat Pemasukan Kas'
            : 'Catat Pengeluaran Kas';

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        if (Number(form.data.nominal) < 1000) {
            form.setError('nominal', 'Nominal transaksi minimal Rp 1.000.');
            return;
        }

        form.post(store.url(), { forceFormData: true });
    }

    return (
        <>
            <Head title={title} />

            <div className="flex min-h-screen flex-col gap-6 bg-[#f8fafb] p-4 font-poppins text-slate-800 sm:p-6 lg:p-8">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight text-slate-800 sm:text-3xl">
                            {title}
                        </h1>
                        <p className="mt-1 text-sm text-slate-500">
                            Isi rincian transaksi untuk mencatatnya di buku kas
                            yayasan.
                        </p>
                    </div>
                    <Link
                        href={keuangan()}
                        className="inline-flex w-fit shrink-0 items-center gap-2 rounded-lg border border-[#e4eaec] bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
                    >
                        <ArrowLeft className="size-3.5" />
                        Kembali ke daftar
                    </Link>
                </div>

                <form
                    onSubmit={handleSubmit}
                    className="w-full max-w-3xl space-y-4 rounded-2xl border border-[#e4eaec] bg-white p-4 text-sm shadow-2xs sm:p-6"
                >
                    <div className="sm:max-w-xs">
                        <label className="mb-1 block font-semibold text-slate-700">
                            Jenis Transaksi{' '}
                            <span className="text-rose-500">*</span>
                        </label>
                        <BrandSelect
                            ariaLabel="Jenis Transaksi"
                            value={form.data.tipe}
                            onValueChange={(val) =>
                                form.setData('tipe', val as TipeTransaksi)
                            }
                            options={[
                                {
                                    value: 'pengeluaran',
                                    label: 'Pengeluaran (Keluar)',
                                },
                                {
                                    value: 'pemasukan',
                                    label: 'Pemasukan (Masuk)',
                                },
                            ]}
                        />
                        <InputError message={form.errors.tipe} />
                    </div>

                    <div>
                        <label
                            htmlFor="kategori_trx"
                            className="mb-1 block font-semibold text-slate-700"
                        >
                            Keperluan / Kategori{' '}
                            <span className="text-rose-500">*</span>
                        </label>
                        <input
                            id="kategori_trx"
                            type="text"
                            placeholder="Contoh: Santunan Yatim / Listrik / Perlengkapan Kantor"
                            value={form.data.kategori}
                            onChange={(e) =>
                                form.setData('kategori', e.target.value)
                            }
                            className="w-full rounded-lg border border-[#e4eaec] bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#14bace] focus:ring-2 focus:ring-[#14bace]/20"
                            required
                        />
                        <InputError message={form.errors.kategori} />
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <div>
                            <label
                                htmlFor="nominal_trx"
                                className="mb-1 block font-semibold text-slate-700"
                            >
                                Nominal Transaksi (Rp){' '}
                                <span className="text-rose-500">*</span>
                            </label>
                            <div className="relative">
                                <span
                                    aria-hidden="true"
                                    className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-xs text-slate-500"
                                >
                                    Rp
                                </span>
                                <input
                                    id="nominal_trx"
                                    type="text"
                                    inputMode="numeric"
                                    placeholder="500.000"
                                    value={form.data.nominal.replace(
                                        /\B(?=(\d{3})+(?!\d))/g,
                                        '.',
                                    )}
                                    onChange={(event) => {
                                        const nominal = event.target.value
                                            .trim()
                                            .replace(/^Rp\s*/i, '')
                                            .replaceAll('.', '');

                                        if (!/^\d*$/.test(nominal)) {
                                            return;
                                        }

                                        form.clearErrors('nominal');
                                        form.setData(
                                            'nominal',
                                            nominal.replace(/^0+(?=\d)/, ''),
                                        );
                                    }}
                                    className="w-full rounded-lg border border-[#e4eaec] bg-white py-2 pr-3 pl-8 text-xs text-slate-800 outline-none focus:border-[#14bace] focus:ring-2 focus:ring-[#14bace]/20"
                                    required
                                />
                            </div>
                            <InputError message={form.errors.nominal} />
                        </div>

                        <div>
                            <label
                                htmlFor="tanggal_trx"
                                className="mb-1 block font-semibold text-slate-700"
                            >
                                Tanggal Transaksi{' '}
                                <span className="text-rose-500">*</span>
                            </label>
                            <DateInput
                                id="tanggal_trx"
                                pickerLabel="Pilih tanggal transaksi"
                                value={form.data.tanggal_transaksi}
                                onChange={(e) =>
                                    form.setData(
                                        'tanggal_transaksi',
                                        e.target.value,
                                    )
                                }
                                className="w-full rounded-lg border border-[#e4eaec] bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#14bace] focus:ring-2 focus:ring-[#14bace]/20"
                                required
                            />
                            <InputError
                                message={form.errors.tanggal_transaksi}
                            />
                        </div>
                    </div>

                    <div>
                        <label
                            htmlFor="keterangan_trx"
                            className="mb-1 block font-semibold text-slate-700"
                        >
                            Keterangan Transaksi{' '}
                            <span className="text-rose-500">*</span>
                        </label>
                        <textarea
                            id="keterangan_trx"
                            rows={2}
                            placeholder="Tuliskan rincian keperluan atau sumber pemasukan..."
                            value={form.data.keterangan}
                            onChange={(e) =>
                                form.setData('keterangan', e.target.value)
                            }
                            className="w-full rounded-lg border border-[#e4eaec] bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-[#14bace] focus:ring-2 focus:ring-[#14bace]/20"
                            required
                        />
                        <InputError message={form.errors.keterangan} />
                    </div>

                    <div>
                        <label
                            htmlFor="bukti_nota_trx"
                            className="mb-1 block font-semibold text-slate-700"
                        >
                            Lampiran Nota / Bukti (Opsional)
                        </label>
                        <input
                            id="bukti_nota_trx"
                            type="file"
                            accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
                            onChange={(e) =>
                                form.setData(
                                    'bukti_nota',
                                    e.target.files?.[0] ?? null,
                                )
                            }
                            className="block w-full cursor-pointer text-[11px] text-slate-600 file:mr-2.5 file:cursor-pointer file:rounded-md file:border file:border-[#cbebf0] file:bg-[#f7fcfd] file:px-2.5 file:py-1 file:text-[11px] file:font-semibold file:text-[#087f8c] hover:file:bg-[#e8f8fa]"
                        />
                        <InputError message={form.errors.bukti_nota} />
                    </div>
                    <div className="flex flex-wrap justify-end gap-2 border-t border-[#e4eaec] pt-4">
                        <Button
                            asChild
                            variant="outline"
                            className="border-[#e4eaec] text-xs text-slate-600"
                        >
                            <Link href={keuangan()}>Batal</Link>
                        </Button>
                        <Button
                            type="submit"
                            disabled={form.processing}
                            className="bg-[#14bace] text-xs font-semibold text-white hover:bg-[#0fa0ae]"
                        >
                            {form.processing
                                ? 'Menyimpan...'
                                : 'Simpan Transaksi'}
                        </Button>
                    </div>
                </form>
            </div>
        </>
    );
}

KeuanganCreate.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard.url() },
        { title: 'Keuangan', href: keuangan.url() },
        { title: 'Catat Transaksi', href: create.url() },
    ],
};
