import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, ExternalLink, Pencil } from 'lucide-react';
import { type ContentItem } from './types';

interface ShowKegiatanProps {
    item: ContentItem;
}

export default function KegiatanShow({ item }: ShowKegiatanProps) {
    const editHref =
        item.jenis_konten === 'berita_umum'
            ? `/admin/berita-umum/${item.id}/edit`
            : `/admin/kegiatan/${item.id}/edit`;

    const paragraphs = item.isi_konten
        .split(/\r?\n/)
        .filter((line) => line.trim() !== '');

    return (
        <>
            <Head title={`Detail Publikasi - ${item.judul}`} />

            <div className="flex min-h-screen flex-col gap-6 bg-[#f8fafb] p-4 font-poppins text-slate-800 sm:p-6 lg:p-8">
                {/* Header */}
                <div className="mx-auto w-full max-w-5xl">
                    <div className="flex flex-wrap items-center gap-2">
                        <span
                            className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                                item.jenis_konten === 'berita_kegiatan'
                                    ? 'border-[#cbebf0] bg-[#e8f8fa] text-[#087f8c]'
                                    : 'border-sky-200 bg-sky-50 text-sky-700'
                            }`}
                        >
                            {item.jenis_konten === 'berita_kegiatan'
                                ? 'Berita Kegiatan'
                                : 'Berita Umum'}
                        </span>
                        <span className="text-xs text-slate-500">
                            {item.bidang?.nama || item.kategori} •{' '}
                            {item.tanggal_formatted}
                        </span>
                    </div>

                    <h1 className="mt-2 text-xl font-bold tracking-tight break-words text-slate-800 sm:text-3xl">
                        {item.judul}
                    </h1>
                    <p className="mt-1 text-sm text-slate-500">
                        {item.lokasi ? `Lokasi: ${item.lokasi} • ` : ''}
                        Penulis: {item.penulis}
                    </p>

                    <div className="mt-4 flex flex-wrap items-center gap-2.5">
                        <Link
                            href="/admin/kegiatan"
                            className="inline-flex items-center gap-2 rounded-lg border border-[#e4eaec] bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
                        >
                            <ArrowLeft className="size-3.5" />
                            <span>Kembali ke daftar</span>
                        </Link>

                        {item.can_update && (
                            <Link
                                href={editHref}
                                className="inline-flex items-center gap-2 rounded-lg bg-[#14bace] px-4 py-2 text-xs font-semibold text-white shadow-2xs transition hover:bg-[#0fa0ae]"
                            >
                                <Pencil className="size-3.5" />
                                <span>Edit publikasi</span>
                            </Link>
                        )}

                        <a
                            href={item.public_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-lg border border-[#cbebf0] bg-[#f7fcfd] px-4 py-2 text-xs font-semibold text-[#087f8c] shadow-2xs transition hover:bg-[#e8f8fa]"
                        >
                            <span>Buka di Halaman Publik</span>
                            <ExternalLink className="size-3.5" />
                        </a>
                    </div>
                </div>

                {/* Main Article & Media Content */}
                <div className="mx-auto w-full max-w-5xl space-y-5">
                    {item.gambar_url && (
                        <div className="overflow-hidden rounded-2xl border border-[#e4eaec] bg-white p-3 shadow-2xs">
                            <img
                                src={item.gambar_url}
                                alt={item.judul}
                                className="max-h-[420px] w-full rounded-xl object-cover"
                            />
                        </div>
                    )}

                    <article className="space-y-3 rounded-2xl border border-[#e4eaec] bg-white p-4 text-sm leading-relaxed text-slate-700 shadow-2xs sm:p-6">
                        {paragraphs.length > 0 ? (
                            paragraphs.map((para, idx) => (
                                <p key={idx}>{para}</p>
                            ))
                        ) : (
                            <p className="text-slate-400">
                                Belum ada isi konten tertulis.
                            </p>
                        )}
                    </article>

                    {item.dokumentasi.length > 0 && (
                        <section className="space-y-4 rounded-2xl border border-[#e4eaec] bg-white p-4 shadow-2xs sm:p-6">
                            <h2 className="text-sm font-bold text-slate-800">
                                Galeri Dokumentasi ({item.dokumentasi.length}{' '}
                                foto)
                            </h2>
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                                {item.dokumentasi.map((doc, idx) => (
                                    <figure
                                        key={idx}
                                        className="overflow-hidden rounded-xl border border-[#e4eaec] bg-[#fbfcfc]"
                                    >
                                        <img
                                            src={doc.url}
                                            alt={doc.caption}
                                            className="h-44 w-full object-cover"
                                        />
                                        {doc.caption && (
                                            <figcaption className="px-3.5 py-2.5 text-xs text-slate-600">
                                                {doc.caption}
                                            </figcaption>
                                        )}
                                    </figure>
                                ))}
                            </div>
                        </section>
                    )}
                </div>
            </div>
        </>
    );
}

KegiatanShow.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: '/dashboard' },
        { title: 'Pengelolaan Kegiatan', href: '/admin/kegiatan' },
        { title: 'Detail Publikasi', href: '#' },
    ],
};
