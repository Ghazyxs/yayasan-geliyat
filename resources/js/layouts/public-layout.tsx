import { ReactNode, useEffect } from 'react';
import PublicNavbar from '@/components/public-navbar';
import PublicFooter from '@/components/public-footer';
import { SeoHead } from '@/components/seo-head';
import { useLanguage } from '@/hooks/use-language';
import WhatsAppFloat from '@/components/whatsapp-float';

interface PublicLayoutProps {
    children: ReactNode;
    overlayHeader?: boolean;
    englishTitle?: string;
}

export default function PublicLayout({
    children,
    overlayHeader = false,
    englishTitle,
}: PublicLayoutProps) {
    const { lang } = useLanguage();

    useEffect(() => {
        const original = document.documentElement.lang;
        document.documentElement.lang = lang;

        return () => {
            document.documentElement.lang = original;
        };
    }, [lang]);

    return (
        <div className="flex min-h-screen flex-col overflow-x-clip bg-[#fbfdfd] font-sans text-[#1d2b2d] antialiased selection:bg-[#14bace]/20 selection:text-[#087f8c] print:min-h-0 print:bg-white">
            <SeoHead title={lang === 'en' ? englishTitle : undefined} />
            {/* Top Navigation */}
            <PublicNavbar />

            {/* Main Content Area */}
            <main
                className={`w-full min-w-0 flex-1 ${overlayHeader ? '' : 'pt-20 sm:pt-24'}`}
            >
                {children}
            </main>

            {/* Footer */}
            <PublicFooter />

            {/* Floating WhatsApp Helpdesk */}
            <WhatsAppFloat />
        </div>
    );
}
