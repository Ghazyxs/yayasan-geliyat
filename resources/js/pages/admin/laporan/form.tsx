import { Head, Link, setLayoutProps, useForm } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';
import type { FormEvent } from 'react';
import { DateInput } from '@/components/admin/date-input';
import InputError from '@/components/input-error';
import { PdfCoverThumbnail } from '@/components/pdf-cover-thumbnail';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { dashboard } from '@/routes';
import { laporan as laporanIndex } from '@/routes/admin';
import { create, edit, store, update } from '@/routes/admin/laporan';

interface LaporanFormItem {
    id: number;
    tahun: number;
    judul: string;
    ringkasan: string | null;
    tanggal_penerbitan: string | null;
    file_name: string | null;
    file_size_formatted: string | null;
    is_published: boolean;
    preview_url: string | null;
}

interface LaporanFormProps {
    laporan?: LaporanFormItem;
    defaultTanggal: string;
}

export default function LaporanForm({
    laporan,
    defaultTanggal,
}: LaporanFormProps) {
    const tahunSekarang = defaultTanggal.slice(0, 4);
    const title = laporan
        ? `Edit Laporan Tahunan ${laporan.tahun}`
        : 'Unggah Laporan Tahunan Baru';

    setLayoutProps({
        breadcrumbs: [
            { title: 'Dashboard', href: dashboard.url() },
            { title: 'Laporan Tahunan', href: laporanIndex.url() },
            {
                title: laporan ? 'Edit Laporan' : 'Unggah Laporan',
                href: laporan ? edit.url(laporan.id) : create.url(),
            },
        ],
    });

    const form = useForm({
        tahun: laporan ? String(laporan.tahun) : tahunSekarang,
        judul:
            laporan?.judul ??
            `Laporan Tahunan Yayasan Geliyat ${tahunSekarang}`,
        ringkasan: laporan?.ringkasan ?? '',
        tanggal_penerbitan: laporan?.tanggal_penerbitan ?? defaultTanggal,
        is_published: laporan?.is_published === false ? '0' : '1',
        file_pdf: null as File | null,
    });
    const filePdf = form.data.file_pdf;

    function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();

        form.transform((data) =>
            laporan ? { ...data, _method: 'put' } : data,
        );
        form.post(laporan ? update.url(laporan.id) : store.url(), {
            forceFormData: true,
        });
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
                            {laporan
                                ? 'Perbarui informasi laporan atau unggah PDF pengganti.'
                                : 'Unggah dokumen PDF dan tentukan apakah laporan akan tampil di halaman publik.'}
                        </p>
                    </div>
                    <Link
                        href={laporanIndex()}
                        className="inline-flex w-fit shrink-0 items-center gap-2 rounded-lg border border-[#e4eaec] bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
                    >
                        <ArrowLeft className="size-3.5" />
                        Kembali ke daftar
                    </Link>
                </div>

                <form
                    onSubmit={handleSubmit}
                    className="w-full max-w-3xl space-y-4 rounded-2xl border border-[#e4eaec] bg-white p-4 shadow-2xs sm:p-6"
                >
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <div className="space-y-1.5">
                            <Label
                                htmlFor="tahun"
                                className="text-xs font-semibold text-slate-700"
                            >
                                Tahun Laporan{' '}
                                <span className="text-rose-500">*</span>
                            </Label>
                            <Input
                                id="tahun"
                                type="number"
                                min={2000}
                                max={2100}
                                required
                                value={form.data.tahun}
                                onChange={(e) =>
                                    form.setData('tahun', e.target.value)
                                }
                                className="h-9 text-sm"
                            />
                            <InputError message={form.errors.tahun} />
                        </div>

                        <div className="space-y-1.5">
                            <Label
                                htmlFor="tanggal_penerbitan"
                                className="text-xs font-semibold text-slate-700"
                            >
                                Tanggal Penerbitan
                            </Label>
                            <DateInput
                                id="tanggal_penerbitan"
                                pickerLabel="Pilih tanggal penerbitan"
                                value={form.data.tanggal_penerbitan}
                                onChange={(e) =>
                                    form.setData(
                                        'tanggal_penerbitan',
                                        e.target.value,
                                    )
                                }
                                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-800 focus:border-[#14bace] focus:ring-2 focus:ring-[#14bace]/20 focus:outline-hidden"
                            />
                            <InputError
                                message={form.errors.tanggal_penerbitan}
                            />
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <Label
                            htmlFor="judul"
                            className="text-xs font-semibold text-slate-700"
                        >
                            Judul Laporan{' '}
                            <span className="text-rose-500">*</span>
                        </Label>
                        <Input
                            id="judul"
                            type="text"
                            required
                            placeholder="Contoh: Laporan Kegiatan Tahunan Yayasan Geliyat 2026"
                            value={form.data.judul}
                            onChange={(e) =>
                                form.setData('judul', e.target.value)
                            }
                            className="h-9 text-sm"
                        />
                        <InputError message={form.errors.judul} />
                    </div>

                    <div className="space-y-1.5">
                        <Label
                            htmlFor="ringkasan"
                            className="text-xs font-semibold text-slate-700"
                        >
                            Ringkasan Singkat (Opsional)
                        </Label>
                        <textarea
                            id="ringkasan"
                            rows={3}
                            value={form.data.ringkasan}
                            onChange={(e) =>
                                form.setData('ringkasan', e.target.value)
                            }
                            placeholder="Deskripsi singkat isi laporan yang akan tampil pada kartu arsip publik..."
                            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-[#14bace] focus:ring-2 focus:ring-[#14bace]/20 focus:outline-hidden"
                        />
                        <InputError message={form.errors.ringkasan} />
                    </div>

                    <div className="space-y-1.5">
                        <Label
                            htmlFor="file_pdf"
                            className="text-xs font-semibold text-slate-700"
                        >
                            File Dokumen PDF{' '}
                            {!laporan && (
                                <span className="text-rose-500">*</span>
                            )}
                        </Label>
                        <div className="rounded-xl border border-dashed border-[#cbebf0] bg-[#f7fcfd] p-3.5">
                            <input
                                id="file_pdf"
                                type="file"
                                accept="application/pdf,.pdf"
                                required={!laporan}
                                onChange={(e) =>
                                    form.setData(
                                        'file_pdf',
                                        e.target.files?.[0] ?? null,
                                    )
                                }
                                className="block w-full cursor-pointer text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-[#087f8c] file:px-3 file:py-1.5 file:font-poppins file:text-xs file:font-semibold file:text-white hover:file:bg-[#066570]"
                            />
                            <p className="mt-2 text-[11px] text-slate-500">
                                {laporan && laporan.file_name
                                    ? `File saat ini: ${laporan.file_name}. Kosongkan jika tidak ingin mengganti file.`
                                    : 'Format khusus PDF (.pdf), ukuran maksimal 20 MB.'}
                            </p>

                            {(filePdf || laporan?.preview_url) && (
                                <div className="mt-3 flex items-center gap-3.5 rounded-xl border border-[#e4eaec] bg-white p-3">
                                    <PdfCoverThumbnail
                                        file={filePdf}
                                        src={
                                            filePdf
                                                ? undefined
                                                : laporan?.preview_url
                                        }
                                        title="Pratinjau Halaman Depan PDF"
                                        className="w-20 shrink-0"
                                        renderWidth={320}
                                    />
                                    <div className="min-w-0 space-y-1">
                                        <p className="text-[11px] font-bold tracking-wide text-[#087f8c] uppercase">
                                            Pratinjau Cover (Halaman 1)
                                        </p>
                                        <p className="truncate text-xs font-semibold text-slate-800">
                                            {filePdf
                                                ? filePdf.name
                                                : laporan?.file_name}
                                        </p>
                                        <p className="text-[11px] text-slate-500">
                                            {filePdf
                                                ? `${(filePdf.size / (1024 * 1024)).toFixed(2)} MB · Siap diunggah`
                                                : laporan?.file_size_formatted
                                                  ? `${laporan.file_size_formatted} · Dokumen tersimpan`
                                                  : 'Dokumen tersimpan'}
                                        </p>
                                    </div>
                                </div>
                            )}
                        </div>
                        <InputError message={form.errors.file_pdf} />
                    </div>

                    <div className="flex items-start gap-2.5 rounded-xl border border-[#e4eaec] bg-slate-50/70 p-3">
                        <Checkbox
                            id="is_published"
                            checked={form.data.is_published === '1'}
                            onCheckedChange={(checked) =>
                                form.setData(
                                    'is_published',
                                    checked === true ? '1' : '0',
                                )
                            }
                            className="mt-0.5"
                        />
                        <div className="space-y-0.5">
                            <Label
                                htmlFor="is_published"
                                className="cursor-pointer text-xs font-semibold text-slate-700"
                            >
                                Publikasikan ke Halaman Publik
                            </Label>
                            <p className="text-[11px] text-slate-500">
                                Jika dicentang, dokumen akan langsung tampil di
                                menu Laporan Tahunan untuk pengunjung website.
                            </p>
                        </div>
                    </div>
                    <div className="flex flex-wrap justify-end gap-2 border-t border-[#e4eaec] pt-4">
                        <Button
                            asChild
                            variant="outline"
                            className="text-xs font-semibold"
                        >
                            <Link href={laporanIndex()}>Batal</Link>
                        </Button>
                        <Button
                            type="submit"
                            disabled={form.processing}
                            className="bg-[#087f8c] text-xs font-semibold text-white hover:bg-[#066570]"
                        >
                            {form.processing
                                ? 'Menyimpan...'
                                : laporan
                                  ? 'Simpan Perubahan'
                                  : 'Unggah & Simpan'}
                        </Button>
                    </div>
                </form>
            </div>
        </>
    );
}
