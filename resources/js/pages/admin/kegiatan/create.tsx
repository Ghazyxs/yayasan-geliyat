import { Head, Link } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';
import { KegiatanFormEditor } from './form-editor';
import { type BidangOption } from './types';

interface CreateKegiatanProps {
    bidangList: BidangOption[];
    defaultBidangId: string;
}

export default function KegiatanCreate({
    bidangList,
    defaultBidangId,
}: CreateKegiatanProps) {
    return (
        <>
            <Head title="Tambah Kegiatan & Berita" />

            <div className="flex min-h-screen flex-col gap-6 bg-[#f8fafb] p-4 font-poppins text-slate-800 sm:p-6 lg:p-8">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                        <h1 className="text-2xl font-bold tracking-tight text-slate-800 sm:text-3xl">
                            Tambah Publikasi Baru
                        </h1>
                        <p className="mt-1 text-sm text-slate-500">
                            Pilih jenis publikasi: Berita Kegiatan (otomatis
                            masuk Beranda & Rekap Tahunan) atau Berita Umum.
                        </p>
                    </div>

                    <Link
                        href="/admin/kegiatan"
                        className="inline-flex w-fit shrink-0 items-center gap-2 rounded-lg border border-[#e4eaec] bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
                    >
                        <ArrowLeft className="size-3.5" />
                        <span>Kembali ke daftar</span>
                    </Link>
                </div>

                <KegiatanFormEditor
                    mode="create"
                    bidangList={bidangList}
                    defaultBidangId={defaultBidangId}
                    cancelHref="/admin/kegiatan"
                />
            </div>
        </>
    );
}

KegiatanCreate.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: '/dashboard' },
        { title: 'Pengelolaan Kegiatan', href: '/admin/kegiatan' },
        { title: 'Tambah Publikasi', href: '/admin/kegiatan/create' },
    ],
};
