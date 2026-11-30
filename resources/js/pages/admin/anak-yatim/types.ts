export interface BidangItem {
    id: number;
    kode: string;
    nama: string;
    pivot?: {
        catatan_program?: string | null;
    };
}

export interface DokumenMeta {
    exists: boolean;
    url: string | null;
    is_pdf: boolean;
}

export interface AnakYatimItem {
    id: number;
    nama_lengkap: string;
    anak_ke: number | null;
    jenis_kelamin: 'L' | 'P';
    status_santunan: 'menerima' | 'menunggu';
    tempat_lahir: string | null;
    tanggal_lahir: string;
    jenjang: string;
    kelurahan: string;
    nama_ibu_kandung: string | null;
    no_telepon: string | null;
    nama_wali: string | null;
    no_telepon_wali: string | null;
    status_binaan: 'aktif' | 'alumni' | 'nonaktif';
    donasi_count?: number;
    bidang: BidangItem[];
    pembuat?: {
        id: number;
        name: string;
    } | null;
    created_at?: string | null;
    can_view_sensitive: boolean;
    can_update: boolean;
    can_delete: boolean;
    dokumen: {
        foto_anak: DokumenMeta | null;
        foto_kk: DokumenMeta | null;
        foto_akta_kelahiran: DokumenMeta | null;
        foto_akta_kematian_ayah: DokumenMeta | null;
    };
}

export interface AnakFormData {
    nik: string;
    no_kk: string;
    nama_lengkap: string;
    anak_ke: string;
    jenis_kelamin: 'L' | 'P';
    status_santunan: 'menerima' | 'menunggu';
    tempat_lahir: string;
    tanggal_lahir: string;
    jenjang: string;
    kelurahan: string;
    alamat_detail: string;
    nama_ibu_kandung: string;
    no_telepon: string;
    nama_wali: string;
    no_telepon_wali: string;
    foto_anak: File | null;
    foto_kk: File | null;
    foto_akta_kelahiran: File | null;
    foto_akta_kematian_ayah: File | null;
    update_sensitive: boolean;
}

export interface PaginationLink {
    url: string | null;
    label: string;
    active: boolean;
}

export interface PaginatedAnakYatim {
    data: AnakYatimItem[];
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    from: number | null;
    to: number | null;
    links: PaginationLink[];
}

export const jenjangBadgeColor: Record<string, string> = {
    SD: 'border-teal-200/70 bg-teal-50/60 text-[#087f8c]',
    SMP: 'border-sky-200/70 bg-sky-50/60 text-sky-700',
    'SMA/SMK': 'border-indigo-200/70 bg-indigo-50/60 text-indigo-700',
    'Perguruan Tinggi': 'border-cyan-200/70 bg-cyan-50/60 text-cyan-800',
    Lainnya: 'border-slate-200 bg-slate-50 text-slate-700',
};

export function formatTanggalIndo(dateStr: string | null | undefined): string {
    if (!dateStr) return '-';
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    });
}

export function hitungUsia(dateStr: string | null | undefined): string {
    if (!dateStr) return '';
    const birth = new Date(dateStr);
    if (Number.isNaN(birth.getTime())) return '';
    const today = new Date();
    let age = today.getFullYear() - birth.getFullYear();
    const m = today.getMonth() - birth.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
        age--;
    }
    return age >= 0 ? `${age} thn` : '';
}

export function countUploadedDocs(dokumen?: AnakYatimItem['dokumen']): number {
    if (!dokumen) return 0;
    return [
        dokumen.foto_anak,
        dokumen.foto_kk,
        dokumen.foto_akta_kelahiran,
        dokumen.foto_akta_kematian_ayah,
    ].filter((d) => d?.exists).length;
}

export function getInitials(nama: string | null | undefined): string {
    if (!nama) return 'AY';
    const parts = nama.trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'AY';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}
