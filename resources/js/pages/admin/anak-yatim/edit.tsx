import { Head, Link, useForm } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';
import { FormEvent, useEffect, useRef, useState } from 'react';
import { DateInput } from '@/components/admin/date-input';
import { toast } from 'sonner';
import { AnakProfileCard } from '@/components/admin/anak-profile-card';
import { BrandSelect } from '@/components/admin/brand-select';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    type AnakFormData,
    type AnakYatimItem,
    type DokumenMeta,
} from './types';

interface EditPageProps {
    anak: AnakYatimItem;
    jenjangList: string[];
    kelurahanList: string[];
}

export default function AnakYatimEdit({
    anak,
    jenjangList,
    kelurahanList,
}: EditPageProps) {
    const [isLoadingSensitive, setIsLoadingSensitive] = useState(false);

    const fotoAnakRef = useRef<HTMLInputElement | null>(null);
    const fotoKkRef = useRef<HTMLInputElement | null>(null);
    const fotoAktaLahirRef = useRef<HTMLInputElement | null>(null);
    const fotoAktaKematianRef = useRef<HTMLInputElement | null>(null);

    const form = useForm<AnakFormData>({
        nik: '',
        no_kk: '',
        nama_lengkap: anak.nama_lengkap,
        anak_ke: anak.anak_ke ? String(anak.anak_ke) : '1',
        jenis_kelamin: anak.jenis_kelamin,
        status_santunan: anak.status_santunan || 'menunggu',
        tempat_lahir: anak.tempat_lahir || '',
        tanggal_lahir: anak.tanggal_lahir || '',
        jenjang: anak.jenjang,
        kelurahan: anak.kelurahan,
        alamat_detail: '',
        nama_ibu_kandung: anak.nama_ibu_kandung || '',
        no_telepon: anak.no_telepon || '',
        nama_wali: anak.nama_wali || '',
        no_telepon_wali: anak.no_telepon_wali || '',
        foto_anak: null,
        foto_kk: null,
        foto_akta_kelahiran: null,
        foto_akta_kematian_ayah: null,
        update_sensitive: false,
    });

    const [previewUrl, setPreviewUrl] = useState<string | null>(null);

    useEffect(() => {
        if (
            !form.data.foto_anak ||
            form.data.foto_anak.type === 'application/pdf'
        ) {
            setPreviewUrl(null);
            return;
        }

        const objectUrl = URL.createObjectURL(form.data.foto_anak);
        setPreviewUrl(objectUrl);

        return () => {
            URL.revokeObjectURL(objectUrl);
        };
    }, [form.data.foto_anak]);

    const loadSensitiveForEdit = async () => {
        setIsLoadingSensitive(true);
        try {
            const res = await fetch(`/admin/anak-yatim/${anak.id}/sensitive`, {
                headers: { Accept: 'application/json' },
            });
            if (!res.ok) {
                throw new Error('Gagal memuat data sensitif.');
            }
            const json = await res.json();
            form.setData((prev) => ({
                ...prev,
                nik: json.data?.nik || '',
                no_kk: json.data?.no_kk || '',
                alamat_detail: json.data?.alamat_detail || '',
                update_sensitive: true,
            }));
            toast.success(
                'Data sensitif (NIK, No. KK & alamat detail) berhasil dimuat.',
            );
        } catch {
            toast.error(
                'Anda tidak memiliki akses untuk membuka data sensitif anak ini.',
            );
        } finally {
            setIsLoadingSensitive(false);
        }
    };

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();

        form.transform((data) => {
            const payload: Record<string, unknown> = {
                ...data,
                update_sensitive: data.update_sensitive ? '1' : '0',
                _method: 'PUT',
            };

            if (!data.foto_anak) delete payload.foto_anak;
            if (!data.foto_kk) delete payload.foto_kk;
            if (!data.foto_akta_kelahiran) delete payload.foto_akta_kelahiran;
            if (!data.foto_akta_kematian_ayah) {
                delete payload.foto_akta_kematian_ayah;
            }

            return payload as unknown as AnakFormData;
        });

        form.post(`/admin/anak-yatim/${anak.id}`, {
            forceFormData: true,
            preserveScroll: true,
            onError: () => {
                toast.error(
                    'Periksa kembali isian formulir yang ditandai merah.',
                );
            },
        });
    };

    const dokumenFieldConfigs: Array<{
        key:
            | 'foto_anak'
            | 'foto_kk'
            | 'foto_akta_kelahiran'
            | 'foto_akta_kematian_ayah';
        label: string;
        inputRef: React.RefObject<HTMLInputElement | null>;
        error?: string;
        existingMeta?: DokumenMeta | null;
    }> = [
        {
            key: 'foto_anak',
            label: 'Foto Anak',
            inputRef: fotoAnakRef,
            error: form.errors.foto_anak,
            existingMeta: anak.dokumen?.foto_anak,
        },
        {
            key: 'foto_kk',
            label: 'Foto KK',
            inputRef: fotoKkRef,
            error: form.errors.foto_kk,
            existingMeta: anak.dokumen?.foto_kk,
        },
        {
            key: 'foto_akta_kelahiran',
            label: 'Foto Akta Kelahiran',
            inputRef: fotoAktaLahirRef,
            error: form.errors.foto_akta_kelahiran,
            existingMeta: anak.dokumen?.foto_akta_kelahiran,
        },
        {
            key: 'foto_akta_kematian_ayah',
            label: 'Foto Akta Kematian Ayah',
            inputRef: fotoAktaKematianRef,
            error: form.errors.foto_akta_kematian_ayah,
            existingMeta: anak.dokumen?.foto_akta_kematian_ayah,
        },
    ];

    const resolvedPhotoUrl = previewUrl || anak.dokumen?.foto_anak?.url || null;
    const isPdfPhoto = Boolean(
        !previewUrl &&
        (form.data.foto_anak?.type === 'application/pdf' ||
            anak.dokumen?.foto_anak?.is_pdf),
    );

    return (
        <>
            <Head title={`Edit Data Anak - ${anak.nama_lengkap}`} />
            <div className="flex min-h-screen flex-col gap-6 bg-[#f8fafb] p-4 font-poppins text-slate-800 sm:p-6 lg:p-8">
                {/* Header */}
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-slate-800 sm:text-3xl">
                        Edit Data Anak
                    </h1>
                    <p className="mt-1 text-sm text-slate-500">
                        Perbarui data profil, pendidikan, keluarga, dan berkas
                        dokumen {anak.nama_lengkap}.
                    </p>

                    <div className="mt-4 flex flex-wrap items-center gap-2.5">
                        <Link
                            href={`/admin/anak-yatim/${anak.id}`}
                            className="inline-flex items-center gap-2 rounded-lg border border-[#e4eaec] bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
                        >
                            <ArrowLeft className="size-3.5" />
                            <span>Kembali ke detail</span>
                        </Link>
                        <Link
                            href="/admin/anak-yatim"
                            className="inline-flex items-center rounded-lg border border-[#e4eaec] bg-white px-4 py-2 text-xs font-medium text-slate-600 shadow-2xs transition hover:bg-slate-50"
                        >
                            Kembali ke daftar
                        </Link>
                    </div>
                </div>

                {/* 2-Column Layout: Sticky Left Profile Card + Vertical Scroll Form */}
                <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
                    <div className="lg:sticky lg:top-6 lg:col-span-4">
                        <AnakProfileCard
                            namaLengkap={form.data.nama_lengkap}
                            statusSantunan={form.data.status_santunan}
                            jenjang={form.data.jenjang}
                            kelurahan={form.data.kelurahan}
                            photoUrl={resolvedPhotoUrl}
                            isPdfPhoto={isPdfPhoto}
                            createdAt={anak.created_at ?? null}
                            pembuatName={anak.pembuat?.name ?? null}
                        />
                    </div>

                    <form
                        onSubmit={handleSubmit}
                        className="space-y-5 lg:col-span-8"
                    >
                        {/* Bagian 1: Identitas Dasar */}
                        <section className="space-y-4 rounded-2xl border border-[#e4eaec] bg-white p-6 shadow-2xs">
                            <h2 className="text-sm font-bold text-slate-800">
                                1. Identitas dasar anak
                            </h2>
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <div className="space-y-1.5">
                                    <Label
                                        htmlFor="nama_lengkap"
                                        className="text-xs font-medium text-slate-700"
                                    >
                                        Nama Lengkap{' '}
                                        <span className="text-rose-500">*</span>
                                    </Label>
                                    <Input
                                        id="nama_lengkap"
                                        value={form.data.nama_lengkap}
                                        onChange={(e) =>
                                            form.setData(
                                                'nama_lengkap',
                                                e.target.value,
                                            )
                                        }
                                        placeholder="Contoh: Ahmad Fauzan Ramadhan"
                                        className="border-[#e4eaec] bg-white text-slate-800 shadow-none placeholder:text-slate-400 focus-visible:border-[#14bace] focus-visible:ring-2 focus-visible:ring-[#14bace]/20"
                                        required
                                    />
                                    <InputError
                                        message={form.errors.nama_lengkap}
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <Label
                                        htmlFor="anak_ke"
                                        className="text-xs font-medium text-slate-700"
                                    >
                                        Anak ke-{' '}
                                        <span className="text-rose-500">*</span>
                                    </Label>
                                    <Input
                                        id="anak_ke"
                                        type="number"
                                        min={1}
                                        max={30}
                                        value={form.data.anak_ke}
                                        onChange={(e) =>
                                            form.setData(
                                                'anak_ke',
                                                e.target.value,
                                            )
                                        }
                                        placeholder="Contoh: 2"
                                        className="border-[#e4eaec] bg-white text-slate-800 shadow-none placeholder:text-slate-400 focus-visible:border-[#14bace] focus-visible:ring-2 focus-visible:ring-[#14bace]/20"
                                        required
                                    />
                                    <InputError message={form.errors.anak_ke} />
                                </div>

                                <div className="space-y-1.5">
                                    <Label
                                        htmlFor="tempat_lahir"
                                        className="text-xs font-medium text-slate-700"
                                    >
                                        Tempat Lahir{' '}
                                        <span className="text-rose-500">*</span>
                                    </Label>
                                    <Input
                                        id="tempat_lahir"
                                        value={form.data.tempat_lahir}
                                        onChange={(e) =>
                                            form.setData(
                                                'tempat_lahir',
                                                e.target.value,
                                            )
                                        }
                                        placeholder="Contoh: Bandung"
                                        className="border-[#e4eaec] bg-white text-slate-800 shadow-none placeholder:text-slate-400 focus-visible:border-[#14bace] focus-visible:ring-2 focus-visible:ring-[#14bace]/20"
                                        required
                                    />
                                    <InputError
                                        message={form.errors.tempat_lahir}
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <Label
                                        htmlFor="tanggal_lahir"
                                        className="text-xs font-medium text-slate-700"
                                    >
                                        Tanggal Lahir{' '}
                                        <span className="text-rose-500">*</span>
                                    </Label>
                                    <DateInput
                                        id="tanggal_lahir"
                                        pickerLabel="Pilih tanggal lahir"
                                        value={form.data.tanggal_lahir}
                                        onChange={(e) =>
                                            form.setData(
                                                'tanggal_lahir',
                                                e.target.value,
                                            )
                                        }
                                        className="border-[#e4eaec] bg-white text-slate-800 shadow-none focus-visible:border-[#14bace] focus-visible:ring-2 focus-visible:ring-[#14bace]/20"
                                        required
                                    />
                                    <InputError
                                        message={form.errors.tanggal_lahir}
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <Label
                                        htmlFor="jenis_kelamin"
                                        className="text-xs font-medium text-slate-700"
                                    >
                                        Jenis Kelamin{' '}
                                        <span className="text-rose-500">*</span>
                                    </Label>
                                    <BrandSelect
                                        id="jenis_kelamin"
                                        value={form.data.jenis_kelamin}
                                        onValueChange={(val) =>
                                            form.setData(
                                                'jenis_kelamin',
                                                val as 'L' | 'P',
                                            )
                                        }
                                        options={[
                                            {
                                                value: 'L',
                                                label: 'Laki-laki (L)',
                                            },
                                            {
                                                value: 'P',
                                                label: 'Perempuan (P)',
                                            },
                                        ]}
                                    />
                                    <InputError
                                        message={form.errors.jenis_kelamin}
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <Label
                                        htmlFor="status_santunan"
                                        className="text-xs font-medium text-slate-700"
                                    >
                                        Status Penerima Santunan{' '}
                                        <span className="text-rose-500">*</span>
                                    </Label>
                                    <BrandSelect
                                        id="status_santunan"
                                        value={form.data.status_santunan}
                                        onValueChange={(val) =>
                                            form.setData(
                                                'status_santunan',
                                                val as 'menerima' | 'menunggu',
                                            )
                                        }
                                        options={[
                                            {
                                                value: 'menerima',
                                                label: 'Menerima',
                                            },
                                            {
                                                value: 'menunggu',
                                                label: 'Menunggu',
                                            },
                                        ]}
                                    />
                                    <InputError
                                        message={form.errors.status_santunan}
                                    />
                                </div>
                            </div>
                        </section>

                        {/* Bagian 2: Pendidikan, Keluarga & Domisili */}
                        <section className="space-y-4 rounded-2xl border border-[#e4eaec] bg-white p-6 shadow-2xs">
                            <h2 className="text-sm font-bold text-slate-800">
                                2. Pendidikan, keluarga & domisili
                            </h2>
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <div className="space-y-1.5">
                                    <Label
                                        htmlFor="jenjang"
                                        className="text-xs font-medium text-slate-700"
                                    >
                                        Jenjang Pendidikan{' '}
                                        <span className="text-rose-500">*</span>
                                    </Label>
                                    <BrandSelect
                                        id="jenjang"
                                        value={form.data.jenjang}
                                        onValueChange={(val) =>
                                            form.setData('jenjang', val)
                                        }
                                        options={jenjangList.map((j) => ({
                                            value: j,
                                            label: j,
                                        }))}
                                    />
                                    <InputError message={form.errors.jenjang} />
                                </div>

                                <div className="space-y-1.5">
                                    <Label
                                        htmlFor="kelurahan"
                                        className="text-xs font-medium text-slate-700"
                                    >
                                        Kelurahan Domisili{' '}
                                        <span className="text-rose-500">*</span>
                                    </Label>
                                    <BrandSelect
                                        id="kelurahan"
                                        value={form.data.kelurahan}
                                        onValueChange={(val) =>
                                            form.setData('kelurahan', val)
                                        }
                                        options={kelurahanList.map((k) => ({
                                            value: k,
                                            label: k,
                                        }))}
                                    />
                                    <InputError
                                        message={form.errors.kelurahan}
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <Label
                                        htmlFor="nama_ibu_kandung"
                                        className="text-xs font-medium text-slate-700"
                                    >
                                        Nama Ibu Kandung{' '}
                                        <span className="text-rose-500">*</span>
                                    </Label>
                                    <Input
                                        id="nama_ibu_kandung"
                                        value={form.data.nama_ibu_kandung}
                                        onChange={(e) =>
                                            form.setData(
                                                'nama_ibu_kandung',
                                                e.target.value,
                                            )
                                        }
                                        placeholder="Nama lengkap ibu kandung"
                                        className="border-[#e4eaec] bg-white text-slate-800 shadow-none placeholder:text-slate-400 focus-visible:border-[#14bace] focus-visible:ring-2 focus-visible:ring-[#14bace]/20"
                                        required
                                    />
                                    <InputError
                                        message={form.errors.nama_ibu_kandung}
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <Label
                                        htmlFor="no_telepon"
                                        className="text-xs font-medium text-slate-700"
                                    >
                                        Nomor Telepon
                                    </Label>
                                    <Input
                                        id="no_telepon"
                                        value={form.data.no_telepon}
                                        onChange={(e) =>
                                            form.setData(
                                                'no_telepon',
                                                e.target.value,
                                            )
                                        }
                                        placeholder="Contoh: 081234567890"
                                        className="border-[#e4eaec] bg-white text-slate-800 shadow-none placeholder:text-slate-400 focus-visible:border-[#14bace] focus-visible:ring-2 focus-visible:ring-[#14bace]/20"
                                    />
                                    <InputError
                                        message={form.errors.no_telepon}
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <Label
                                        htmlFor="nama_wali"
                                        className="text-xs font-medium text-slate-700"
                                    >
                                        Nama Wali / Pengasuh
                                    </Label>
                                    <Input
                                        id="nama_wali"
                                        value={form.data.nama_wali}
                                        onChange={(e) =>
                                            form.setData(
                                                'nama_wali',
                                                e.target.value,
                                            )
                                        }
                                        placeholder="Nama Ibu / Wali"
                                        className="border-[#e4eaec] bg-white text-slate-800 shadow-none placeholder:text-slate-400 focus-visible:border-[#14bace] focus-visible:ring-2 focus-visible:ring-[#14bace]/20"
                                    />
                                    <InputError
                                        message={form.errors.nama_wali}
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <Label
                                        htmlFor="no_telepon_wali"
                                        className="text-xs font-medium text-slate-700"
                                    >
                                        No. Telepon / WhatsApp Wali
                                    </Label>
                                    <Input
                                        id="no_telepon_wali"
                                        value={form.data.no_telepon_wali}
                                        onChange={(e) =>
                                            form.setData(
                                                'no_telepon_wali',
                                                e.target.value,
                                            )
                                        }
                                        placeholder="Contoh: 081234567890"
                                        className="border-[#e4eaec] bg-white text-slate-800 shadow-none placeholder:text-slate-400 focus-visible:border-[#14bace] focus-visible:ring-2 focus-visible:ring-[#14bace]/20"
                                    />
                                    <InputError
                                        message={form.errors.no_telepon_wali}
                                    />
                                </div>
                            </div>
                        </section>

                        {/* Bagian 3: Data Sensitif (UU PDP) */}
                        <section className="space-y-4 rounded-2xl border border-[#cbebf0] bg-white p-4 shadow-2xs sm:p-6">
                            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                                <h2 className="text-sm font-bold text-[#087f8c]">
                                    3. Data kependudukan terenkripsi (UU PDP)
                                </h2>

                                {anak.can_view_sensitive &&
                                    !form.data.update_sensitive && (
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            disabled={isLoadingSensitive}
                                            onClick={loadSensitiveForEdit}
                                            className="h-auto min-h-8 w-fit border border-[#cbebf0] bg-[#f7fcfd] py-1.5 text-left text-xs font-semibold whitespace-normal text-[#087f8c] shadow-none hover:bg-[#e8f8fa]"
                                        >
                                            {isLoadingSensitive
                                                ? 'Memuat...'
                                                : 'Muat & Ubah NIK / No. KK / Alamat'}
                                        </Button>
                                    )}
                            </div>

                            {!anak.can_view_sensitive ? (
                                <p className="text-xs leading-relaxed text-slate-600">
                                    Akses NIK, Nomor KK, dan alamat rumah detail
                                    dibatasi khusus untuk Super Admin dan admin
                                    yang berwenang. Data sensitif anak ini tetap
                                    aman dan tidak berubah.
                                </p>
                            ) : !form.data.update_sensitive ? (
                                <p className="text-xs leading-relaxed text-slate-600">
                                    NIK, Nomor KK, dan alamat detail saat ini
                                    tersimpan terenkripsi. Klik tombol di atas
                                    jika perlu memperbaruinya.
                                </p>
                            ) : (
                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                    <div className="space-y-1.5">
                                        <Label
                                            htmlFor="nik"
                                            className="text-xs font-medium text-slate-700"
                                        >
                                            NIK Anak (16 Digit — Dienkripsi)
                                        </Label>
                                        <Input
                                            id="nik"
                                            maxLength={16}
                                            value={form.data.nik}
                                            onChange={(e) =>
                                                form.setData(
                                                    'nik',
                                                    e.target.value.replace(
                                                        /\D/g,
                                                        '',
                                                    ),
                                                )
                                            }
                                            placeholder="16 digit NIK sesuai KK"
                                            className="border-[#e4eaec] bg-white font-mono text-slate-800 shadow-none placeholder:text-slate-400 focus-visible:border-[#14bace] focus-visible:ring-2 focus-visible:ring-[#14bace]/20"
                                        />
                                        <InputError message={form.errors.nik} />
                                    </div>

                                    <div className="space-y-1.5">
                                        <Label
                                            htmlFor="no_kk"
                                            className="text-xs font-medium text-slate-700"
                                        >
                                            Nomor KK (16 Digit — Dienkripsi)
                                        </Label>
                                        <Input
                                            id="no_kk"
                                            maxLength={16}
                                            value={form.data.no_kk}
                                            onChange={(e) =>
                                                form.setData(
                                                    'no_kk',
                                                    e.target.value.replace(
                                                        /\D/g,
                                                        '',
                                                    ),
                                                )
                                            }
                                            placeholder="16 digit Nomor Kartu Keluarga"
                                            className="border-[#e4eaec] bg-white font-mono text-slate-800 shadow-none placeholder:text-slate-400 focus-visible:border-[#14bace] focus-visible:ring-2 focus-visible:ring-[#14bace]/20"
                                        />
                                        <InputError
                                            message={form.errors.no_kk}
                                        />
                                    </div>

                                    <div className="space-y-1.5 sm:col-span-2">
                                        <Label
                                            htmlFor="alamat_detail"
                                            className="text-xs font-medium text-slate-700"
                                        >
                                            Alamat Rumah Lengkap (Rahasia)
                                        </Label>
                                        <Input
                                            id="alamat_detail"
                                            value={form.data.alamat_detail}
                                            onChange={(e) =>
                                                form.setData(
                                                    'alamat_detail',
                                                    e.target.value,
                                                )
                                            }
                                            placeholder="Nama jalan, nomor rumah, RT/RW"
                                            className="border-[#e4eaec] bg-white text-slate-800 shadow-none placeholder:text-slate-400 focus-visible:border-[#14bace] focus-visible:ring-2 focus-visible:ring-[#14bace]/20"
                                        />
                                        <InputError
                                            message={form.errors.alamat_detail}
                                        />
                                    </div>
                                </div>
                            )}
                        </section>

                        {/* Bagian 4: Unggah Dokumen & Foto */}
                        <section className="space-y-4 rounded-2xl border border-[#e4eaec] bg-white p-6 shadow-2xs">
                            <div>
                                <h2 className="text-sm font-bold text-slate-800">
                                    4. Unggah dokumen & foto (privasi)
                                </h2>
                                <p className="mt-0.5 text-xs text-slate-500">
                                    Format file yang diterima: PDF, PNG, JPG
                                    (maksimal 5 MB per berkas).
                                </p>
                            </div>

                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                {dokumenFieldConfigs.map((doc) => {
                                    const selectedFile = form.data[doc.key];
                                    return (
                                        <div
                                            key={doc.key}
                                            className="space-y-2 rounded-xl border border-[#e4eaec] bg-[#fbfcfc] p-3.5"
                                        >
                                            <div className="flex items-center justify-between gap-2">
                                                <Label
                                                    htmlFor={doc.key}
                                                    className="text-xs font-medium text-slate-700"
                                                >
                                                    {doc.label}
                                                </Label>
                                                {doc.existingMeta?.exists &&
                                                    !selectedFile && (
                                                        <span className="rounded bg-[#e8f8fa] px-1.5 py-0.5 text-[10px] font-semibold text-[#087f8c]">
                                                            Tersimpan
                                                        </span>
                                                    )}
                                            </div>

                                            <input
                                                ref={doc.inputRef}
                                                id={doc.key}
                                                type="file"
                                                accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
                                                onChange={(e) =>
                                                    form.setData(
                                                        doc.key,
                                                        e.target.files?.[0] ??
                                                            null,
                                                    )
                                                }
                                                className="block w-full cursor-pointer text-[11px] text-slate-600 file:mr-2.5 file:cursor-pointer file:rounded-md file:border file:border-[#cbebf0] file:bg-white file:px-2.5 file:py-1 file:text-[11px] file:font-semibold file:text-[#087f8c] hover:file:bg-[#e8f8fa]"
                                            />

                                            {selectedFile && (
                                                <div className="flex items-center justify-between gap-2 rounded bg-white px-2.5 py-1 text-[11px] text-[#087f8c]">
                                                    <span className="truncate font-medium">
                                                        {selectedFile.name}
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            form.setData(
                                                                doc.key,
                                                                null,
                                                            );
                                                            if (
                                                                doc.inputRef
                                                                    .current
                                                            ) {
                                                                doc.inputRef.current.value =
                                                                    '';
                                                            }
                                                        }}
                                                        className="shrink-0 font-semibold text-rose-600 hover:underline"
                                                    >
                                                        Batal
                                                    </button>
                                                </div>
                                            )}

                                            {doc.existingMeta?.url &&
                                                !selectedFile && (
                                                    <a
                                                        href={
                                                            doc.existingMeta.url
                                                        }
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        className="inline-block text-[11px] font-medium text-[#087f8c] underline hover:text-[#14bace]"
                                                    >
                                                        Lihat berkas saat ini
                                                    </a>
                                                )}

                                            <InputError message={doc.error} />
                                        </div>
                                    );
                                })}
                            </div>
                        </section>

                        {/* Action Bar */}
                        <div className="flex items-center justify-end gap-3 pt-1">
                            <Link
                                href={`/admin/anak-yatim/${anak.id}`}
                                className="inline-flex h-10 items-center justify-center rounded-lg border border-[#e4eaec] bg-white px-5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-800"
                            >
                                Batal
                            </Link>
                            <Button
                                type="submit"
                                disabled={form.processing}
                                className="h-10 bg-[#14bace] px-6 text-xs font-semibold text-white shadow-none hover:bg-[#0fa0ae] focus-visible:ring-2 focus-visible:ring-[#14bace]/30"
                            >
                                {form.processing
                                    ? 'Menyimpan...'
                                    : 'Simpan Perubahan'}
                            </Button>
                        </div>
                    </form>
                </div>
            </div>
        </>
    );
}

AnakYatimEdit.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: '/dashboard' },
        { title: 'Pengelolaan Anak Yatim', href: '/admin/anak-yatim' },
        { title: 'Edit Data Anak', href: '#' },
    ],
};
