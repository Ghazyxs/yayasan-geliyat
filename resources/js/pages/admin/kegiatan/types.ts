export interface BidangOption {
    id: number;
    kode: string;
    nama: string;
}

export interface DokumentasiItem {
    url: string;
    caption: string;
}

export interface ContentItem {
    uid: string;
    id: number;
    jenis_konten: 'berita_kegiatan' | 'berita_umum';
    judul: string;
    slug?: string;
    kategori: string;
    bidang_id: number | null;
    bidang: BidangOption | null;
    lokasi: string | null;
    tanggal_iso: string;
    tanggal_formatted: string;
    ringkasan: string;
    isi_konten: string;
    gambar_url: string | null;
    dokumentasi: DokumentasiItem[];
    penulis: string;
    public_url: string;
    can_update: boolean;
    can_delete: boolean;
}

export interface PaginationLink {
    url: string | null;
    label: string;
    active: boolean;
}

export interface PaginatedItems {
    data: ContentItem[];
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    from: number | null;
    to: number | null;
    links: PaginationLink[];
}

export interface NewGalleryEntry {
    file: File;
    previewUrl: string;
    caption: string;
}

export interface KegiatanFormState {
    jenis_konten: 'berita_kegiatan' | 'berita_umum';
    judul: string;
    bidang_id: string;
    tanggal_kegiatan: string;
    lokasi: string;
    isi_berita: string;
    isi: string;
    gambar: File | null;
    dokumentasi_files?: File[];
    [field: `dokumentasi_files.${number}`]: File;
    hapus_gambar: boolean;
}

export const KATEGORI_LIST = [
    'Pendidikan',
    'Keagamaan',
    'Kemanusiaan',
    'Ekonomi',
];

export function decodePaginationLabel(label: string): string {
    return label
        .replace(/&laquo;\s*Previous/i, 'Sebelumnya')
        .replace(/Next\s*&raquo;/i, 'Berikutnya')
        .replace(/&laquo;/g, '«')
        .replace(/&raquo;/g, '»');
}
