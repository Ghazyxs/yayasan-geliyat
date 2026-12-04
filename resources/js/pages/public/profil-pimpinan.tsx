import { Head } from '@inertiajs/react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useRef, useState } from 'react';
import type { KeyboardEvent, TouchEvent } from 'react';
import { Button } from '@/components/ui/button';
import { HeroWatermark } from '@/components/public/page-decorations';
import PublicLayout from '@/layouts/public-layout';
import { useLanguage } from '@/hooks/use-language';
import {
    humasMultimediaYayasan,
    pembinaYayasan,
    pengawasYayasan,
    pengurusYayasanSections,
    type PimpinanMember,
} from '@/lib/pimpinan-yayasan';

interface SubSection {
    judulId?: string;
    judulEn?: string;
    anggota: PimpinanMember[];
}

const kelompokPimpinan: {
    judulId: string;
    judulEn: string;
    subSections: SubSection[];
}[] = [
    {
        judulId: 'Pembina Yayasan',
        judulEn: 'Foundation Board of Trustees',
        subSections: [
            {
                anggota: [pembinaYayasan.ketua, pembinaYayasan.anggota],
            },
        ],
    },
    {
        judulId: 'Pengawas Yayasan',
        judulEn: 'Foundation Supervisory Board',
        subSections: [
            {
                anggota: [pengawasYayasan.ketua, ...pengawasYayasan.anggota],
            },
        ],
    },
    {
        judulId: 'Pengurus Yayasan',
        judulEn: 'Foundation Executive Board',
        subSections: pengurusYayasanSections,
    },
    {
        judulId: 'Humas & Multimedia',
        judulEn: 'Public Relations & Multimedia',
        subSections: [
            {
                anggota: humasMultimediaYayasan,
            },
        ],
    },
];

const categoryArrowClassName =
    'size-11 rounded-lg border-[#cde3e6] bg-white text-[#186972] shadow-none hover:bg-[#e8f8fa] hover:text-[#15545c] focus-visible:ring-[#087f8c]/40';

export default function ProfilPimpinanPage() {
    const { t } = useLanguage();
    const [{ activeIndex, direction }, setSelection] = useState<{
        activeIndex: number;
        direction?: 'next' | 'previous';
    }>({ activeIndex: 0 });
    const swipeStart = useRef<{ x: number; y: number } | null>(null);
    const groupCount = kelompokPimpinan.length;
    const { judulId, judulEn, subSections } = kelompokPimpinan[activeIndex];

    function selectGroup(index: number) {
        const wrappedIndex = (index + groupCount) % groupCount;

        setSelection((current) =>
            current.activeIndex === wrappedIndex
                ? current
                : {
                      activeIndex: wrappedIndex,
                      direction:
                          index > current.activeIndex ? 'next' : 'previous',
                  },
        );
    }

    function handleCategoryKeyDown(event: KeyboardEvent<HTMLDivElement>) {
        let nextIndex: number;

        switch (event.key) {
            case 'ArrowLeft':
                nextIndex = activeIndex - 1;
                break;
            case 'ArrowRight':
                nextIndex = activeIndex + 1;
                break;
            case 'Home':
                nextIndex = 0;
                break;
            case 'End':
                nextIndex = groupCount - 1;
                break;
            default:
                return;
        }

        event.preventDefault();
        selectGroup(nextIndex);
    }

    function handleTouchStart(event: TouchEvent<HTMLDivElement>) {
        const touch = event.touches[0];
        swipeStart.current =
            event.touches.length === 1 && touch
                ? { x: touch.clientX, y: touch.clientY }
                : null;
    }

    function handleTouchEnd(event: TouchEvent<HTMLDivElement>) {
        const start = swipeStart.current;
        const end = event.changedTouches[0];
        swipeStart.current = null;

        if (!start || !end) {
            return;
        }

        const deltaX = end.clientX - start.x;
        const deltaY = end.clientY - start.y;

        if (Math.abs(deltaX) < 48 || Math.abs(deltaX) <= Math.abs(deltaY)) {
            return;
        }

        selectGroup(activeIndex + (deltaX < 0 ? 1 : -1));
    }

    return (
        <PublicLayout overlayHeader>
            <Head
                title={t(
                    'Profil Pimpinan Yayasan Geliyat - Yayasan Geliyat Mahdiesa Nahate',
                    'Leadership Profile - Yayasan Geliyat Mahdiesa Nahate',
                )}
            />

            {/* Banner Header */}
            <div className="relative overflow-hidden border-b border-[#e4eaec] bg-gradient-to-r from-[#d1f6fa]/60 via-[#e8f8fa] to-[#f7fcfd] pt-24 pb-8 sm:pt-32 sm:pb-12">
                <HeroWatermark text={t('PIMPINAN', 'LEADERSHIP')} />
                <div className="relative z-10 mx-auto max-w-7xl px-4 text-center sm:px-6 lg:px-8">
                    <h1 className="font-poppins text-2xl font-bold text-[#1d2b2d] sm:text-3xl lg:text-4xl">
                        {t(
                            'Profil Pimpinan Yayasan Geliyat',
                            'Leadership Profile of Yayasan Geliyat',
                        )}
                    </h1>
                    <p className="mx-auto mt-2.5 max-w-2xl font-sans text-xs leading-relaxed text-gray-600 sm:mt-3 sm:text-base">
                        {t(
                            'Kenali pembina, pengawas, serta seluruh jajaran pengurus Yayasan Geliyat Mahdiesa Nahate.',
                            'Meet the board of trustees, supervisory board, and executive board of Yayasan Geliyat Mahdiesa Nahate.',
                        )}
                    </p>
                </div>
            </div>

            <div className="bg-white py-8 sm:py-12 lg:py-16">
                <section
                    aria-labelledby="kategori-pimpinan-aktif"
                    className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8"
                >
                    <div
                        role="group"
                        aria-label={t(
                            'Kategori pimpinan',
                            'Leadership categories',
                        )}
                        onKeyDown={handleCategoryKeyDown}
                        className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 rounded-xl border border-[#e4eaec] bg-[#f7fcfd] p-2 sm:gap-4 sm:p-3"
                    >
                        <Button
                            type="button"
                            size="icon"
                            variant="outline"
                            aria-label={t(
                                'Kategori sebelumnya',
                                'Previous category',
                            )}
                            onClick={() => selectGroup(activeIndex - 1)}
                            className={categoryArrowClassName}
                        >
                            <ChevronLeft
                                aria-hidden="true"
                                className="size-5"
                            />
                        </Button>
                        <h2
                            id="kategori-pimpinan-aktif"
                            aria-live="polite"
                            className="text-center font-poppins text-base leading-snug font-bold text-[#1d2b2d] sm:text-xl"
                        >
                            {t(judulId, judulEn)}
                        </h2>
                        <Button
                            type="button"
                            size="icon"
                            variant="outline"
                            aria-label={t(
                                'Kategori berikutnya',
                                'Next category',
                            )}
                            onClick={() => selectGroup(activeIndex + 1)}
                            className={categoryArrowClassName}
                        >
                            <ChevronRight
                                aria-hidden="true"
                                className="size-5"
                            />
                        </Button>
                    </div>

                    {/* Quick Tab Pills */}
                    <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                        {kelompokPimpinan.map((group, idx) => {
                            const isActive = idx === activeIndex;
                            return (
                                <button
                                    key={group.judulId}
                                    type="button"
                                    onClick={() => selectGroup(idx)}
                                    className={`rounded-full px-3.5 py-1.5 font-poppins text-xs font-semibold transition-colors ${
                                        isActive
                                            ? 'bg-[#186972] text-white shadow-xs'
                                            : 'border border-[#e4eaec] bg-white text-gray-600 hover:border-[#14bace] hover:text-[#186972]'
                                    }`}
                                >
                                    {t(group.judulId, group.judulEn)}
                                </button>
                            );
                        })}
                    </div>

                    <div
                        className="mt-6 touch-pan-y touch-pinch-zoom sm:mt-8"
                        onTouchStart={handleTouchStart}
                        onTouchEnd={handleTouchEnd}
                        onTouchCancel={() => {
                            swipeStart.current = null;
                        }}
                    >
                        <div
                            key={judulId}
                            data-direction={direction}
                            className="space-y-8 motion-safe:data-[direction]:animate-in motion-safe:data-[direction]:duration-200 motion-safe:data-[direction]:fade-in motion-safe:data-[direction=next]:slide-in-from-right-3 motion-safe:data-[direction=previous]:slide-in-from-left-3 sm:space-y-10"
                        >
                            {subSections.map((section, sectionIdx) => {
                                const gridColsClass =
                                    section.anggota.length === 1
                                        ? 'sm:grid-cols-1 sm:max-w-xs sm:mx-auto'
                                        : section.anggota.length === 2
                                          ? 'sm:grid-cols-2 sm:max-w-xl sm:mx-auto'
                                          : 'sm:grid-cols-3';

                                return (
                                    <div key={section.judulId ?? sectionIdx}>
                                        {section.judulId && section.judulEn && (
                                            <div className="mb-4 flex items-center gap-3 sm:mb-6">
                                                <h3 className="font-poppins text-sm font-bold tracking-wide text-[#186972] uppercase sm:text-base">
                                                    {t(
                                                        section.judulId,
                                                        section.judulEn,
                                                    )}
                                                </h3>
                                                <div className="h-px flex-1 bg-[#e4eaec]" />
                                            </div>
                                        )}

                                        <ul
                                            className={`grid grid-cols-1 gap-x-8 gap-y-2 sm:gap-y-6 ${gridColsClass}`}
                                        >
                                            {section.anggota.map(
                                                (pimpinan, memberIdx) => {
                                                    const desktopOrderClass =
                                                        section.anggota
                                                            .length === 3
                                                            ? memberIdx === 0
                                                                ? 'sm:order-2'
                                                                : memberIdx ===
                                                                    1
                                                                  ? 'sm:order-1'
                                                                  : 'sm:order-3'
                                                            : '';

                                                    return (
                                                        <li
                                                            key={`${pimpinan.jabatanId}-${pimpinan.nama}`}
                                                            className={`flex min-w-0 items-center gap-4 border-b border-[#e4eaec] py-4 last:border-b-0 sm:flex-col sm:border-b-0 sm:py-2 sm:text-center ${desktopOrderClass}`}
                                                        >
                                                            <img
                                                                src={
                                                                    pimpinan.foto
                                                                }
                                                                alt={
                                                                    pimpinan.nama
                                                                }
                                                                loading="lazy"
                                                                decoding="async"
                                                                className="aspect-[3/4] w-16 shrink-0 rounded-lg border border-[#e4eaec] bg-[#f7fcfd] object-cover object-top sm:w-full sm:max-w-40"
                                                            />
                                                            <div className="min-w-0">
                                                                <h4 className="font-poppins text-base leading-snug font-bold text-[#1d2b2d] sm:text-lg">
                                                                    {
                                                                        pimpinan.nama
                                                                    }
                                                                </h4>
                                                                <p className="mt-1 font-sans text-sm leading-snug text-[#385457]">
                                                                    {t(
                                                                        pimpinan.jabatanId,
                                                                        pimpinan.jabatanEn,
                                                                    )}
                                                                </p>
                                                            </div>
                                                        </li>
                                                    );
                                                },
                                            )}
                                        </ul>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </section>
            </div>
        </PublicLayout>
    );
}
