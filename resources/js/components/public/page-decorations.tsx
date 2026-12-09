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
