export interface BidangOption {
    id: number;
    kode: string;
    nama: string;
}

export interface AnakYatimOption {
    id: number;
    nama_lengkap: string;
    jenjang: string;
    kelurahan: string;
    bidang?: BidangOption[];
}

export interface VerifikatorInfo {
    id: number;
    name: string;
}

export interface TransaksiInfo {
    id: number;
    kode_transaksi: string;
    tipe: 'pemasukan' | 'pengeluaran';
    kategori: string;
    nominal: number;
    status_transaksi: 'valid' | 'void';
    tanggal_transaksi: string | null;
    keterangan: string;
}

export interface DonasiItem {
    id: number;
    kode_donasi: string;
    nama_donatur: string;
    no_whatsapp: string | null;
    jenis_donasi: string;
    anak_yatim_id: number | null;
    rekening_tujuan: string;
    nominal: number;
    nominal_refund: number;
    nominal_bersih: number;
    pesan_doa: string | null;
    metode_pembayaran?: string | null;
    metode_label?: string | null;
    midtrans_transaction_id?: string | null;
    midtrans_payment_type?: string | null;
    midtrans_transaction_status?: string | null;
    email_donatur?: string | null;
    paid_at?: string | null;
    status_verifikasi: 'menunggu' | 'terverifikasi' | 'ditolak' | 'dibatalkan';
    verified_at: string | null;
    verified_at_formatted: string | null;
    verified_by: number | null;
    catatan_verifikasi: string | null;
    created_at: string | null;
    created_at_formatted: string | null;
    created_date: string | null;
    has_bukti_transfer: boolean;
    bukti_transfer_url: string | null;
    bukti_transfer_is_pdf: boolean;
    anak_yatim: AnakYatimOption | null;
    verifikator: VerifikatorInfo | null;
    transaksi: TransaksiInfo | null;
    can_verify: boolean;
    can_cancel: boolean;
}

export interface PaginationLink {
    url: string | null;
    label: string;
    active: boolean;
}

export interface PaginatedDonasi {
    data: DonasiItem[];
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    from: number | null;
    to: number | null;
    links: PaginationLink[];
}

const STATUS_BADGE = {
    menunggu: {
        label: 'Menunggu Verifikasi',
        className: 'border-amber-200 bg-amber-50/90 text-amber-700',
    },
    terverifikasi: {
        label: 'Terverifikasi (Lunas)',
        className: 'border-emerald-200 bg-emerald-50/90 text-emerald-700',
    },
    dibatalkan: {
        label: 'Dibatalkan / Kedaluwarsa',
        className: 'border-slate-200 bg-slate-100 text-slate-600',
    },
    ditolak: {
        label: 'Gagal',
        className: 'border-slate-200 bg-slate-100 text-slate-600',
    },
};

export function getDonasiStatusBadge(donasi: DonasiItem) {
    const badge = STATUS_BADGE[donasi.status_verifikasi];

    if (
        donasi.metode_pembayaran === 'midtrans' &&
        donasi.status_verifikasi === 'menunggu'
    ) {
        return { ...badge, label: 'Menunggu Pembayaran' };
    }

    return badge;
}

export function formatRupiah(nominal: number): string {
    return `Rp ${Number(nominal || 0).toLocaleString('id-ID')}`;
}

export function decodePaginationLabel(label: string): string {
    return label
        .replace(/&laquo;\s*Previous/i, 'Sebelumnya')
        .replace(/Next\s*&raquo;/i, 'Berikutnya')
        .replace(/&laquo;/g, '«')
        .replace(/&raquo;/g, '»');
}
