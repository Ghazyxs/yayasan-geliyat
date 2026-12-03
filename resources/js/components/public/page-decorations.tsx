import { ChevronDown } from 'lucide-react';

interface WatermarkProps {
    text: string;
}

export function HeroWatermark({ text }: WatermarkProps) {
    return (
        <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-hidden select-none"
        >
            <img
                src="/images/logo.png"
                alt=""
                className="absolute top-1/2 -right-12 size-48 -translate-y-1/2 object-contain opacity-[0.05] sm:-right-8 sm:size-64 lg:right-10 lg:size-72"
            />
            <div className="flex h-full items-center justify-center pt-10 sm:pt-12">
                <span className="watermark-stroke font-poppins text-[3.25rem] leading-none font-extrabold tracking-[0.22em] whitespace-nowrap uppercase sm:text-[5.25rem] lg:text-[7rem]">
                    {text}
                </span>
            </div>
        </div>
    );
}

export function SectionWatermark({ text }: WatermarkProps) {
    return (
        <span
            aria-hidden="true"
            className="watermark-stroke-soft pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 font-poppins text-[2.75rem] leading-none font-extrabold tracking-[0.2em] whitespace-nowrap uppercase select-none sm:text-[4.5rem] lg:text-[5.75rem]"
        >
            {text}
        </span>
    );
}

function ChevronStack() {
    return (
        <div className="flex flex-col items-center -space-y-2 text-slate-400/75">
            <ChevronDown className="size-3.5 opacity-45" strokeWidth={1.75} />
            <ChevronDown className="size-3.5 opacity-75" strokeWidth={1.75} />
            <ChevronDown className="size-3.5 opacity-100" strokeWidth={1.75} />
        </div>
    );
}

export function ScrollDownDivider({ href = '#bidang' }: { href?: string }) {
    return (
        <div className="relative overflow-hidden border-b border-[#e4eaec]/70 bg-white py-5 sm:py-6">
            <a
                href={href}
                aria-label="Scroll ke bawah"
                className="mx-auto flex max-w-6xl items-center justify-center gap-8 px-4 transition-opacity hover:opacity-80 sm:gap-16 lg:gap-24"
            >
                <span
                    aria-hidden="true"
                    className="hidden font-poppins text-xs font-semibold tracking-[0.45em] text-slate-400/45 lowercase select-none md:inline"
                >
                    scrolldown
                </span>
                <ChevronStack />
                <span className="font-poppins text-xs font-semibold tracking-[0.45em] text-[#1d2b2d] lowercase sm:text-sm">
                    scrolldown
                </span>
                <ChevronStack />
                <span
                    aria-hidden="true"
                    className="hidden font-poppins text-xs font-semibold tracking-[0.45em] text-slate-400/45 lowercase select-none md:inline"
                >
                    scrolldown
                </span>
            </a>
        </div>
    );
}
