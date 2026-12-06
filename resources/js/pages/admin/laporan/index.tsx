import { useState } from 'react';
import { Head, router, usePage } from '@inertiajs/react';
import {
    Calendar,
    CheckCircle2,
    Download,
    Edit3,
    Eye,
    Globe,
    Lock,
    Plus,
    Trash2,
    Upload,
} from 'lucide-react';
import { PdfCoverThumbnail } from '@/components/pdf-cover-thumbnail';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { DateInput } from '@/components/admin/date-input';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { BreadcrumbItem } from '@/types';

interface AdminLaporanItem {
    id: number;
    tahun: number;
    judul: string;
    ringkasan: string | null;
    tanggal_penerbitan: string | null;
    tanggal_formatted: string;
    file_name: string | null;
    file_size_formatted: string | null;
    has_file: boolean;
    is_published: boolean;
    pengunggah: string;
    preview_url: string | null;
    download_url: string | null;
}

interface PageProps {
    laporanList: AdminLaporanItem[];
}

const breadcrumbs: BreadcrumbItem[] = [
    { title: 'Dashboard', href: '/dashboard' },
    { title: 'Laporan Tahunan', href: '/admin/laporan' },
];

export default function AdminLaporanIndex({ laporanList }: PageProps) {
    const pageProps = usePage().props as {
        flash?: { success?: string; error?: string };
        errors?: Record<string, string>;
    };

    const currentYear = new Date().getFullYear();

    // Form Modal State (dipakai untuk Tambah & Edit)
    const [isFormOpen, setIsFormOpen] = useState(false);
    const [editingItem, setEditingItem] = useState<AdminLaporanItem | null>(
        null,
    );
    const [tahun, setTahun] = useState<string>(String(currentYear));
    const [judul, setJudul] = useState<string>('');
    const [ringkasan, setRingkasan] = useState<string>('');
    const [tanggalPenerbitan, setTanggalPenerbitan] = useState<string>(
        new Date().toISOString().slice(0, 10),
    );
    const [isPublished, setIsPublished] = useState<boolean>(true);
    const [filePdf, setFilePdf] = useState<File | null>(null);
    const [processing, setProcessing] = useState(false);
    const [formErrors, setFormErrors] = useState<Record<string, string>>({});

    // Delete Modal State
    const [deletingItem, setDeletingItem] = useState<AdminLaporanItem | null>(
        null,
    );
    const [deleting, setDeleting] = useState(false);

    const openCreateModal = () => {
        setEditingItem(null);
        setTahun(String(currentYear));
        setJudul(`Laporan Tahunan Yayasan Geliyat ${currentYear}`);
        setRingkasan('');
        setTanggalPenerbitan(new Date().toISOString().slice(0, 10));
        setIsPublished(true);
        setFilePdf(null);
        setFormErrors({});
        setIsFormOpen(true);
    };

    const openEditModal = (doc: AdminLaporanItem) => {
        setEditingItem(doc);
        setTahun(String(doc.tahun));
        setJudul(doc.judul);
        setRingkasan(doc.ringkasan ?? '');
        setTanggalPenerbitan(
            doc.tanggal_penerbitan ?? new Date().toISOString().slice(0, 10),
        );
        setIsPublished(doc.is_published);
        setFilePdf(null);
        setFormErrors({});
        setIsFormOpen(true);
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setProcessing(true);
        setFormErrors({});

        const formData = new FormData();
        formData.append('tahun', tahun);
        formData.append('judul', judul);
        formData.append('ringkasan', ringkasan);
        formData.append('tanggal_penerbitan', tanggalPenerbitan);
        formData.append('is_published', isPublished ? '1' : '0');

        if (filePdf) {
            formData.append('file_pdf', filePdf);
        }

        if (editingItem) {
            formData.append('_method', 'put');
            router.post(`/admin/laporan/${editingItem.id}`, formData, {
                preserveScroll: true,
                onSuccess: () => {
                    setIsFormOpen(false);
                    setEditingItem(null);
                    setFilePdf(null);
                },
                onError: (errors) => {
                    setFormErrors(errors);
                },
                onFinish: () => setProcessing(false),
            });
            return;
        }

        router.post('/admin/laporan', formData, {
            preserveScroll: true,
            onSuccess: () => {
                setIsFormOpen(false);
                setFilePdf(null);
            },
            onError: (errors) => {
                setFormErrors(errors);
            },
            onFinish: () => setProcessing(false),
        });
    };

    const handleConfirmDelete = () => {
        if (!deletingItem) return;
        setDeleting(true);
        router.delete(`/admin/laporan/${deletingItem.id}`, {
            preserveScroll: true,
            onSuccess: () => setDeletingItem(null),
            onFinish: () => setDeleting(false),
        });
    };

    return (
        <>
            <Head title="Pengelolaan Laporan Tahunan - Admin Panel" />

            <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 p-4 font-poppins text-slate-800 sm:p-6 lg:p-8">
                {/* Flash Message */}
                {pageProps.flash?.success && (
                    <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800 shadow-2xs sm:text-sm">
                        <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
                        <span>{pageProps.flash.success}</span>
                    </div>
                )}

                {/* Header */}
                <div className="flex flex-col gap-4 border-b border-[#e4eaec] pb-5 sm:flex-row sm:items-end sm:justify-between">
                    <div className="min-w-0">
                        <h1 className="text-xl font-bold tracking-tight text-[#1b2929] sm:text-2xl">
                            Pengelolaan Laporan Tahunan
                        </h1>
                        <p className="mt-1 text-xs text-slate-500 sm:text-sm">
                            Unggah dokumen Laporan Tahunan resmi (PDF) yang telah
                            disusun yayasan agar dapat dilihat dan diunduh di
                            halaman publik.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                        <a
                            href="/laporan-tahunan"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#e4eaec] bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-[#14bace] hover:text-[#087f8c]"
                        >
                            <Eye className="size-3.5" />
                            <span>Halaman Publik</span>
                        </a>

                        <Button
                            type="button"
                            onClick={openCreateModal}
                            className="h-9 bg-[#087f8c] px-4 text-xs font-semibold text-white shadow-2xs hover:bg-[#066570]"
                        >
                            <Plus className="mr-1.5 size-4" />
                            Unggah Laporan Tahunan
                        </Button>
                    </div>
                </div>

                {/* Daftar Dokumen Laporan Tahunan */}
                {laporanList.length > 0 ? (
                    <div className="space-y-4">
                        {laporanList.map((doc) => (
                            <div
                                key={doc.id}
                                className="rounded-2xl border border-[#e4eaec] bg-white p-4 shadow-xs transition hover:border-[#14bace]/40 sm:p-6"
                            >
                                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                                    <div className="flex min-w-0 items-start gap-4">
                                        <PdfCoverThumbnail
                                            src={doc.preview_url}
                                            href={doc.preview_url}
                                            title={`Sampul ${doc.judul}`}
                                            hoverLabel="Lihat PDF"
                                            className="w-20 shrink-0 sm:w-24"
                                        />

                                        <div className="min-w-0 space-y-1.5">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <span className="rounded-full bg-[#e8f8fa] px-2.5 py-0.5 text-xs font-bold text-[#087f8c]">
                                                    Tahun {doc.tahun}
                                                </span>
                                                {doc.is_published ? (
                                                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200/70">
                                                        <Globe className="size-3" />
                                                        Terpublikasi
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 ring-1 ring-amber-200/70">
                                                        <Lock className="size-3" />
                                                        Draft
                                                    </span>
                                                )}
                                                {doc.file_size_formatted && (
                                                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                                                        PDF •{' '}
                                                        {
                                                            doc.file_size_formatted
                                                        }
                                                    </span>
                                                )}
                                            </div>

                                            <h3 className="text-base font-bold text-slate-800 sm:text-lg">
                                                {doc.judul}
                                            </h3>

                                            {doc.ringkasan && (
                                                <p className="line-clamp-2 text-xs leading-relaxed text-slate-600 sm:text-sm">
                                                    {doc.ringkasan}
                                                </p>
                                            )}

                                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-0.5 text-xs text-slate-500">
                                                <span className="inline-flex items-center gap-1.5">
                                                    <Calendar className="size-3.5 text-[#087f8c]" />
                                                    Tanggal:{' '}
                                                    {doc.tanggal_formatted}
                                                </span>
                                                {doc.file_name && (
                                                    <span className="truncate font-mono text-[11px] text-slate-400">
                                                        {doc.file_name}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    {/* Aksi Admin */}
                                    <div className="flex flex-wrap items-center gap-2 lg:shrink-0 lg:self-center">
                                        {doc.preview_url && (
                                            <a
                                                href={doc.preview_url}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#e4eaec] bg-white px-3 text-xs font-semibold text-[#087f8c] shadow-2xs transition hover:bg-[#e8f8fa]"
                                            >
                                                <Eye className="size-3.5" />
                                                <span>Lihat PDF</span>
                                            </a>
                                        )}

                                        {doc.download_url && (
                                            <a
                                                href={doc.download_url}
                                                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#087f8c] px-3 text-xs font-semibold text-white shadow-2xs transition hover:bg-[#066570]"
                                            >
                                                <Download className="size-3.5" />
                                                <span>Unduh</span>
                                            </a>
                                        )}

                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            onClick={() => openEditModal(doc)}
                                            className="h-8 gap-1.5 text-xs font-semibold text-slate-700"
                                        >
                                            <Edit3 className="size-3.5 text-[#087f8c]" />
                                            <span>Edit</span>
                                        </Button>

                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            onClick={() => setDeletingItem(doc)}
                                            className="h-8 gap-1.5 border-rose-200 text-xs font-semibold text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                                        >
                                            <Trash2 className="size-3.5" />
                                            <span>Hapus</span>
                                        </Button>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                ) : (
                    <div className="rounded-2xl border border-dashed border-[#cbebf0] bg-white px-6 py-14 text-center shadow-2xs">
                        <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-[#e8f8fa] text-[#087f8c]">
                            <Upload className="size-7" />
                        </div>
                        <h2 className="mt-4 text-base font-bold text-slate-800 sm:text-lg">
                            Belum Ada Laporan Tahunan Diunggah
                        </h2>
                        <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-slate-500 sm:text-sm">
                            Susun dokumen laporan tahunan yayasan (misalnya di
                            Word lalu simpan sebagai PDF), kemudian unggah di
                            sini agar tampil di halaman publik.
                        </p>
                        <Button
                            type="button"
                            onClick={openCreateModal}
                            className="mt-5 h-9 bg-[#087f8c] px-4 text-xs font-semibold text-white hover:bg-[#066570]"
                        >
                            <Plus className="mr-1.5 size-4" />
                            Unggah Laporan Pertama
                        </Button>
                    </div>
                )}
            </div>

            {/* Modal Upload / Edit Laporan Tahunan */}
            <Dialog open={isFormOpen} onOpenChange={setIsFormOpen}>
                <DialogContent className="max-h-[90vh] overflow-y-auto border border-[#e4eaec] bg-white font-poppins text-slate-800 sm:max-w-lg">
                    <DialogHeader>
                        <DialogTitle className="text-base font-bold text-slate-800 sm:text-lg">
                            {editingItem
                                ? `Edit Laporan Tahunan ${editingItem.tahun}`
                                : 'Unggah Laporan Tahunan Baru'}
                        </DialogTitle>
                        <DialogDescription className="text-xs text-slate-500">
                            {editingItem
                                ? 'Perbarui informasi dokumen atau unggah file PDF baru untuk mengganti dokumen lama.'
                                : 'Unggah file PDF laporan tahunan yang telah disiapkan. Jika dipublikasikan, dokumen akan langsung tampil di halaman publik.'}
                        </DialogDescription>
                    </DialogHeader>

                    <form onSubmit={handleSubmit} className="space-y-4 py-2">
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
                                    value={tahun}
                                    onChange={(e) => setTahun(e.target.value)}
                                    className="h-9 text-sm"
                                />
                                {formErrors.tahun && (
                                    <p className="text-xs text-rose-600">
                                        {formErrors.tahun}
                                    </p>
                                )}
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
                                    value={tanggalPenerbitan}
                                    onChange={(e) =>
                                        setTanggalPenerbitan(e.target.value)
                                    }
                                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-800 focus:border-[#14bace] focus:ring-2 focus:ring-[#14bace]/20 focus:outline-hidden"
                                />
                                {formErrors.tanggal_penerbitan && (
                                    <p className="text-xs text-rose-600">
                                        {formErrors.tanggal_penerbitan}
                                    </p>
                                )}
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
                                value={judul}
                                onChange={(e) => setJudul(e.target.value)}
                                className="h-9 text-sm"
                            />
                            {formErrors.judul && (
                                <p className="text-xs text-rose-600">
                                    {formErrors.judul}
                                </p>
                            )}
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
                                value={ringkasan}
                                onChange={(e) => setRingkasan(e.target.value)}
                                placeholder="Deskripsi singkat isi laporan yang akan tampil pada kartu arsip publik..."
                                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-[#14bace] focus:ring-2 focus:ring-[#14bace]/20 focus:outline-hidden"
                            />
                            {formErrors.ringkasan && (
                                <p className="text-xs text-rose-600">
                                    {formErrors.ringkasan}
                                </p>
                            )}
                        </div>

                        <div className="space-y-1.5">
                            <Label
                                htmlFor="file_pdf"
                                className="text-xs font-semibold text-slate-700"
                            >
                                File Dokumen PDF{' '}
                                {!editingItem && (
                                    <span className="text-rose-500">*</span>
                                )}
                            </Label>
                            <div className="rounded-xl border border-dashed border-[#cbebf0] bg-[#f7fcfd] p-3.5">
                                <input
                                    id="file_pdf"
                                    type="file"
                                    accept="application/pdf,.pdf"
                                    required={!editingItem}
                                    onChange={(e) =>
                                        setFilePdf(e.target.files?.[0] ?? null)
                                    }
                                    className="block w-full cursor-pointer text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-[#087f8c] file:px-3 file:py-1.5 file:font-poppins file:text-xs file:font-semibold file:text-white hover:file:bg-[#066570]"
                                />
                                <p className="mt-2 text-[11px] text-slate-500">
                                    {editingItem && editingItem.file_name
                                        ? `File saat ini: ${editingItem.file_name}. Kosongkan jika tidak ingin mengganti file.`
                                        : 'Format khusus PDF (.pdf), ukuran maksimal 20 MB.'}
                                </p>

                                {(filePdf || editingItem?.preview_url) && (
                                    <div className="mt-3 flex items-center gap-3.5 rounded-xl border border-[#e4eaec] bg-white p-3">
                                        <PdfCoverThumbnail
                                            file={filePdf}
                                            src={
                                                filePdf
                                                    ? undefined
                                                    : editingItem?.preview_url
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
                                                    : editingItem?.file_name}
                                            </p>
                                            <p className="text-[11px] text-slate-500">
                                                {filePdf
                                                    ? `${(filePdf.size / (1024 * 1024)).toFixed(2)} MB • Siap diunggah`
                                                    : editingItem?.file_size_formatted
                                                      ? `${editingItem.file_size_formatted} • Dokumen tersimpan`
                                                      : 'Dokumen tersimpan'}
                                            </p>
                                        </div>
                                    </div>
                                )}
                            </div>
                            {formErrors.file_pdf && (
                                <p className="text-xs text-rose-600">
                                    {formErrors.file_pdf}
                                </p>
                            )}
                        </div>

                        <div className="flex items-start gap-2.5 rounded-xl border border-[#e4eaec] bg-slate-50/70 p-3">
                            <Checkbox
                                id="is_published"
                                checked={isPublished}
                                onCheckedChange={(checked) =>
                                    setIsPublished(checked === true)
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
                                    Jika dicentang, dokumen akan langsung tampil
                                    di menu Laporan Tahunan untuk pengunjung
                                    website.
                                </p>
                            </div>
                        </div>

                        <DialogFooter className="gap-2 pt-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setIsFormOpen(false)}
                                className="text-xs font-semibold"
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                disabled={processing}
                                className="bg-[#087f8c] text-xs font-semibold text-white hover:bg-[#066570]"
                            >
                                {processing
                                    ? 'Menyimpan...'
                                    : editingItem
                                      ? 'Simpan Perubahan'
                                      : 'Unggah & Simpan'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Modal Konfirmasi Hapus */}
            <Dialog
                open={deletingItem !== null}
                onOpenChange={(open) => !open && setDeletingItem(null)}
            >
                <DialogContent className="max-h-[90vh] overflow-y-auto border border-[#e4eaec] bg-white font-poppins text-slate-800 sm:max-w-md">
                    {deletingItem && (
                        <>
                            <DialogHeader>
                                <DialogTitle className="text-base font-bold text-slate-800">
                                    Hapus Laporan Tahunan?
                                </DialogTitle>
                                <DialogDescription className="text-xs text-slate-600">
                                    Dokumen{' '}
                                    <strong className="font-semibold text-slate-800">
                                        {deletingItem.judul}
                                    </strong>{' '}
                                    beserta file PDF-nya akan dihapus secara
                                    permanen dan tidak lagi tampil di halaman
                                    publik.
                                </DialogDescription>
                            </DialogHeader>
                            <DialogFooter className="gap-2 pt-2">
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => setDeletingItem(null)}
                                    className="text-xs font-semibold"
                                >
                                    Batal
                                </Button>
                                <Button
                                    type="button"
                                    disabled={deleting}
                                    onClick={handleConfirmDelete}
                                    className="bg-rose-600 text-xs font-semibold text-white hover:bg-rose-700"
                                >
                                    {deleting ? 'Menghapus...' : 'Ya, Hapus'}
                                </Button>
                            </DialogFooter>
                        </>
                    )}
                </DialogContent>
            </Dialog>
        </>
    );
}

AdminLaporanIndex.layout = {
    breadcrumbs,
};
