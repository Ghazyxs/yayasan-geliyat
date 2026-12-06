import type { ImgHTMLAttributes } from 'react';

interface ProtectedImageProps extends ImgHTMLAttributes<HTMLImageElement> {
    wrapperClassName?: string;
}

/**
 * Komponen gambar terproteksi untuk dokumentasi kegiatan & berita anak binaan:
 * menonaktifkan klik kanan, drag-and-drop, dan tahan lama (long-press save) di perangkat mobile.
 */
export function ProtectedImage({
    className = '',
    wrapperClassName = 'relative size-full',
    alt = '',
    ...props
}: ProtectedImageProps) {
    return (
        <div
            className={`protected-media ${wrapperClassName}`}
            onContextMenu={(e) => e.preventDefault()}
            onDragStart={(e) => e.preventDefault()}
        >
            <img
                {...props}
                alt={alt}
                draggable={false}
                className={`pointer-events-none select-none ${className}`}
            />
            <div
                aria-hidden="true"
                className="absolute inset-0 z-[1] bg-transparent"
            />
        </div>
    );
}
