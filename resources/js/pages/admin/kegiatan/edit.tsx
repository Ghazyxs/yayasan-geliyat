import { Head, Link } from '@inertiajs/react';
import { ArrowLeft } from 'lucide-react';
import { KegiatanFormEditor } from './form-editor';
import { type BidangOption, type ContentItem } from './types';

interface EditKegiatanProps {
    item: ContentItem;
    bidangList: BidangOption[];
}

export default function KegiatanEdit({ item, bidangList }: EditKegiatanProps) {
    const detailHref =
        item.jenis_konten === 'berita_umum'
            ? `/admin/berita-umum/${item.id}`
            : `/admin/kegiatan/${item.id}`;

    return (
        <>
            <Head title={`Edit Publikasi - ${item.judul}`} />

            <div className="flex min-h-screen flex-col gap-6 bg-[#f8fafb] p-4 font-poppins text-slate-800 sm:p-6 lg:p-8">
                <div>
                    <h1 className="text-2xl font-bold tracking-tight text-slate-800 sm:text-3xl">
                        Edit{' '}
                        {item.jenis_konten === 'berita_umum'
                            ? 'Berita Umum'
                            : 'Berita Kegiatan'}
                    </h1>
                    <p className="mt-1 text-sm text-slate-500">
                        Perbarui judul, isi berita, metadata, dan dokumentasi
                        untuk &ldquo;{item.judul}&rdquo;.
                    </p>

                    <div className="mt-4 flex flex-wrap items-center gap-2.5">
                        <Link
                            href={detailHref}
                            className="inline-flex items-center gap-2 rounded-lg border border-[#e4eaec] bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
                        >
                            <ArrowLeft className="size-3.5" />
                            <span>Kembali ke detail</span>
                        </Link>
                        <Link
                            href="/admin/kegiatan"
                            className="inline-flex items-center rounded-lg border border-[#e4eaec] bg-white px-4 py-2 text-xs font-medium text-slate-600 shadow-2xs transition hover:bg-slate-50"
                        >
                            Kembali ke daftar
                        </Link>
                    </div>
                </div>

                <KegiatanFormEditor
                    mode="edit"
                    bidangList={bidangList}
                    item={item}
                    cancelHref={detailHref}
                />
            </div>
        </>
    );
}

KegiatanEdit.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: '/dashboard' },
        { title: 'Pengelolaan Kegiatan', href: '/admin/kegiatan' },
        { title: 'Edit Publikasi', href: '#' },
    ],
};
