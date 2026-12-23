import { Link, useForm, usePage } from '@inertiajs/react';
import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
import { DateInput } from '@/components/admin/date-input';
import { BrandSelect } from '@/components/admin/brand-select';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    type BidangOption,
    type ContentItem,
    type DokumentasiItem,
    type KegiatanFormState,
    type NewGalleryEntry,
} from './types';

interface KegiatanFormEditorProps {
    mode: 'create' | 'edit';
    bidangList: BidangOption[];
    defaultBidangId?: string;
    item?: ContentItem;
    cancelHref: string;
}

function revokeIfBlob(url: string | null | undefined): void {
    if (url && url.startsWith('blob:')) {
        URL.revokeObjectURL(url);
    }
}

export function KegiatanFormEditor({
    mode,
    bidangList,
    defaultBidangId = '',
    item,
    cancelHref,
}: KegiatanFormEditorProps) {
    const isEdit = mode === 'edit' && Boolean(item);
    const { maxImageDimension } = usePage<{ maxImageDimension: number }>()
        .props;
    const maxSide = maxImageDimension.toLocaleString('id-ID');
    const resolvedDefaultBidangId =
        item?.bidang_id !== null && item?.bidang_id !== undefined
            ? String(item.bidang_id)
            : defaultBidangId ||
              (bidangList[0] ? String(bidangList[0].id) : '');

    const [mainImagePreview, setMainImagePreview] = useState<string | null>(
        item?.gambar_url ?? null,
    );
    const [retainedDokumentasi, setRetainedDokumentasi] = useState<
        DokumentasiItem[]
    >(item?.dokumentasi ?? []);
    const [newGalleryEntries, setNewGalleryEntries] = useState<
        NewGalleryEntry[]
    >([]);

    const mainImageInputRef = useRef<HTMLInputElement | null>(null);
    const galleryInputRef = useRef<HTMLInputElement | null>(null);
    const mainImagePreviewRef = useRef<string | null>(mainImagePreview);
    const newGalleryEntriesRef = useRef<NewGalleryEntry[]>(newGalleryEntries);

    useEffect(() => {
        mainImagePreviewRef.current = mainImagePreview;
    }, [mainImagePreview]);

    useEffect(() => {
        newGalleryEntriesRef.current = newGalleryEntries;
    }, [newGalleryEntries]);

    useEffect(() => {
        return () => {
            revokeIfBlob(mainImagePreviewRef.current);
            newGalleryEntriesRef.current.forEach((entry) =>
                revokeIfBlob(entry.previewUrl),
            );
        };
    }, []);

    const form = useForm<KegiatanFormState>({
        jenis_konten: item?.jenis_konten ?? 'berita_kegiatan',
        judul: item?.judul ?? '',
        bidang_id: resolvedDefaultBidangId,
        tanggal_kegiatan:
            item?.tanggal_iso || new Date().toISOString().slice(0, 10),
        lokasi: item?.lokasi ?? '',
        isi_berita:
            item?.jenis_konten === 'berita_kegiatan' ? item.isi_konten : '',
        isi: item?.jenis_konten === 'berita_umum' ? item.isi_konten : '',
        gambar: null,
        hapus_gambar: false,
    });

    const activeFormJenis = isEdit
        ? (item?.jenis_konten ?? 'berita_kegiatan')
        : form.data.jenis_konten;

    const clearGalleryErrors = () => {
        form.clearErrors(
            'dokumentasi_files',
            ...newGalleryEntries.map(
                (_, i) => `dokumentasi_files.${i}` as const,
            ),
        );
    };

    const handleMainImageChange = (e: ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0] ?? null;
        form.setData((prev) => ({
            ...prev,
            gambar: file,
            hapus_gambar: false,
        }));
        setMainImagePreview((prev) => {
            revokeIfBlob(prev);
            return file
                ? URL.createObjectURL(file)
                : (item?.gambar_url ?? null);
        });
    };

    const handleRemoveMainImage = () => {
        form.setData((prev) => ({
            ...prev,
            gambar: null,
            hapus_gambar: Boolean(item?.gambar_url),
        }));
        if (mainImageInputRef.current) {
            mainImageInputRef.current.value = '';
        }
        setMainImagePreview((prev) => {
            revokeIfBlob(prev);
            return null;
        });
    };

    const handleAddGalleryFiles = (e: ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files ?? []);
        if (files.length === 0) return;

        clearGalleryErrors();
        setNewGalleryEntries((prev) => {
            const remainingSlots = Math.max(0, 10 - prev.length);
            if (remainingSlots === 0) {
                return prev;
            }
            const mapped: NewGalleryEntry[] = files
                .slice(0, remainingSlots)
                .map((file) => ({
                    file,
                    previewUrl: URL.createObjectURL(file),
                    caption: '',
                }));
            return [...prev, ...mapped];
        });
        if (galleryInputRef.current) {
            galleryInputRef.current.value = '';
        }
    };

    const handleUpdateGalleryCaption = (index: number, caption: string) => {
        setNewGalleryEntries((prev) =>
            prev.map((entry, idx) =>
                idx === index ? { ...entry, caption } : entry,
            ),
        );
    };

    const handleRemoveNewGalleryEntry = (index: number) => {
        clearGalleryErrors();
        setNewGalleryEntries((prev) => {
            const target = prev[index];
            if (target) URL.revokeObjectURL(target.previewUrl);
            return prev.filter((_, idx) => idx !== index);
        });
    };

    const handleRemoveRetainedDoc = (index: number) => {
        setRetainedDokumentasi((prev) =>
            prev.filter((_, idx) => idx !== index),
        );
    };

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();

        const targetJenis = activeFormJenis;

        form.transform((data) => {
            const payload: Record<string, unknown> = {
                jenis_konten: targetJenis,
                judul: data.judul,
            };

            if (data.gambar) {
                payload.gambar = data.gambar;
            }
            if (isEdit && data.hapus_gambar) {
                payload.hapus_gambar = '1';
            }

            if (targetJenis === 'berita_umum') {
                payload.isi = data.isi;
            } else {
                payload.bidang_id = data.bidang_id;
                payload.tanggal_kegiatan = data.tanggal_kegiatan;
                payload.lokasi = data.lokasi;
                payload.isi_berita = data.isi_berita;

                if (isEdit) {
                    payload.retained_dokumentasi =
                        JSON.stringify(retainedDokumentasi);
                }

                if (newGalleryEntries.length > 0) {
                    payload.dokumentasi_files = newGalleryEntries.map(
                        (entry) => entry.file,
                    );
                    payload.dokumentasi_captions = newGalleryEntries.map(
                        (entry) => entry.caption,
                    );
                }
            }

            if (isEdit) {
                payload._method = 'PUT';
            }

            return payload as unknown as KegiatanFormState;
        });

        let submitUrl = '/admin/kegiatan';
        if (isEdit && item) {
            submitUrl =
                item.jenis_konten === 'berita_umum'
                    ? `/admin/berita-umum/${item.id}`
                    : `/admin/kegiatan/${item.id}`;
        }

        form.post(submitUrl, {
            forceFormData: true,
            preserveScroll: true,
        });
    };

    return (
        <form
            onSubmit={handleSubmit}
            className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12"
        >
            {/* Left Column: Type, Title & Main Article Content */}
            <div className="space-y-5 lg:col-span-8">
                <section className="space-y-4 rounded-2xl border border-[#e4eaec] bg-white p-4 shadow-2xs sm:p-6">
                    {!isEdit ? (
                        <div className="space-y-1.5">
                            <span className="block text-xs font-semibold text-slate-700">
                                Jenis Publikasi
                            </span>
                            <div className="grid grid-cols-2 gap-2 rounded-xl border border-[#cbebf0] bg-[#f7fcfd] p-1.5">
                                <button
                                    type="button"
                                    onClick={() =>
                                        form.setData(
                                            'jenis_konten',
                                            'berita_kegiatan',
                                        )
                                    }
                                    className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
                                        activeFormJenis === 'berita_kegiatan'
                                            ? 'bg-[#14bace] text-white shadow-2xs'
                                            : 'text-[#087f8c] hover:bg-[#e8f8fa]'
                                    }`}
                                >
                                    Berita Kegiatan
                                </button>
                                <button
                                    type="button"
                                    onClick={() =>
                                        form.setData(
                                            'jenis_konten',
                                            'berita_umum',
                                        )
                                    }
                                    className={`rounded-lg px-3 py-2 text-xs font-semibold transition ${
                                        activeFormJenis === 'berita_umum'
                                            ? 'bg-[#14bace] text-white shadow-2xs'
                                            : 'text-[#087f8c] hover:bg-[#e8f8fa]'
                                    }`}
                                >
                                    Berita Umum
                                </button>
                            </div>
                        </div>
                    ) : (
                        <div className="inline-block rounded-md border border-[#cbebf0] bg-[#e8f8fa] px-3 py-1 text-xs font-semibold text-[#087f8c]">
                            Tipe:{' '}
                            {activeFormJenis === 'berita_kegiatan'
                                ? 'Berita Kegiatan'
                                : 'Berita Umum'}
                        </div>
                    )}

                    <div className="space-y-1.5">
                        <Label
                            htmlFor="judul_publikasi"
                            className="text-xs font-medium text-slate-700"
                        >
                            {activeFormJenis === 'berita_kegiatan'
                                ? 'Judul Kegiatan / Berita'
                                : 'Judul Berita'}{' '}
                            <span className="text-rose-500">*</span>
                        </Label>
                        <Input
                            id="judul_publikasi"
                            required
                            value={form.data.judul}
                            onChange={(e) =>
                                form.setData('judul', e.target.value)
                            }
                            placeholder={
                                activeFormJenis === 'berita_kegiatan'
                                    ? 'Contoh: Santunan Rutin & Bingkisan Sekolah Anak Binaan'
                                    : 'Contoh: Jadwal Penyaluran Santunan Bulan Ini'
                            }
                            className="border-[#e4eaec] bg-white text-slate-800 shadow-none focus-visible:border-[#14bace] focus-visible:ring-2 focus-visible:ring-[#14bace]/20"
                        />
                        <InputError message={form.errors.judul} />
                    </div>

                    {activeFormJenis === 'berita_kegiatan' ? (
                        <div className="space-y-1.5">
                            <Label
                                htmlFor="isi_berita"
                                className="text-xs font-medium text-slate-700"
                            >
                                Deskripsi Isi Berita Kegiatan{' '}
                                <span className="text-rose-500">*</span>
                            </Label>
                            <textarea
                                id="isi_berita"
                                required
                                rows={11}
                                value={form.data.isi_berita}
                                onChange={(e) =>
                                    form.setData('isi_berita', e.target.value)
                                }
                                placeholder="Tuliskan deskripsi lengkap pelaksanaan kegiatan dan dampaknya..."
                                className="w-full rounded-xl border border-[#e4eaec] bg-white px-3.5 py-2.5 text-xs leading-relaxed text-slate-800 focus:border-[#14bace] focus:ring-2 focus:ring-[#14bace]/20 focus:outline-hidden"
                            />
                            <InputError message={form.errors.isi_berita} />
                        </div>
                    ) : (
                        <div className="space-y-1.5">
                            <Label
                                htmlFor="isi_berita_umum"
                                className="text-xs font-medium text-slate-700"
                            >
                                Deskripsi Isi Berita{' '}
                                <span className="text-rose-500">*</span>
                            </Label>
                            <textarea
                                id="isi_berita_umum"
                                required
                                rows={11}
                                value={form.data.isi}
                                onChange={(e) =>
                                    form.setData('isi', e.target.value)
                                }
                                placeholder="Tuliskan isi berita, artikel, atau pengumuman untuk masyarakat..."
                                className="w-full rounded-xl border border-[#e4eaec] bg-white px-3.5 py-2.5 text-xs leading-relaxed text-slate-800 focus:border-[#14bace] focus:ring-2 focus:ring-[#14bace]/20 focus:outline-hidden"
                            />
                            <InputError message={form.errors.isi} />
                        </div>
                    )}
                </section>
            </div>

            {/* Right Column: Metadata, Cover Image, Gallery & Submit */}
            <div className="space-y-5 lg:sticky lg:top-6 lg:col-span-4">
                {activeFormJenis === 'berita_kegiatan' && (
                    <section className="space-y-4 rounded-2xl border border-[#e4eaec] bg-white p-5 shadow-2xs">
                        <h2 className="text-sm font-bold text-slate-800">
                            Detail Pelaksanaan
                        </h2>

                        <div className="space-y-3">
                            <div className="space-y-1.5">
                                <Label
                                    htmlFor="bidang_id"
                                    className="text-xs font-medium text-slate-700"
                                >
                                    Kategori Bidang{' '}
                                    <span className="text-rose-500">*</span>
                                </Label>
                                <BrandSelect
                                    id="bidang_id"
                                    value={form.data.bidang_id}
                                    onValueChange={(val) =>
                                        form.setData('bidang_id', val)
                                    }
                                    options={bidangList.map((b) => ({
                                        value: String(b.id),
                                        label: b.nama,
                                    }))}
                                />
                                <InputError message={form.errors.bidang_id} />
                            </div>

                            <div className="space-y-1.5">
                                <Label
                                    htmlFor="tanggal_kegiatan"
                                    className="text-xs font-medium text-slate-700"
                                >
                                    Tanggal Pelaksanaan{' '}
                                    <span className="text-rose-500">*</span>
                                </Label>
                                <DateInput
                                    id="tanggal_kegiatan"
                                    pickerLabel="Pilih tanggal kegiatan"
                                    required
                                    value={form.data.tanggal_kegiatan}
                                    onChange={(e) =>
                                        form.setData(
                                            'tanggal_kegiatan',
                                            e.target.value,
                                        )
                                    }
                                    className="border-[#e4eaec] bg-white text-slate-800 shadow-none focus-visible:border-[#14bace] focus-visible:ring-2 focus-visible:ring-[#14bace]/20"
                                />
                                <InputError
                                    message={form.errors.tanggal_kegiatan}
                                />
                            </div>

                            <div className="space-y-1.5">
                                <Label
                                    htmlFor="lokasi"
                                    className="text-xs font-medium text-slate-700"
                                >
                                    Lokasi Kegiatan{' '}
                                    <span className="text-rose-500">*</span>
                                </Label>
                                <Input
                                    id="lokasi"
                                    required
                                    value={form.data.lokasi}
                                    onChange={(e) =>
                                        form.setData('lokasi', e.target.value)
                                    }
                                    placeholder="Contoh: Masjid Besar Ujungberung"
                                    className="border-[#e4eaec] bg-white text-slate-800 shadow-none focus-visible:border-[#14bace] focus-visible:ring-2 focus-visible:ring-[#14bace]/20"
                                />
                                <InputError message={form.errors.lokasi} />
                            </div>
                        </div>
                    </section>
                )}

                {/* Foto Sampul Utama */}
                <section className="space-y-3 rounded-2xl border border-[#e4eaec] bg-white p-5 shadow-2xs">
                    <div>
                        <Label
                            htmlFor="gambar_utama"
                            className="text-sm font-bold text-slate-800"
                        >
                            {activeFormJenis === 'berita_kegiatan'
                                ? 'Dokumentasi Utama (Sampul)'
                                : 'Foto Berita (Opsional)'}
                        </Label>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                            Ditampilkan di beranda dan daftar publikasi. JPG,
                            PNG, atau WebP, maksimal 5 MB dan {maxSide} piksel
                            per sisi.
                        </p>
                    </div>

                    <input
                        ref={mainImageInputRef}
                        id="gambar_utama"
                        type="file"
                        accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                        onChange={handleMainImageChange}
                        className="block w-full cursor-pointer text-xs text-slate-600 file:mr-3 file:cursor-pointer file:rounded-md file:border file:border-[#cbebf0] file:bg-[#f7fcfd] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[#087f8c] hover:file:bg-[#e8f8fa]"
                    />

                    {mainImagePreview && (
                        <div className="space-y-2 pt-1">
                            <img
                                src={mainImagePreview}
                                alt="Preview gambar utama"
                                className="h-36 w-full rounded-xl border border-[#e4eaec] object-cover"
                            />
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={handleRemoveMainImage}
                                className="w-full border-rose-200 bg-white text-xs text-rose-600 hover:bg-rose-50"
                            >
                                Hapus Foto Sampul
                            </Button>
                        </div>
                    )}
                    <InputError message={form.errors.gambar} />
                </section>

                {/* Galeri Dokumentasi Multi-Foto (khusus Berita Kegiatan) */}
                {activeFormJenis === 'berita_kegiatan' && (
                    <section className="space-y-3 rounded-2xl border border-[#cbebf0] bg-[#f7fcfd] p-5 shadow-2xs">
                        <div>
                            <Label
                                htmlFor="dokumentasi_files"
                                className="text-xs font-bold text-[#087f8c]"
                            >
                                Galeri Dokumentasi Dalam Berita
                            </Label>
                            <p className="mt-0.5 text-[11px] text-slate-500">
                                Maksimal 10 foto JPG, PNG, atau WebP. Tiap foto
                                maksimal 5 MB dan {maxSide} piksel per sisi.
                            </p>
                        </div>

                        <input
                            ref={galleryInputRef}
                            id="dokumentasi_files"
                            type="file"
                            multiple
                            accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                            onChange={handleAddGalleryFiles}
                            className="block w-full cursor-pointer text-xs text-slate-600 file:mr-3 file:cursor-pointer file:rounded-md file:border file:border-[#cbebf0] file:bg-white file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[#087f8c] hover:file:bg-[#e8f8fa]"
                        />

                        {retainedDokumentasi.length > 0 && (
                            <div className="space-y-2">
                                <span className="text-[11px] font-semibold text-slate-600">
                                    Tersimpan ({retainedDokumentasi.length}):
                                </span>
                                <div className="space-y-2">
                                    {retainedDokumentasi.map((doc, idx) => (
                                        <div
                                            key={`${doc.url}-${idx}`}
                                            className="flex items-center gap-2.5 rounded-lg border border-[#e4eaec] bg-white p-2"
                                        >
                                            <img
                                                src={doc.url}
                                                alt={doc.caption}
                                                className="size-10 shrink-0 rounded object-cover"
                                            />
                                            <span className="min-w-0 flex-1 truncate text-[11px] text-slate-700">
                                                {doc.caption}
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    handleRemoveRetainedDoc(idx)
                                                }
                                                className="shrink-0 text-[11px] font-semibold text-rose-600 hover:underline"
                                            >
                                                Hapus
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {newGalleryEntries.length > 0 && (
                            <div className="space-y-2">
                                <span className="text-[11px] font-semibold text-[#087f8c]">
                                    Baru ditambahkan ({newGalleryEntries.length}
                                    ):
                                </span>
                                <div className="space-y-2">
                                    {newGalleryEntries.map((entry, idx) => (
                                        <div
                                            key={entry.previewUrl}
                                            className="space-y-2 rounded-lg border border-[#cbebf0] bg-white p-2"
                                        >
                                            <div className="flex items-center gap-2">
                                                <img
                                                    src={entry.previewUrl}
                                                    alt={entry.file.name}
                                                    className="size-10 shrink-0 rounded object-cover"
                                                />
                                                <span className="min-w-0 flex-1 truncate text-[11px] font-medium text-slate-700">
                                                    {entry.file.name}
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        handleRemoveNewGalleryEntry(
                                                            idx,
                                                        )
                                                    }
                                                    className="shrink-0 text-[11px] font-semibold text-rose-600 hover:underline"
                                                >
                                                    Batal
                                                </button>
                                            </div>
                                            <InputError
                                                message={
                                                    form.errors[
                                                        `dokumentasi_files.${idx}`
                                                    ]
                                                }
                                            />
                                            <input
                                                type="text"
                                                value={entry.caption}
                                                onChange={(e) =>
                                                    handleUpdateGalleryCaption(
                                                        idx,
                                                        e.target.value,
                                                    )
                                                }
                                                placeholder="Keterangan foto (opsional)"
                                                className="h-8 w-full rounded-md border border-[#e4eaec] px-2.5 text-xs text-slate-800 focus:border-[#14bace] focus:outline-hidden"
                                            />
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        <InputError message={form.errors.dokumentasi_files} />
                    </section>
                )}

                {/* Submit & Cancel Actions */}
                <div className="flex items-center justify-end gap-2.5 rounded-2xl border border-[#e4eaec] bg-white p-4 shadow-2xs">
                    <Link
                        href={cancelHref}
                        className="inline-flex h-9 items-center justify-center rounded-lg border border-[#e4eaec] bg-white px-4 text-xs font-medium text-slate-600 transition hover:bg-slate-50"
                    >
                        Batal
                    </Link>
                    <Button
                        type="submit"
                        disabled={form.processing}
                        className="h-9 flex-1 bg-[#14bace] px-5 text-xs font-semibold text-white shadow-none hover:bg-[#0fa0ae]"
                    >
                        {form.processing
                            ? 'Menyimpan...'
                            : isEdit
                              ? 'Simpan Perubahan'
                              : 'Publikasikan'}
                    </Button>
                </div>
            </div>
        </form>
    );
}
