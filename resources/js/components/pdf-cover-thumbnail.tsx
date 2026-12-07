import { useEffect, useRef, useState } from 'react';
import { Eye, FileText } from 'lucide-react';
import {
    GlobalWorkerOptions,
    getDocument,
} from 'pdfjs-dist/legacy/build/pdf.mjs';
import pdfWorkerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import { cn } from '@/lib/utils';

GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface PdfCoverThumbnailProps {
    /** URL dokumen PDF dari server (same-origin) */
    src?: string | null;
    /** File PDF lokal (misalnya dari input file sebelum diunggah) */
    file?: File | null;
    /** Judul dokumen untuk aksesibilitas */
    title?: string;
    /** Jika diisi, klik cover akan membuka tautan PDF di tab baru */
    href?: string | null;
    /** Teks overlay saat hover (hanya muncul jika href diisi) */
    hoverLabel?: string;
    /** Kelas tambahan untuk container cover */
    className?: string;
    /** Lebar target render internal canvas (px) agar tajam di layar retina */
    renderWidth?: number;
}

export function PdfCoverThumbnail({
    src,
    file,
    title = 'Sampul Dokumen PDF',
    href,
    hoverLabel = 'Lihat PDF',
    className,
    renderWidth = 420,
}: PdfCoverThumbnailProps) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const [status, setStatus] = useState<'loading' | 'ready' | 'error'>(
        src || file ? 'loading' : 'error',
    );
    const [pageCount, setPageCount] = useState<number | null>(null);

    useEffect(() => {
        if (!src && !file) {
            setStatus('error');
            setPageCount(null);
            return;
        }

        let cancelled = false;
        const abortController = new AbortController();
        let loadingTask: ReturnType<typeof getDocument> | null = null;
        let renderTask: { cancel: () => void; promise: Promise<void> } | null =
            null;

        setStatus('loading');
        setPageCount(null);

        async function renderFirstPage() {
            try {
                let data: Uint8Array;

                if (file) {
                    const buffer = await file.arrayBuffer();
                    data = new Uint8Array(buffer);
                } else if (src) {
                    const response = await fetch(src, {
                        credentials: 'same-origin',
                        signal: abortController.signal,
                    });
                    if (!response.ok) {
                        throw new Error(`HTTP ${response.status}`);
                    }
                    const buffer = await response.arrayBuffer();
                    data = new Uint8Array(buffer);
                } else {
                    return;
                }

                if (cancelled) return;

                loadingTask = getDocument({ data });
                const pdf = await loadingTask.promise;

                if (cancelled) {
                    void loadingTask.destroy();
                    return;
                }

                setPageCount(pdf.numPages);

                const page = await pdf.getPage(1);
                if (cancelled) {
                    void loadingTask.destroy();
                    return;
                }

                const baseViewport = page.getViewport({ scale: 1 });
                const scale = renderWidth / baseViewport.width;
                const viewport = page.getViewport({ scale });

                const canvas = canvasRef.current;
                if (!canvas) {
                    void loadingTask.destroy();
                    return;
                }

                canvas.width = Math.ceil(viewport.width);
                canvas.height = Math.ceil(viewport.height);

                renderTask = page.render({
                    canvas,
                    viewport,
                });

                await renderTask.promise;

                if (!cancelled) {
                    setStatus('ready');
                }

                void loadingTask.destroy();
            } catch (error) {
                console.error('[PdfCoverThumbnail] Gagal merender PDF:', error);
                if (!cancelled) {
                    setStatus('error');
                }
            }
        }

        void renderFirstPage();

        return () => {
            cancelled = true;
            abortController.abort();
            try {
                renderTask?.cancel();
            } catch {
                // ignore cancellation error
            }
            if (loadingTask) {
                void loadingTask.destroy();
            }
        };
    }, [src, file, renderWidth]);

    const content = (
        <div
            className={cn(
                'group/cover relative aspect-[210/297] overflow-hidden rounded-xl border border-slate-200/90 bg-white shadow-xs transition-all',
                href &&
                    'hover:border-[#14bace]/70 hover:shadow-md focus-visible:ring-2 focus-visible:ring-[#14bace]',
                className,
            )}
            aria-label={title}
        >
            {/* Canvas halaman 1 PDF */}
            <canvas
                ref={canvasRef}
                className={cn(
                    'h-full w-full object-cover object-top transition-opacity duration-300',
                    status === 'ready' ? 'opacity-100' : 'opacity-0',
                )}
            />

            {/* Skeleton saat merender */}
            {status === 'loading' && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-gradient-to-b from-slate-50 to-slate-100 p-3">
                    <div className="h-2.5 w-3/4 animate-pulse rounded-full bg-slate-200" />
                    <div className="h-2 w-1/2 animate-pulse rounded-full bg-slate-200" />
                    <div className="mt-2 h-14 w-4/5 animate-pulse rounded-lg bg-slate-200/80" />
                    <div className="mt-auto h-2 w-2/3 animate-pulse rounded-full bg-slate-200" />
                </div>
            )}

            {/* Fallback jika PDF gagal dirender */}
            {status === 'error' && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-gradient-to-b from-rose-50/80 to-white p-3 text-center">
                    <div className="flex size-10 items-center justify-center rounded-xl bg-rose-100/80 text-rose-600">
                        <FileText className="size-5" />
                    </div>
                    <span className="font-poppins text-[10px] font-bold tracking-wider text-rose-600 uppercase">
                        PDF
                    </span>
                </div>
            )}

            {/* Badge jumlah halaman di sudut bawah */}
            {status === 'ready' && pageCount !== null && (
                <span className="pointer-events-none absolute right-1.5 bottom-1.5 rounded-md bg-slate-900/75 px-1.5 py-0.5 font-poppins text-[10px] font-semibold text-white backdrop-blur-[2px]">
                    {pageCount} hal
                </span>
            )}

            {/* Overlay hover jika clickable */}
            {href && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-slate-900/0 opacity-0 transition-all duration-200 group-hover/cover:bg-slate-900/35 group-hover/cover:opacity-100">
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-white/95 px-2.5 py-1.5 font-poppins text-[11px] font-bold text-[#087f8c] shadow-sm">
                        <Eye className="size-3.5" />
                        <span>{hoverLabel}</span>
                    </span>
                </div>
            )}
        </div>
    );

    if (href) {
        return (
            <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                title={title}
                className="block shrink-0 focus:outline-hidden"
            >
                {content}
            </a>
        );
    }

    return content;
}
