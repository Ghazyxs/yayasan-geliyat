import { Head, Link, useForm } from '@inertiajs/react';
import { ArrowLeft, ArrowRight, Check } from 'lucide-react';
import { FormEvent, useRef, useState } from 'react';
import { DateInput } from '@/components/admin/date-input';
import { toast } from 'sonner';
import { BrandSelect } from '@/components/admin/brand-select';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { dashboard } from '@/routes';
import { anakYatim } from '@/routes/admin';
import { create, store } from '@/routes/admin/anak-yatim';
import { type AnakFormData } from './types';

interface CreatePageProps {
    jenjangList: string[];
    kelurahanList: string[];
}

type CreateFormData = Omit<
    AnakFormData,
    'nama_wali' | 'no_telepon_wali' | 'update_sensitive'
>;

const STEPS = [
    {
        number: 1,
        title: 'Identitas Dasar',
        subtitle: 'Nama, kelahiran, dan status santunan',
    },
    {
        number: 2,
        title: 'Pendidikan & Keluarga',
        subtitle: 'Sekolah, domisili, dan data ibu',
    },
    {
        number: 3,
        title: 'Data UU PDP',
        subtitle: 'NIK, Nomor KK & alamat terenkripsi',
    },
    {
        number: 4,
        title: 'Dokumen & Foto',
        subtitle: 'Unggah foto anak dan berkas pendamping',
    },
] as const;

const FIELD_STEP_MAP: Record<string, number> = {
    nama_lengkap: 1,
    anak_ke: 1,
    tempat_lahir: 1,
    tanggal_lahir: 1,
    jenis_kelamin: 1,
    status_santunan: 1,
    jenjang: 2,
    kelurahan: 2,
    nama_ibu_kandung: 2,
    no_telepon: 2,
    nik: 3,
    no_kk: 3,
    alamat_detail: 3,
    foto_anak: 4,
    foto_kk: 4,
    foto_akta_kelahiran: 4,
    foto_akta_kematian_ayah: 4,
};

export default function AnakYatimCreate({
    jenjangList,
    kelurahanList,
}: CreatePageProps) {
    const [step, setStep] = useState(1);
    const [maxStepReached, setMaxStepReached] = useState(1);
    const [clientErrors, setClientErrors] = useState<Record<string, string>>(
        {},
    );

    const fotoAnakRef = useRef<HTMLInputElement | null>(null);
    const fotoKkRef = useRef<HTMLInputElement | null>(null);
    const fotoAktaLahirRef = useRef<HTMLInputElement | null>(null);
    const fotoAktaKematianRef = useRef<HTMLInputElement | null>(null);

    const form = useForm<CreateFormData>({
        nik: '',
        no_kk: '',
        nama_lengkap: '',
        anak_ke: '1',
        jenis_kelamin: 'L',
        status_santunan: 'menunggu',
        tempat_lahir: '',
        tanggal_lahir: '',
        jenjang: jenjangList[0] || 'SD',
        kelurahan: kelurahanList[0] || 'Cigending',
        alamat_detail: '',
        nama_ibu_kandung: '',
        no_telepon: '',
        foto_anak: null,
        foto_kk: null,
        foto_akta_kelahiran: null,
        foto_akta_kematian_ayah: null,
    });

    const getFieldError = (field: keyof CreateFormData): string | undefined =>
        form.errors[field] || clientErrors[field];

    const setField = <K extends keyof CreateFormData>(
        field: K,
        value: CreateFormData[K],
    ) => {
        form.setData((previous) => ({ ...previous, [field]: value }));
        form.clearErrors(field);
        setClientErrors((previous) => {
            if (!previous[field]) return previous;
            const next = { ...previous };
            delete next[field];
            return next;
        });
    };

    const validateStep = (targetStep: number): boolean => {
        const errors: Record<string, string> = {};
        const data = form.data;

        const validateName = (
            field: 'nama_lengkap' | 'tempat_lahir' | 'nama_ibu_kandung',
            label: string,
            max: number,
        ) => {
            const value = data[field].trim();
            if (!value) {
                errors[field] = label + ' wajib diisi.';
            } else if (!/^[\p{L} ]+$/u.test(value)) {
                errors[field] = label + ' hanya boleh berisi huruf dan spasi.';
            } else if ([...value].length > max) {
                errors[field] = label + ' maksimal ' + max + ' karakter.';
            }
        };

        if (targetStep === 1) {
            validateName('nama_lengkap', 'Nama lengkap', 255);
            validateName('tempat_lahir', 'Tempat lahir', 100);
            if (!/^(?:[1-9]|[12]\d|30)$/.test(data.anak_ke)) {
                errors.anak_ke =
                    'Urutan anak harus berupa bilangan bulat dari 1 sampai 30.';
            }
            if (
                !data.tanggal_lahir ||
                !/^\d{4}-\d{2}-\d{2}$/.test(data.tanggal_lahir) ||
                data.tanggal_lahir > new Date().toISOString().slice(0, 10)
            ) {
                errors.tanggal_lahir =
                    'Isi tanggal lahir yang valid sampai dengan hari ini.';
            }
        }

        if (targetStep === 2) {
            validateName('nama_ibu_kandung', 'Nama ibu kandung', 255);
            if (!jenjangList.includes(data.jenjang))
                errors.jenjang = 'Pilih jenjang pendidikan.';
            if (!kelurahanList.includes(data.kelurahan))
                errors.kelurahan = 'Pilih kelurahan domisili.';
            if (
                data.no_telepon &&
                !/^[0-9+\-\s()]{1,30}$/.test(data.no_telepon)
            ) {
                errors.no_telepon =
                    'Periksa format nomor telepon (maksimal 30 karakter).';
            }
        }

        if (targetStep === 3) {
            if (!/^\d{16}$/.test(data.nik))
                errors.nik = 'NIK wajib berisi tepat 16 digit angka.';
            if (!/^\d{16}$/.test(data.no_kk))
                errors.no_kk = 'Nomor KK wajib berisi tepat 16 digit angka.';
            if (!data.alamat_detail.trim())
                errors.alamat_detail = 'Alamat rumah lengkap wajib diisi.';
            else if (data.alamat_detail.trim().length > 1000)
                errors.alamat_detail = 'Alamat maksimal 1000 karakter.';
        }

        if (targetStep === 4) {
            for (const { key, label } of dokumenFieldConfigs) {
                const file = data[key];
                if (!file) errors[key] = label + ' wajib diunggah.';
                else if (file.size > 5 * 1024 * 1024)
                    errors[key] = 'Ukuran berkas maksimal 5 MB.';
                else if (!/\.(pdf|png|jpe?g)$/i.test(file.name))
                    errors[key] = 'Pilih berkas PDF, PNG, atau JPG.';
            }
        }

        setClientErrors(errors);

        if (Object.keys(errors).length > 0) {
            toast.error('Periksa isian yang ditandai pada langkah ini.');
            return false;
        }

        return true;
    };

    const handleNextStep = () => {
        if (!validateStep(step)) {
            return;
        }
        const nextStep = Math.min(4, step + 1);
        setStep(nextStep);
        setMaxStepReached((prev) => Math.max(prev, nextStep));
    };

    const handlePrevStep = () => {
        setClientErrors({});
        setStep((prev) => Math.max(1, prev - 1));
    };

    const handleStepClick = (targetStep: number) => {
        if (targetStep === step) {
            return;
        }
        if (targetStep < step) {
            setClientErrors({});
            setStep(targetStep);
            return;
        }
        if (targetStep <= maxStepReached) {
            for (let current = step; current < targetStep; current++) {
                if (!validateStep(current)) {
                    setStep(current);
                    return;
                }
            }
            setStep(targetStep);
        }
    };

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();

        if (step < 4) {
            handleNextStep();
            return;
        }

        if (form.processing || !validateStep(4)) return;

        form.post(store.url(), {
            forceFormData: true,
            preserveScroll: true,
            onError: (errors) => {
                const errorSteps = Object.keys(errors)
                    .map((key) => FIELD_STEP_MAP[key] ?? 1)
                    .sort((a, b) => a - b);

                if (errorSteps.length > 0) {
                    setStep(errorSteps[0]);
                }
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
    }> = [
        {
            key: 'foto_anak',
            label: 'Foto Anak',
            inputRef: fotoAnakRef,
            error: getFieldError('foto_anak'),
        },
        {
            key: 'foto_kk',
            label: 'Foto KK',
            inputRef: fotoKkRef,
            error: getFieldError('foto_kk'),
        },
        {
            key: 'foto_akta_kelahiran',
            label: 'Foto Akta Kelahiran',
            inputRef: fotoAktaLahirRef,
            error: getFieldError('foto_akta_kelahiran'),
        },
        {
            key: 'foto_akta_kematian_ayah',
            label: 'Foto Akta Kematian Ayah',
            inputRef: fotoAktaKematianRef,
            error: getFieldError('foto_akta_kematian_ayah'),
        },
    ];

    return (
        <>
            <Head title="Tambah Data Anak" />
            <div className="flex min-h-screen flex-col gap-6 bg-[#f8fafb] p-4 font-poppins text-slate-800 sm:p-6 lg:p-8">
                {/* Header Section */}
                <div className="mx-auto flex w-full max-w-4xl flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight text-slate-800 sm:text-3xl">
                            Tambah Data Anak Yatim Binaan
                        </h1>
                        <p className="mt-1 text-sm text-slate-500">
                            Seluruh data anak bersifat privasi, disimpan aman
                            dan terenkripsi, serta tidak ditampilkan di halaman
                            publik website.
                        </p>
                    </div>
                    <Link
                        href={anakYatim.url()}
                        className="inline-flex w-fit items-center gap-2 rounded-lg border border-[#e4eaec] bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
                    >
                        <ArrowLeft className="size-3.5" />
                        <span>Kembali ke daftar</span>
                    </Link>
                </div>

                {/* Stepper Wizard Indicator */}
                <div className="mx-auto w-full max-w-4xl rounded-2xl border border-[#e4eaec] bg-white p-4 shadow-2xs sm:p-5">
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 sm:gap-3 lg:grid-cols-4">
                        {STEPS.map((item) => {
                            const isActive = step === item.number;
                            const isCompleted = step > item.number;
                            const isClickable = item.number <= maxStepReached;

                            return (
                                <button
                                    key={item.number}
                                    type="button"
                                    onClick={() => handleStepClick(item.number)}
                                    disabled={!isClickable && !isActive}
                                    className={`flex items-start gap-3 rounded-xl border p-3 text-left transition ${
                                        isActive
                                            ? 'border-[#14bace] bg-[#e8f8fa]/70'
                                            : isCompleted
                                              ? 'border-emerald-200 bg-emerald-50/50 hover:bg-emerald-50'
                                              : 'border-[#e4eaec] bg-[#fbfcfc] opacity-70'
                                    } ${isClickable ? 'cursor-pointer' : 'cursor-not-allowed'}`}
                                >
                                    <span
                                        className={`flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                                            isActive
                                                ? 'bg-[#14bace] text-white'
                                                : isCompleted
                                                  ? 'bg-emerald-600 text-white'
                                                  : 'bg-slate-200 text-slate-600'
                                        }`}
                                    >
                                        {isCompleted ? (
                                            <Check className="size-3.5" />
                                        ) : (
                                            item.number
                                        )}
                                    </span>
                                    <div className="min-w-0">
                                        <p
                                            className={`truncate text-xs font-semibold ${
                                                isActive
                                                    ? 'text-[#087f8c]'
                                                    : isCompleted
                                                      ? 'text-emerald-800'
                                                      : 'text-slate-600'
                                            }`}
                                        >
                                            {item.title}
                                        </p>
                                        <p className="mt-0.5 line-clamp-1 text-[11px] text-slate-400">
                                            {item.subtitle}
                                        </p>
                                    </div>
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Form Content Card */}
                <form
                    noValidate
                    onSubmit={handleSubmit}
                    className="mx-auto w-full max-w-4xl rounded-2xl border border-[#e4eaec] bg-white p-5 shadow-2xs sm:p-7"
                >
                    {step === 1 && (
                        <div className="space-y-4">
                            <div className="border-b border-[#f0f4f5] pb-3">
                                <h2 className="text-base font-bold text-slate-800">
                                    1. Identitas Dasar Anak
                                </h2>
                                <p className="mt-0.5 text-xs text-slate-500">
                                    Masukkan data identitas pokok dan status
                                    santunan anak.
                                </p>
                            </div>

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
                                        onChange={(e) => {
                                            setField(
                                                'nama_lengkap',
                                                e.target.value,
                                            );
                                        }}
                                        placeholder="Contoh: Ahmad Fauzan Ramadhan"
                                        className="border-[#e4eaec] bg-white text-slate-800 shadow-none placeholder:text-slate-400 focus-visible:border-[#14bace] focus-visible:ring-2 focus-visible:ring-[#14bace]/20"
                                    />
                                    <InputError
                                        message={getFieldError('nama_lengkap')}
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
                                        onChange={(e) => {
                                            setField('anak_ke', e.target.value);
                                        }}
                                        placeholder="Contoh: 2"
                                        className="border-[#e4eaec] bg-white text-slate-800 shadow-none placeholder:text-slate-400 focus-visible:border-[#14bace] focus-visible:ring-2 focus-visible:ring-[#14bace]/20"
                                    />
                                    <InputError
                                        message={getFieldError('anak_ke')}
                                    />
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
                                        onChange={(e) => {
                                            setField(
                                                'tempat_lahir',
                                                e.target.value,
                                            );
                                        }}
                                        placeholder="Contoh: Bandung"
                                        className="border-[#e4eaec] bg-white text-slate-800 shadow-none placeholder:text-slate-400 focus-visible:border-[#14bace] focus-visible:ring-2 focus-visible:ring-[#14bace]/20"
                                    />
                                    <InputError
                                        message={getFieldError('tempat_lahir')}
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
                                            setField(
                                                'tanggal_lahir',
                                                e.target.value,
                                            )
                                        }
                                        className="border-[#e4eaec] bg-white text-slate-800 shadow-none focus-visible:border-[#14bace] focus-visible:ring-2 focus-visible:ring-[#14bace]/20"
                                    />
                                    <InputError
                                        message={getFieldError('tanggal_lahir')}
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
                                            setField(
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
                                        message={getFieldError('jenis_kelamin')}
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
                                            setField(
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
                                        message={getFieldError(
                                            'status_santunan',
                                        )}
                                    />
                                </div>
                            </div>
                        </div>
                    )}

                    {step === 2 && (
                        <div className="space-y-4">
                            <div className="border-b border-[#f0f4f5] pb-3">
                                <h2 className="text-base font-bold text-slate-800">
                                    2. Pendidikan, Keluarga & Domisili
                                </h2>
                                <p className="mt-0.5 text-xs text-slate-500">
                                    Lengkapi jenjang pendidikan, kelurahan
                                    domisili, serta kontak ibu.
                                </p>
                            </div>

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
                                        onValueChange={(val) => {
                                            setField('jenjang', val);
                                        }}
                                        options={jenjangList.map((j) => ({
                                            value: j,
                                            label: j,
                                        }))}
                                    />
                                    <InputError
                                        message={getFieldError('jenjang')}
                                    />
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
                                        onValueChange={(val) => {
                                            setField('kelurahan', val);
                                        }}
                                        options={kelurahanList.map((k) => ({
                                            value: k,
                                            label: k,
                                        }))}
                                    />
                                    <InputError
                                        message={getFieldError('kelurahan')}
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
                                        onChange={(e) => {
                                            setField(
                                                'nama_ibu_kandung',
                                                e.target.value,
                                            );
                                        }}
                                        placeholder="Nama lengkap ibu kandung"
                                        className="border-[#e4eaec] bg-white text-slate-800 shadow-none placeholder:text-slate-400 focus-visible:border-[#14bace] focus-visible:ring-2 focus-visible:ring-[#14bace]/20"
                                    />
                                    <InputError
                                        message={getFieldError(
                                            'nama_ibu_kandung',
                                        )}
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
                                            setField(
                                                'no_telepon',
                                                e.target.value,
                                            )
                                        }
                                        placeholder="Contoh: 081234567890"
                                        className="border-[#e4eaec] bg-white text-slate-800 shadow-none placeholder:text-slate-400 focus-visible:border-[#14bace] focus-visible:ring-2 focus-visible:ring-[#14bace]/20"
                                    />
                                    <InputError
                                        message={getFieldError('no_telepon')}
                                    />
                                </div>
                            </div>
                        </div>
                    )}

                    {step === 3 && (
                        <div className="space-y-4">
                            <div className="border-b border-[#f0f4f5] pb-3">
                                <h2 className="text-base font-bold text-slate-800">
                                    3. Data Kependudukan Terenkripsi (UU PDP)
                                </h2>
                                <p className="mt-0.5 text-xs text-slate-500">
                                    Informasi NIK, Nomor KK, dan alamat lengkap
                                    dienkripsi otomatis di database.
                                </p>
                            </div>

                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                <div className="space-y-1.5">
                                    <Label
                                        htmlFor="nik"
                                        className="text-xs font-medium text-slate-700"
                                    >
                                        NIK Anak (16 Digit — Dienkripsi){' '}
                                        <span className="text-rose-500">*</span>
                                    </Label>
                                    <Input
                                        id="nik"
                                        maxLength={16}
                                        value={form.data.nik}
                                        onChange={(e) =>
                                            setField(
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
                                    <InputError
                                        message={getFieldError('nik')}
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <Label
                                        htmlFor="no_kk"
                                        className="text-xs font-medium text-slate-700"
                                    >
                                        Nomor KK (16 Digit — Dienkripsi){' '}
                                        <span className="text-rose-500">*</span>
                                    </Label>
                                    <Input
                                        id="no_kk"
                                        maxLength={16}
                                        value={form.data.no_kk}
                                        onChange={(e) =>
                                            setField(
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
                                        message={getFieldError('no_kk')}
                                    />
                                </div>

                                <div className="space-y-1.5 sm:col-span-2">
                                    <Label
                                        htmlFor="alamat_detail"
                                        className="text-xs font-medium text-slate-700"
                                    >
                                        Alamat Rumah Lengkap (Rahasia){' '}
                                        <span className="text-rose-500">*</span>
                                    </Label>
                                    <Input
                                        id="alamat_detail"
                                        value={form.data.alamat_detail}
                                        onChange={(e) =>
                                            setField(
                                                'alamat_detail',
                                                e.target.value,
                                            )
                                        }
                                        placeholder="Nama jalan, nomor rumah, RT/RW"
                                        className="border-[#e4eaec] bg-white text-slate-800 shadow-none placeholder:text-slate-400 focus-visible:border-[#14bace] focus-visible:ring-2 focus-visible:ring-[#14bace]/20"
                                    />
                                    <InputError
                                        message={getFieldError('alamat_detail')}
                                    />
                                </div>
                            </div>
                        </div>
                    )}

                    {step === 4 && (
                        <div className="space-y-4">
                            <div className="border-b border-[#f0f4f5] pb-3">
                                <h2 className="text-base font-bold text-slate-800">
                                    4. Unggah Dokumen & Foto (Privasi)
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
                                            className="space-y-2 rounded-xl border border-[#e4eaec] bg-[#fbfcfc] p-4"
                                        >
                                            <Label
                                                htmlFor={doc.key}
                                                className="text-xs font-semibold text-slate-700"
                                            >
                                                {doc.label}{' '}
                                                <span className="text-rose-500">
                                                    *
                                                </span>
                                            </Label>

                                            <input
                                                ref={doc.inputRef}
                                                id={doc.key}
                                                type="file"
                                                accept=".pdf,.png,.jpg,.jpeg,application/pdf,image/png,image/jpeg"
                                                onChange={(e) =>
                                                    setField(
                                                        doc.key,
                                                        e.target.files?.[0] ??
                                                            null,
                                                    )
                                                }
                                                className="block w-full cursor-pointer text-[11px] text-slate-600 file:mr-2.5 file:cursor-pointer file:rounded-md file:border file:border-[#cbebf0] file:bg-white file:px-2.5 file:py-1.5 file:text-[11px] file:font-semibold file:text-[#087f8c] hover:file:bg-[#e8f8fa]"
                                            />

                                            {selectedFile && (
                                                <div className="flex items-center justify-between gap-2 rounded-md border border-[#cbebf0] bg-white px-2.5 py-1.5 text-[11px] text-[#087f8c]">
                                                    <span className="truncate font-medium">
                                                        {selectedFile.name}
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setField(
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

                                            <InputError message={doc.error} />
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    )}

                    {/* Navigation Buttons */}
                    <div className="mt-8 flex items-center justify-end gap-2.5 border-t border-[#f0f4f5] pt-5 sm:justify-between">
                        <span className="hidden text-xs text-slate-400 sm:inline">
                            Langkah {step} dari {STEPS.length}
                        </span>

                        <div className="flex items-center justify-end gap-2.5">
                            {step === 1 ? (
                                <Link
                                    href={anakYatim.url()}
                                    className="inline-flex h-9 items-center justify-center rounded-lg border border-[#e4eaec] bg-white px-4 text-xs font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-800"
                                >
                                    Batal
                                </Link>
                            ) : (
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={handlePrevStep}
                                    className="h-9 border border-[#e4eaec] bg-white px-4 text-xs font-medium text-slate-700 shadow-none hover:bg-slate-50"
                                >
                                    <ArrowLeft className="mr-1.5 size-3.5" />
                                    Sebelumnya
                                </Button>
                            )}

                            {step < 4 ? (
                                <Button
                                    type="submit"
                                    className="h-9 bg-[#14bace] px-5 text-xs font-semibold text-white shadow-none hover:bg-[#0fa0ae]"
                                >
                                    Lanjut
                                    <ArrowRight className="ml-1.5 size-3.5" />
                                </Button>
                            ) : (
                                <Button
                                    type="submit"
                                    disabled={form.processing}
                                    className="h-9 bg-[#14bace] px-5 text-xs font-semibold text-white shadow-none hover:bg-[#0fa0ae]"
                                >
                                    {form.processing
                                        ? 'Menyimpan...'
                                        : 'Simpan Data Anak'}
                                </Button>
                            )}
                        </div>
                    </div>
                </form>
            </div>
        </>
    );
}

AnakYatimCreate.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard.url() },
        { title: 'Pengelolaan Anak Yatim', href: anakYatim.url() },
        { title: 'Tambah Data Anak', href: create.url() },
    ],
};
