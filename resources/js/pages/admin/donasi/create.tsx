import { Head, Link, useForm } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

import { donasi } from '@/routes/admin';
import { create, store } from '@/routes/admin/donasi';
import { dashboard } from '@/routes';
import { formatRupiah } from './types';

export default function DonasiCreate({
    nominalOptions,
}: {
    nominalOptions: number[];
}) {
    const [customAmount, setCustomAmount] = useState(false);
    const form = useForm<{
        nama_donatur: string;
        no_whatsapp: string;
        nominal: string;
        pesan_doa: string;
    }>({
        nama_donatur: '',
        no_whatsapp: '',
        nominal: '',
        pesan_doa: '',
    });

    const nameError =
        form.data.nama_donatur && !/^[\p{L} ]+$/u.test(form.data.nama_donatur)
            ? 'Nama donatur hanya boleh berisi huruf dan spasi.'
            : undefined;

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        if (nameError) return;
        if (!form.data.nama_donatur.trim()) {
            form.setError('nama_donatur', 'Nama donatur wajib diisi.');
            return;
        }
        if (Number(form.data.nominal) < 1000) {
            form.setError(
                'nominal',
                'Pilih atau masukkan nominal minimal Rp1.000.',
            );
            return;
        }
        if (Number(form.data.nominal) > 100000000000) {
            form.setError('nominal', 'Nominal maksimal Rp100.000.000.000.');
            return;
        }
        form.post(store.url(), {
            preserveScroll: true,
        });
    };

    return (
        <>
            <Head title="Catat Donasi Manual" />

            <div className="flex min-h-screen flex-col gap-6 bg-[#f8fafb] p-4 font-poppins text-slate-800 sm:p-6 lg:p-8">
                {/* Header */}
                <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight text-slate-800 sm:text-3xl">
                            Catat Donasi Manual
                        </h1>
                        <p className="mt-1 text-sm text-slate-500">
                            Catat penerimaan donasi secara langsung atau melalui
                            konfirmasi pribadi. Donasi baru akan berstatus
                            Menunggu Verifikasi.
                        </p>
                    </div>

                    <Link
                        href={donasi.url()}
                        className="inline-flex w-fit shrink-0 items-center gap-2 rounded-lg border border-[#e4eaec] bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
                    >
                        <ArrowLeft className="size-3.5" />
                        <span>Kembali ke daftar</span>
                    </Link>
                </div>

                {/* Single-Page Form */}
                <form
                    onSubmit={handleSubmit}
                    className="mx-auto w-full max-w-2xl space-y-5 rounded-2xl border border-[#e4eaec] bg-white p-4 shadow-2xs sm:p-7"
                >
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                            <Label
                                htmlFor="nama_donatur"
                                className="text-xs font-medium text-slate-700"
                            >
                                Nama Donatur{' '}
                                <span className="text-rose-500">*</span>
                            </Label>
                            <Input
                                id="nama_donatur"
                                required
                                value={form.data.nama_donatur}
                                maxLength={255}
                                aria-invalid={Boolean(
                                    nameError || form.errors.nama_donatur,
                                )}
                                onChange={(e) => {
                                    form.clearErrors('nama_donatur');
                                    form.setData(
                                        'nama_donatur',
                                        e.target.value,
                                    );
                                }}
                                placeholder="Nama lengkap / Hamba Allah"
                                className="border-[#e4eaec] bg-white text-xs text-slate-800 shadow-none focus-visible:border-[#14bace] focus-visible:ring-2 focus-visible:ring-[#14bace]/20"
                            />
                            <InputError
                                message={nameError || form.errors.nama_donatur}
                            />
                        </div>

                        <div className="space-y-1.5">
                            <Label
                                htmlFor="no_whatsapp"
                                className="text-xs font-medium text-slate-700"
                            >
                                Nomor WhatsApp (Opsional)
                            </Label>
                            <Input
                                id="no_whatsapp"
                                type="tel"
                                value={form.data.no_whatsapp}
                                onChange={(e) =>
                                    form.setData('no_whatsapp', e.target.value)
                                }
                                placeholder="081234567890"
                                className="border-[#e4eaec] bg-white text-xs text-slate-800 shadow-none focus-visible:border-[#14bace] focus-visible:ring-2 focus-visible:ring-[#14bace]/20"
                            />
                            <InputError message={form.errors.no_whatsapp} />
                        </div>
                    </div>

                    <fieldset className="space-y-2">
                        <legend className="text-xs font-medium text-slate-700">
                            Nominal Donasi{' '}
                            <span className="text-rose-500">*</span>
                        </legend>
                        <div className="flex flex-wrap gap-2">
                            {nominalOptions.map((amount) => {
                                const selected =
                                    !customAmount &&
                                    form.data.nominal === String(amount);
                                return (
                                    <Button
                                        key={amount}
                                        type="button"
                                        variant="outline"
                                        aria-pressed={selected}
                                        className={
                                            selected
                                                ? 'border-[#14bace] bg-[#e8f8fa] text-[#087f8c]'
                                                : ''
                                        }
                                        onClick={() => {
                                            setCustomAmount(false);
                                            form.clearErrors('nominal');
                                            form.setData(
                                                'nominal',
                                                String(amount),
                                            );
                                        }}
                                    >
                                        {formatRupiah(amount)}
                                    </Button>
                                );
                            })}
                        </div>
                        <Label htmlFor="nominal">
                            Atau masukkan nominal lainnya (Rp)
                        </Label>
                        <Input
                            id="nominal"
                            inputMode="numeric"
                            placeholder="Contoh: 75.000"
                            value={
                                customAmount
                                    ? form.data.nominal.replace(
                                          /\B(?=(\d{3})+(?!\d))/g,
                                          '.',
                                      )
                                    : ''
                            }
                            onChange={(e) => {
                                setCustomAmount(true);
                                form.clearErrors('nominal');
                                form.setData(
                                    'nominal',
                                    e.target.value
                                        .replace(/\D/g, '')
                                        .replace(/^0+(?=\d)/, ''),
                                );
                            }}
                        />
                        <InputError message={form.errors.nominal} />
                    </fieldset>

                    <div className="space-y-1.5">
                        <Label
                            htmlFor="pesan_doa"
                            className="text-xs font-medium text-slate-700"
                        >
                            Pesan / Keterangan Donatur (Opsional)
                        </Label>
                        <textarea
                            id="pesan_doa"
                            rows={3}
                            value={form.data.pesan_doa}
                            onChange={(e) =>
                                form.setData('pesan_doa', e.target.value)
                            }
                            placeholder="Keterangan tambahan atau doa dari donatur..."
                            className="w-full rounded-lg border border-[#e4eaec] bg-white px-3 py-2 text-xs text-slate-800 focus:border-[#14bace] focus:ring-2 focus:ring-[#14bace]/20 focus:outline-hidden"
                        />
                        <InputError message={form.errors.pesan_doa} />
                    </div>

                    <div className="flex items-center justify-end gap-2.5 border-t border-[#f0f4f5] pt-4">
                        <Link
                            href={donasi.url()}
                            className="inline-flex h-9 items-center justify-center rounded-lg border border-[#e4eaec] bg-white px-4 text-xs font-medium text-slate-600 transition hover:bg-slate-50"
                        >
                            Batal
                        </Link>
                        <Button
                            type="submit"
                            disabled={form.processing}
                            className="h-9 bg-[#14bace] px-5 text-xs font-semibold text-white shadow-none hover:bg-[#0fa0ae]"
                        >
                            {form.processing ? 'Menyimpan...' : 'Simpan Donasi'}
                        </Button>
                    </div>
                </form>
            </div>
        </>
    );
}

DonasiCreate.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard.url() },
        { title: 'Pengelolaan Donasi', href: donasi.url() },
        { title: 'Catat Donasi Manual', href: create.url() },
    ],
};
