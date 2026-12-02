import { router } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import { useLanguage } from '@/hooks/use-language';

export function PageTransitionLoader() {
    const { t } = useLanguage();
    const [isLoading, setIsLoading] = useState(false);
    const activeVisitsRef = useRef<Set<object>>(new Set());

    useEffect(() => {
        const initialLoader = document.getElementById('initial-page-loader');
        if (initialLoader) {
            initialLoader.style.opacity = '0';
            initialLoader.style.pointerEvents = 'none';
            window.setTimeout(() => {
                initialLoader.remove();
            }, 200);
        }

        const activeVisits = activeVisitsRef.current;

        const removeStartListener = router.on('start', (event) => {
            const visit = event.detail.visit;

            if (
                visit.prefetch ||
                visit.async ||
                visit.method !== 'get' ||
                visit.preserveState
            ) {
                return;
            }

            activeVisits.add(visit);
            setIsLoading(true);
        });

        const removeFinishListener = router.on('finish', (event) => {
            activeVisits.delete(event.detail.visit);
            if (activeVisits.size === 0) {
                setIsLoading(false);
            }
        });

        return () => {
            removeStartListener();
            removeFinishListener();
            activeVisits.clear();
        };
    }, []);

    return (
        <div
            role="status"
            aria-live="polite"
            aria-busy={isLoading}
            className={`fixed inset-0 z-[100] flex items-center justify-center bg-white/80 backdrop-blur-xs transition-opacity duration-150 dark:bg-[#0d1416]/80 ${
                isLoading
                    ? 'pointer-events-auto opacity-100'
                    : 'pointer-events-none opacity-0'
            }`}
        >
            <div className="flex flex-col items-center gap-3.5 rounded-2xl border border-[#e4eaec] bg-white/95 px-7 py-6 shadow-xl ring-1 ring-black/5 dark:border-white/10 dark:bg-[#131d20]/95">
                <div className="relative flex size-16 items-center justify-center">
                    <div className="absolute inset-0 rounded-full border-[3px] border-[#14bace]/20" />
                    <div className="absolute inset-0 animate-spin rounded-full border-[3px] border-transparent border-t-[#14bace] border-r-[#186972]" />
                    <img
                        src="/images/logo.png"
                        alt="Yayasan Geliyat"
                        className="size-10 rounded-full object-contain"
                    />
                </div>
                <p className="font-poppins text-xs font-semibold tracking-wide text-[#186972] dark:text-[#3ce0f0]">
                    {t('Memuat halaman...', 'Loading page...')}
                </p>
            </div>
        </div>
    );
}
