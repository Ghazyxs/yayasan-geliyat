import { useId, useState } from 'react';

export interface MonthlyTotalPoint {
    bulan: string;
    label: string;
    fullLabel: string;
    total: number;
}

export interface MonthlyFinancePoint {
    bulan: string;
    label: string;
    fullLabel: string;
    pemasukan: number;
    pengeluaran: number;
}

export interface KelurahanStatItem {
    kelurahan: string;
    count: number;
    percent: string;
}

export interface SebaranKelurahanData {
    items: KelurahanStatItem[];
    lainnya: number;
    total: number;
}

interface Point2D {
    x: number;
    y: number;
}

export function formatRupiahCompact(val: number): string {
    const abs = Math.abs(val);
    const sign = val < 0 ? '-' : '';

    if (abs >= 1_000_000_000) {
        const num = (abs / 1_000_000_000).toFixed(1).replace(/\.0$/, '');
        return `${sign}Rp${num.replace('.', ',')}M`;
    }
    if (abs >= 1_000_000) {
        const num = (abs / 1_000_000).toFixed(1).replace(/\.0$/, '');
        return `${sign}Rp${num.replace('.', ',')}jt`;
    }
    if (abs >= 1_000) {
        const num = Math.round(abs / 1_000);
        return `${sign}Rp${num}rb`;
    }
    return `${sign}Rp${abs}`;
}

function buildSmoothLinePath(points: Point2D[]): string {
    if (points.length === 0) {
        return '';
    }
    if (points.length === 1) {
        return `M ${points[0].x} ${points[0].y}`;
    }

    let path = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
    for (let i = 0; i < points.length - 1; i++) {
        const p0 = points[Math.max(i - 1, 0)];
        const p1 = points[i];
        const p2 = points[i + 1];
        const p3 = points[Math.min(i + 2, points.length - 1)];

        const cp1x = p1.x + (p2.x - p0.x) / 6;
        const cp1y = p1.y + (p2.y - p0.y) / 6;
        const cp2x = p2.x - (p3.x - p1.x) / 6;
        const cp2y = p2.y - (p3.y - p1.y) / 6;

        // Clamp control Y inside reasonable bounds to avoid vertical overshoot on flat segments
        const minY = Math.min(p1.y, p2.y);
        const maxY = Math.max(p1.y, p2.y);
        const clampedCp1y = Math.max(minY, Math.min(maxY, cp1y));
        const clampedCp2y = Math.max(minY, Math.min(maxY, cp2y));

        path += ` C ${cp1x.toFixed(2)} ${clampedCp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${clampedCp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
    }

    return path;
}

function buildAreaPath(points: Point2D[], baselineY: number): string {
    if (points.length === 0) {
        return '';
    }
    const line = buildSmoothLinePath(points);
    const last = points[points.length - 1];
    const first = points[0];
    return `${line} L ${last.x.toFixed(2)} ${baselineY.toFixed(2)} L ${first.x.toFixed(2)} ${baselineY.toFixed(2)} Z`;
}

interface SingleAreaChartProps {
    data: MonthlyTotalPoint[];
    accentColor: string;
    formatValue: (val: number) => string;
    valueLabel: string;
    height?: number;
}

export function SingleAreaChart({
    data,
    accentColor,
    formatValue,
    valueLabel,
    height = 132,
}: SingleAreaChartProps) {
    const gradientId = useId();
    const [activeIndex, setActiveIndex] = useState<number | null>(null);

    if (data.length === 0) {
        return (
            <div className="flex h-28 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 text-xs text-slate-400">
                Belum ada data bulanan
            </div>
        );
    }

    const viewWidth = 360;
    const viewHeight = height;
    const padLeft = 10;
    const padRight = 10;
    const padTop = 14;
    const padBottom = 26;
    const plotWidth = viewWidth - padLeft - padRight;
    const plotHeight = viewHeight - padTop - padBottom;
    const baselineY = padTop + plotHeight;

    const maxRaw = Math.max(...data.map((d) => d.total), 0);
    const yMax = maxRaw > 0 ? maxRaw * 1.15 : 1;

    const points: Point2D[] = data.map((item, idx) => {
        const x =
            data.length === 1
                ? padLeft + plotWidth / 2
                : padLeft + (idx / (data.length - 1)) * plotWidth;
        const ratio = item.total / yMax;
        const y = baselineY - ratio * plotHeight;
        return { x, y };
    });

    const linePath = buildSmoothLinePath(points);
    const areaPath = buildAreaPath(points, baselineY);
    const activePoint = activeIndex !== null ? points[activeIndex] : null;
    const activeData = activeIndex !== null ? data[activeIndex] : null;

    const tooltipLeftPct =
        activeIndex !== null && data.length > 1
            ? (activeIndex / (data.length - 1)) * 100
            : 50;

    return (
        <div
            className="relative w-full select-none"
            onMouseLeave={() => setActiveIndex(null)}
        >
            {activeData && activePoint && (
                <div
                    className="pointer-events-none absolute -top-2 z-10 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] shadow-md"
                    style={{
                        left: `${tooltipLeftPct}%`,
                        transform:
                            tooltipLeftPct < 20
                                ? 'translateX(0%)'
                                : tooltipLeftPct > 80
                                  ? 'translateX(-100%)'
                                  : 'translateX(-50%)',
                    }}
                >
                    <div className="font-semibold text-slate-700">
                        {activeData.fullLabel}
                    </div>
                    <div
                        className="font-bold tabular-nums"
                        style={{ color: accentColor }}
                    >
                        {valueLabel}: {formatValue(activeData.total)}
                    </div>
                </div>
            )}

            <svg
                viewBox={`0 0 ${viewWidth} ${viewHeight}`}
                className="h-auto w-full overflow-visible"
                role="img"
                aria-label={`Grafik ${valueLabel} 6 bulan terakhir`}
            >
                <defs>
                    <linearGradient
                        id={gradientId}
                        x1="0%"
                        y1="0%"
                        x2="0%"
                        y2="100%"
                    >
                        <stop
                            offset="0%"
                            stopColor={accentColor}
                            stopOpacity="0.28"
                        />
                        <stop
                            offset="100%"
                            stopColor={accentColor}
                            stopOpacity="0.02"
                        />
                    </linearGradient>
                </defs>

                {[0, 0.5, 1].map((step) => {
                    const y = baselineY - step * plotHeight;
                    return (
                        <line
                            key={step}
                            x1={padLeft}
                            y1={y}
                            x2={viewWidth - padRight}
                            y2={y}
                            stroke="#e4eaec"
                            strokeWidth="1"
                            strokeDasharray={step === 0 ? undefined : '3 3'}
                        />
                    );
                })}

                <path d={areaPath} fill={`url(#${gradientId})`} />
                <path
                    d={linePath}
                    fill="none"
                    stroke={accentColor}
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                />

                {activePoint && (
                    <line
                        x1={activePoint.x}
                        y1={padTop}
                        x2={activePoint.x}
                        y2={baselineY}
                        stroke={accentColor}
                        strokeWidth="1"
                        strokeDasharray="3 3"
                        strokeOpacity="0.55"
                    />
                )}

                {points.map((pt, idx) => {
                    const isActive = activeIndex === idx;
                    const hitWidth = plotWidth / Math.max(data.length - 1, 1);

                    return (
                        <g key={data[idx].bulan}>
                            <circle
                                cx={pt.x}
                                cy={pt.y}
                                r={isActive ? 4.8 : 3}
                                fill={isActive ? accentColor : '#ffffff'}
                                stroke={accentColor}
                                strokeWidth={isActive ? 2 : 2}
                                className="transition-all duration-150"
                            />
                            <text
                                x={pt.x}
                                y={viewHeight - 6}
                                textAnchor="middle"
                                className="fill-slate-400 text-[10px] font-medium"
                                style={{
                                    fill: isActive ? '#087f8c' : undefined,
                                    fontWeight: isActive ? 700 : 500,
                                }}
                            >
                                {data[idx].label}
                            </text>
                            <rect
                                x={pt.x - hitWidth / 2}
                                y={0}
                                width={hitWidth}
                                height={viewHeight}
                                fill="transparent"
                                className="cursor-pointer"
                                onMouseEnter={() => setActiveIndex(idx)}
                            />
                        </g>
                    );
                })}
            </svg>
        </div>
    );
}

interface DualAreaChartProps {
    data: MonthlyFinancePoint[];
    formatCurrency: (val: number) => string;
}

export function DualAreaChart({ data, formatCurrency }: DualAreaChartProps) {
    const incomeGradId = useId();
    const expenseGradId = useId();
    const [activeIndex, setActiveIndex] = useState<number | null>(null);

    if (data.length === 0) {
        return (
            <div className="flex h-52 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50 text-xs text-slate-400">
                Belum ada data transaksi operasional 6 bulan terakhir
            </div>
        );
    }

    const viewWidth = 680;
    const viewHeight = 220;
    const padLeft = 58;
    const padRight = 18;
    const padTop = 18;
    const padBottom = 30;
    const plotWidth = viewWidth - padLeft - padRight;
    const plotHeight = viewHeight - padTop - padBottom;
    const baselineY = padTop + plotHeight;

    const maxRaw = Math.max(
        ...data.flatMap((d) => [d.pemasukan, d.pengeluaran]),
        0,
    );
    const yMax = maxRaw > 0 ? maxRaw * 1.15 : 100_000;

    const incomePoints: Point2D[] = data.map((item, idx) => {
        const x =
            data.length === 1
                ? padLeft + plotWidth / 2
                : padLeft + (idx / (data.length - 1)) * plotWidth;
        const y = baselineY - (item.pemasukan / yMax) * plotHeight;
        return { x, y };
    });

    const expensePoints: Point2D[] = data.map((item, idx) => {
        const x =
            data.length === 1
                ? padLeft + plotWidth / 2
                : padLeft + (idx / (data.length - 1)) * plotWidth;
        const y = baselineY - (item.pengeluaran / yMax) * plotHeight;
        return { x, y };
    });

    const incomeLine = buildSmoothLinePath(incomePoints);
    const incomeArea = buildAreaPath(incomePoints, baselineY);
    const expenseLine = buildSmoothLinePath(expensePoints);
    const expenseArea = buildAreaPath(expensePoints, baselineY);

    const activeData = activeIndex !== null ? data[activeIndex] : null;
    const activeX = activeIndex !== null ? incomePoints[activeIndex].x : null;

    const tooltipLeftPct = activeX !== null ? (activeX / viewWidth) * 100 : 50;

    return (
        <div
            className="relative w-full select-none"
            onMouseLeave={() => setActiveIndex(null)}
        >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-500">
                    Tren Pemasukan vs Pengeluaran (6 Bulan Terakhir)
                </span>
                <div className="flex items-center gap-4 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                        <span className="size-2.5 rounded-full bg-emerald-500" />
                        Pemasukan
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                        <span className="size-2.5 rounded-full bg-rose-500" />
                        Pengeluaran
                    </span>
                </div>
            </div>

            <div className="overflow-x-auto pb-1">
                <div className="relative min-w-[460px]">
                    {activeData && activeX !== null && (
                        <div
                            className="pointer-events-none absolute top-0 z-10 min-w-44 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg"
                            style={{
                                left: `${tooltipLeftPct}%`,
                                transform:
                                    tooltipLeftPct > 72
                                        ? 'translateX(-100%)'
                                        : tooltipLeftPct < 22
                                          ? 'translateX(0%)'
                                          : 'translateX(-50%)',
                            }}
                        >
                            <div className="mb-1 font-semibold text-slate-800">
                                {activeData.fullLabel}
                            </div>
                            <div className="flex items-center justify-between gap-3 text-[11px]">
                                <span className="inline-flex items-center gap-1.5 text-slate-600">
                                    <span className="size-2 rounded-full bg-emerald-500" />
                                    Pemasukan
                                </span>
                                <span className="font-bold text-emerald-600 tabular-nums">
                                    {formatCurrency(activeData.pemasukan)}
                                </span>
                            </div>
                            <div className="mt-0.5 flex items-center justify-between gap-3 text-[11px]">
                                <span className="inline-flex items-center gap-1.5 text-slate-600">
                                    <span className="size-2 rounded-full bg-rose-500" />
                                    Pengeluaran
                                </span>
                                <span className="font-bold text-rose-600 tabular-nums">
                                    {formatCurrency(activeData.pengeluaran)}
                                </span>
                            </div>
                        </div>
                    )}

                    <svg
                        viewBox={`0 0 ${viewWidth} ${viewHeight}`}
                        className="h-auto w-full overflow-visible"
                        role="img"
                        aria-label="Grafik pemasukan dan pengeluaran operasional yayasan"
                    >
                        <defs>
                            <linearGradient
                                id={incomeGradId}
                                x1="0%"
                                y1="0%"
                                x2="0%"
                                y2="100%"
                            >
                                <stop
                                    offset="0%"
                                    stopColor="#10b981"
                                    stopOpacity="0.22"
                                />
                                <stop
                                    offset="100%"
                                    stopColor="#10b981"
                                    stopOpacity="0.01"
                                />
                            </linearGradient>
                            <linearGradient
                                id={expenseGradId}
                                x1="0%"
                                y1="0%"
                                x2="0%"
                                y2="100%"
                            >
                                <stop
                                    offset="0%"
                                    stopColor="#f43f5e"
                                    stopOpacity="0.18"
                                />
                                <stop
                                    offset="100%"
                                    stopColor="#f43f5e"
                                    stopOpacity="0.01"
                                />
                            </linearGradient>
                        </defs>

                        {[0, 0.33, 0.66, 1].map((step) => {
                            const y = baselineY - step * plotHeight;
                            const tickVal = Math.round(step * yMax);
                            return (
                                <g key={step}>
                                    <line
                                        x1={padLeft}
                                        y1={y}
                                        x2={viewWidth - padRight}
                                        y2={y}
                                        stroke="#e4eaec"
                                        strokeWidth="1"
                                        strokeDasharray={
                                            step === 0 ? undefined : '4 4'
                                        }
                                    />
                                    <text
                                        x={padLeft - 8}
                                        y={y + 3.5}
                                        textAnchor="end"
                                        className="fill-slate-400 text-[10px]"
                                    >
                                        {formatRupiahCompact(tickVal)}
                                    </text>
                                </g>
                            );
                        })}

                        <path d={incomeArea} fill={`url(#${incomeGradId})`} />
                        <path d={expenseArea} fill={`url(#${expenseGradId})`} />

                        <path
                            d={incomeLine}
                            fill="none"
                            stroke="#10b981"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        />
                        <path
                            d={expenseLine}
                            fill="none"
                            stroke="#f43f5e"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        />

                        {activeX !== null && (
                            <line
                                x1={activeX}
                                y1={padTop}
                                x2={activeX}
                                y2={baselineY}
                                stroke="#94a3b8"
                                strokeWidth="1"
                                strokeDasharray="3 3"
                            />
                        )}

                        {data.map((item, idx) => {
                            const incPt = incomePoints[idx];
                            const expPt = expensePoints[idx];
                            const isActive = activeIndex === idx;
                            const hitWidth =
                                plotWidth / Math.max(data.length - 1, 1);

                            return (
                                <g key={item.bulan}>
                                    <circle
                                        cx={incPt.x}
                                        cy={incPt.y}
                                        r={isActive ? 5 : 3.2}
                                        fill={isActive ? '#10b981' : '#ffffff'}
                                        stroke="#10b981"
                                        strokeWidth="2"
                                    />
                                    <circle
                                        cx={expPt.x}
                                        cy={expPt.y}
                                        r={isActive ? 5 : 3.2}
                                        fill={isActive ? '#f43f5e' : '#ffffff'}
                                        stroke="#f43f5e"
                                        strokeWidth="2"
                                    />
                                    <text
                                        x={incPt.x}
                                        y={viewHeight - 8}
                                        textAnchor="middle"
                                        className="fill-slate-500 text-[11px]"
                                        style={{
                                            fill: isActive
                                                ? '#087f8c'
                                                : undefined,
                                            fontWeight: isActive ? 700 : 500,
                                        }}
                                    >
                                        {item.label}
                                    </text>
                                    <rect
                                        x={incPt.x - hitWidth / 2}
                                        y={0}
                                        width={hitWidth}
                                        height={viewHeight}
                                        fill="transparent"
                                        className="cursor-pointer"
                                        onMouseEnter={() => setActiveIndex(idx)}
                                    />
                                </g>
                            );
                        })}
                    </svg>
                </div>
            </div>
        </div>
    );
}

interface KelurahanSpiderChartProps {
    data: SebaranKelurahanData;
}

export function KelurahanSpiderChart({ data }: KelurahanSpiderChartProps) {
    const [activeIdx, setActiveIdx] = useState<number | null>(null);
    const items = data.items;

    const cx = 190;
    const cy = 168;
    const maxRadius = 100;
    const axisCount = items.length || 5;
    const maxCount = Math.max(...items.map((item) => item.count), 1);

    const getAngle = (index: number): number =>
        -Math.PI / 2 + (index * 2 * Math.PI) / axisCount;

    const getPoint = (index: number, radius: number): Point2D => {
        const angle = getAngle(index);
        return {
            x: cx + radius * Math.cos(angle),
            y: cy + radius * Math.sin(angle),
        };
    };

    const ringLevels = [0.25, 0.5, 0.75, 1];
    const dataPoints = items.map((item, idx) =>
        getPoint(idx, (item.count / maxCount) * maxRadius),
    );
    const dataPolygon = dataPoints
        .map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`)
        .join(' ');

    const labelOffsets = items.map((_, idx) => {
        const angle = getAngle(idx);
        const pt = getPoint(idx, maxRadius + 24);
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);

        let textAnchor: 'start' | 'middle' | 'end' = 'middle';
        if (cos > 0.25) {
            textAnchor = 'start';
        } else if (cos < -0.25) {
            textAnchor = 'end';
        }

        const dy = sin < -0.5 ? -4 : sin > 0.5 ? 10 : 3;

        return { x: pt.x, y: pt.y + dy, textAnchor };
    });

    const activeItem = activeIdx !== null ? items[activeIdx] : null;
    const activePoint = activeIdx !== null ? dataPoints[activeIdx] : null;

    return (
        <div
            className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12"
            onMouseLeave={() => setActiveIdx(null)}
        >
            {/* Spider / Radar SVG */}
            <div className="relative flex justify-center lg:col-span-7">
                <svg
                    viewBox="-45 0 470 326"
                    className="w-full max-w-[440px] select-none"
                    role="img"
                    aria-label="Spider chart sebaran anak binaan aktif di 5 kelurahan"
                >
                    {/* Concentric pentagon web rings */}
                    {ringLevels.map((level) => {
                        const ringPoints = items
                            .map((_, idx) => {
                                const pt = getPoint(idx, maxRadius * level);
                                return `${pt.x.toFixed(2)},${pt.y.toFixed(2)}`;
                            })
                            .join(' ');
                        const scaleLabel = Math.round(maxCount * level);

                        return (
                            <g key={level}>
                                <polygon
                                    points={ringPoints}
                                    fill={
                                        level === 1 ? '#f8fcfd' : 'transparent'
                                    }
                                    stroke="#dce7e9"
                                    strokeWidth="1"
                                />
                                {data.total > 0 && scaleLabel > 0 && (
                                    <text
                                        x={cx + 4}
                                        y={cy - maxRadius * level + 3}
                                        className="fill-slate-400 text-[9px]"
                                    >
                                        {scaleLabel}
                                    </text>
                                )}
                            </g>
                        );
                    })}

                    {/* Radial spokes */}
                    {items.map((item, idx) => {
                        const outer = getPoint(idx, maxRadius);
                        return (
                            <line
                                key={item.kelurahan}
                                x1={cx}
                                y1={cy}
                                x2={outer.x}
                                y2={outer.y}
                                stroke="#dce7e9"
                                strokeWidth="1"
                            />
                        );
                    })}

                    {/* Data polygon */}
                    {data.total > 0 && (
                        <polygon
                            points={dataPolygon}
                            fill="#14bace"
                            fillOpacity="0.22"
                            stroke="#087f8c"
                            strokeWidth="2.2"
                            strokeLinejoin="round"
                        />
                    )}

                    {/* Interactive vertices & axis labels */}
                    {items.map((item, idx) => {
                        const pt = dataPoints[idx];
                        const labelPos = labelOffsets[idx];
                        const isActive = activeIdx === idx;

                        return (
                            <g
                                key={item.kelurahan}
                                className="cursor-pointer"
                                onMouseEnter={() => setActiveIdx(idx)}
                            >
                                <circle
                                    cx={pt.x}
                                    cy={pt.y}
                                    r={isActive ? 6 : 4}
                                    fill={isActive ? '#087f8c' : '#14bace'}
                                    stroke="#ffffff"
                                    strokeWidth="2"
                                />
                                <text
                                    x={labelPos.x}
                                    y={labelPos.y}
                                    textAnchor={labelPos.textAnchor}
                                    className="text-[11px] font-semibold transition-colors"
                                    style={{
                                        fill: isActive ? '#087f8c' : '#334155',
                                    }}
                                >
                                    {item.kelurahan}
                                </text>
                                <text
                                    x={labelPos.x}
                                    y={labelPos.y + 13}
                                    textAnchor={labelPos.textAnchor}
                                    className="fill-slate-400 text-[10px]"
                                >
                                    {item.count} anak
                                </text>
                            </g>
                        );
                    })}
                </svg>

                {activeItem && activePoint && (
                    <div className="pointer-events-none absolute top-2 right-2 rounded-lg border border-[#cbebf0] bg-white px-3 py-1.5 text-xs shadow-sm">
                        <span className="font-semibold text-[#1b2929]">
                            {activeItem.kelurahan}:
                        </span>{' '}
                        <span className="font-bold text-[#087f8c]">
                            {activeItem.count} anak ({activeItem.percent})
                        </span>
                    </div>
                )}
            </div>

            {/* Detail Breakdown List */}
            <div className="space-y-3 lg:col-span-5">
                {items.map((item, idx) => {
                    const isActive = activeIdx === idx;
                    const barWidth =
                        maxCount > 0
                            ? `${Math.round((item.count / maxCount) * 100)}%`
                            : '0%';

                    return (
                        <div
                            key={item.kelurahan}
                            onMouseEnter={() => setActiveIdx(idx)}
                            className={`cursor-pointer rounded-xl border p-3.5 transition-colors ${
                                isActive
                                    ? 'border-[#14bace] bg-[#e8f8fa]/50'
                                    : 'border-slate-100 bg-slate-50/60 hover:border-[#cbebf0]'
                            }`}
                        >
                            <div className="flex items-center justify-between text-xs">
                                <span className="font-semibold text-[#1b2929]">
                                    {item.kelurahan}
                                </span>
                                <span className="font-bold text-[#087f8c] tabular-nums">
                                    {item.count} anak ({item.percent})
                                </span>
                            </div>
                            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                                <div
                                    className="h-full rounded-full bg-gradient-to-r from-[#14bace] to-[#087f8c] transition-all duration-300"
                                    style={{ width: barWidth }}
                                />
                            </div>
                        </div>
                    );
                })}

                {data.lainnya > 0 && (
                    <p className="pt-1 text-[11px] text-slate-500">
                        Di luar 5 kelurahan utama:{' '}
                        <strong>{data.lainnya}</strong> anak binaan aktif.
                    </p>
                )}
            </div>
        </div>
    );
}
