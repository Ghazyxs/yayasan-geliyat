import type { SVGProps } from 'react';
import { cn } from '@/lib/utils';

type NavSvgProps = SVGProps<SVGSVGElement>;

const DUOTONE_FILL =
    'opacity-15 transition-opacity duration-200 group-hover/nav:opacity-30 group-data-[active=true]/nav:opacity-30';

export function DashboardNavIcon({ className, ...props }: NavSvgProps) {
    return (
        <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className={cn('shrink-0 overflow-visible', className)}
            {...props}
        >
            <rect
                x="3"
                y="3"
                width="7.5"
                height="8.5"
                rx="2"
                fill="currentColor"
                fillOpacity="0.16"
                className={DUOTONE_FILL}
                stroke="none"
            />
            <rect x="3" y="3" width="7.5" height="8.5" rx="2" />
            <rect
                x="3"
                y="14.5"
                width="7.5"
                height="6.5"
                rx="2"
                fill="currentColor"
                fillOpacity="0.12"
                className={DUOTONE_FILL}
                stroke="none"
            />
            <rect x="3" y="14.5" width="7.5" height="6.5" rx="2" />
            <rect
                x="13.5"
                y="12.5"
                width="7.5"
                height="8.5"
                rx="2"
                fill="currentColor"
                fillOpacity="0.16"
                className={DUOTONE_FILL}
                stroke="none"
            />
            <rect x="13.5" y="12.5" width="7.5" height="8.5" rx="2" />
            <g className="origin-[17.25px_6.25px] transition-transform duration-200 group-hover/nav:translate-x-0.5 group-hover/nav:-translate-y-0.5 group-hover/nav:scale-105">
                <rect
                    x="13.5"
                    y="3"
                    width="7.5"
                    height="6.5"
                    rx="2"
                    fill="#14bace"
                    fillOpacity="0.28"
                    stroke="#14bace"
                />
            </g>
        </svg>
    );
}

export function AnakYatimNavIcon({ className, ...props }: NavSvgProps) {
    return (
        <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className={cn('shrink-0 overflow-visible', className)}
            {...props}
        >
            {/* Guardian */}
            <circle
                cx="9"
                cy="7.5"
                r="3.2"
                fill="currentColor"
                className={DUOTONE_FILL}
                stroke="none"
            />
            <circle cx="9" cy="7.5" r="3.2" />
            <path
                d="M3.2 19.8C3.2 16.4 5.8 14.2 9 14.2C11.4 14.2 13.5 15.5 14.3 17.5"
                fill="currentColor"
                className={DUOTONE_FILL}
            />
            <path d="M3.2 19.8C3.2 16.4 5.8 14.2 9 14.2C11.4 14.2 13.5 15.5 14.3 17.5" />

            {/* Child silhouette with gentle lift */}
            <g className="transition-transform duration-200 group-hover/nav:-translate-y-0.5">
                <circle
                    cx="16.8"
                    cy="10.2"
                    r="2.4"
                    fill="#14bace"
                    fillOpacity="0.25"
                    stroke="#14bace"
                />
                <path
                    d="M13 19.8C13 17.3 14.7 15.7 16.8 15.7C18.9 15.7 20.6 17.3 20.6 19.8"
                    stroke="#14bace"
                />
            </g>
        </svg>
    );
}

export function DonasiNavIcon({ className, ...props }: NavSvgProps) {
    return (
        <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className={cn('shrink-0 overflow-visible', className)}
            {...props}
        >
            {/* Floating heart */}
            <g className="origin-[13.5px_8.5px] transition-transform duration-200 group-hover/nav:-translate-y-0.5 group-hover/nav:scale-110">
                <path
                    d="M13.5 12.2C13.5 12.2 8.8 9.4 8.8 6.5C8.8 5 10 3.8 11.4 3.8C12.3 3.8 13.1 4.3 13.5 5C13.9 4.3 14.7 3.8 15.6 3.8C17 3.8 18.2 5 18.2 6.5C18.2 9.4 13.5 12.2 13.5 12.2Z"
                    fill="#14bace"
                    fillOpacity="0.28"
                    stroke="#14bace"
                />
            </g>

            {/* Cupped caring hand */}
            <rect
                x="3.2"
                y="15.2"
                width="2.8"
                height="4.8"
                rx="0.8"
                fill="currentColor"
                className={DUOTONE_FILL}
                stroke="none"
            />
            <path d="M3.2 15.2H6V20H3.2V15.2Z" />
            <path d="M6 19.2H14.5C15.5 19.2 16.5 18.8 17.2 18.1L20.4 15.1C21 14.5 21 13.6 20.4 13C19.9 12.5 19 12.5 18.4 13L15.6 15.5H11.5" />
            <path d="M6 15.8H9.8C10.8 15.8 11.6 16.2 12.2 16.9" />
        </svg>
    );
}

export function KegiatanNavIcon({ className, ...props }: NavSvgProps) {
    return (
        <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className={cn(
                'shrink-0 origin-center overflow-visible transition-transform duration-200 group-hover/nav:-rotate-3',
                className,
            )}
            {...props}
        >
            {/* Header tint */}
            <path
                d="M3.5 8.8C3.5 6.9 4.8 5.5 6.5 5.5H17.5C19.2 5.5 20.5 6.9 20.5 8.8V10H3.5V8.8Z"
                fill="currentColor"
                className={DUOTONE_FILL}
                stroke="none"
            />
            <rect x="3.5" y="5.5" width="17" height="15" rx="2.8" />
            <path d="M8 3.2V6.5" />
            <path d="M16 3.2V6.5" />
            <path d="M3.5 10H20.5" />

            {/* Highlighted event dot */}
            <rect
                x="12.5"
                y="13"
                width="4.5"
                height="4.2"
                rx="1.1"
                fill="#14bace"
                fillOpacity="0.3"
                stroke="#14bace"
                className="transition-transform duration-200 group-hover/nav:scale-105"
            />
            <path d="M7.5 14.5H9.5" />
        </svg>
    );
}

export function KeuanganNavIcon({ className, ...props }: NavSvgProps) {
    return (
        <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className={cn('shrink-0 overflow-visible', className)}
            {...props}
        >
            {/* Peeking coin */}
            <g className="transition-transform duration-200 group-hover/nav:-translate-y-0.5">
                <path
                    d="M7.5 7.5C8.5 5 11.4 3.8 14 4.7C15.4 5.2 16.5 6.2 17 7.5"
                    fill="#14bace"
                    fillOpacity="0.24"
                    stroke="#14bace"
                />
            </g>

            {/* Wallet body */}
            <rect
                x="3.2"
                y="7.5"
                width="17.6"
                height="12.5"
                rx="2.6"
                fill="currentColor"
                className={DUOTONE_FILL}
                stroke="none"
            />
            <rect x="3.2" y="7.5" width="17.6" height="12.5" rx="2.6" />
            <path d="M15 11.8H20.8V15.8H15C13.9 15.8 13 14.9 13 13.8C13 12.7 13.9 11.8 15 11.8Z" />
            <circle cx="15.4" cy="13.8" r="0.8" fill="#14bace" stroke="none" />
        </svg>
    );
}

export function LaporanNavIcon({ className, ...props }: NavSvgProps) {
    return (
        <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className={cn('shrink-0 overflow-visible', className)}
            {...props}
        >
            <rect
                x="3.5"
                y="3.5"
                width="17"
                height="17"
                rx="2.6"
                fill="currentColor"
                className={DUOTONE_FILL}
                stroke="none"
            />
            <rect x="3.5" y="3.5" width="17" height="17" rx="2.6" />
            <path d="M8.2 16.5V12.5" />
            <path
                d="M12 16.5V8.5"
                stroke="#14bace"
                className="origin-[12px_16.5px] transition-transform duration-200 group-hover/nav:scale-y-115"
            />
            <path
                d="M15.8 16.5V10.8"
                className="origin-[15.8px_16.5px] transition-transform duration-200 group-hover/nav:scale-y-110"
            />
        </svg>
    );
}

export function PenggunaNavIcon({ className, ...props }: NavSvgProps) {
    return (
        <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className={cn('shrink-0 overflow-visible', className)}
            {...props}
        >
            <path
                d="M12 3.2L19 6.2V11.5C19 16 15.9 19.6 12 20.8C8.1 19.6 5 16 5 11.5V6.2L12 3.2Z"
                fill="currentColor"
                className={DUOTONE_FILL}
                stroke="none"
            />
            <path d="M12 3.2L19 6.2V11.5C19 16 15.9 19.6 12 20.8C8.1 19.6 5 16 5 11.5V6.2L12 3.2Z" />
            <path
                d="M9.2 12.1L11.2 14.1L15.1 10"
                stroke="#14bace"
                className="origin-center transition-transform duration-200 group-hover/nav:scale-110"
            />
        </svg>
    );
}

export function WebsiteNavIcon({ className, ...props }: NavSvgProps) {
    return (
        <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className={cn(
                'shrink-0 origin-center overflow-visible transition-transform duration-300 group-hover/nav:rotate-12',
                className,
            )}
            {...props}
        >
            <circle
                cx="12"
                cy="12"
                r="8.8"
                fill="currentColor"
                className={DUOTONE_FILL}
                stroke="none"
            />
            <circle cx="12" cy="12" r="8.8" />
            <ellipse cx="12" cy="12" rx="3.8" ry="8.8" stroke="#14bace" />
            <path d="M3.6 9.5H20.4" />
            <path d="M3.6 14.5H20.4" />
        </svg>
    );
}
