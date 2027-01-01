import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, m } from 'motion/react';
import {
  BarChart3,
  Calendar,
  Flame,
  Grid3X3,
  TrendingUp,
  Zap,
} from 'lucide-react';
import type { ActivityDay } from '../types';
import {
  AnimatedBar,
  AnimatedNumber,
  NAV_SPRING,
  SMOOTH_EASE,
  TACTILE_SPRING,
} from './MotionPrimitives';

type RampKey = 'emerald' | 'indigo' | 'cyan' | 'amber';

const HEAT_RAMPS: Record<
  RampKey,
  {
    label: string;
    swatch: string;
    text: string;
    glow: string;
    levels: [string, string, string, string, string];
  }
> = {
  emerald: {
    label: 'Emerald',
    swatch: '#34D399',
    text: 'text-mint',
    glow: '0 0 10px -1px rgba(74, 222, 128, 0.55)',
    levels: [
      'var(--xyero-bg-surface-2)',
      'rgba(52, 211, 153, 0.24)',
      'rgba(52, 211, 153, 0.48)',
      'rgba(52, 211, 153, 0.76)',
      'rgba(74, 222, 128, 0.98)',
    ],
  },
  indigo: {
    label: 'Indigo',
    swatch: '#818CF8',
    text: 'text-brand',
    glow: '0 0 10px -1px rgba(129, 140, 248, 0.58)',
    levels: [
      'var(--xyero-bg-surface-2)',
      'rgba(99, 102, 241, 0.24)',
      'rgba(99, 102, 241, 0.48)',
      'rgba(129, 140, 248, 0.76)',
      'rgba(165, 180, 252, 0.98)',
    ],
  },
  cyan: {
    label: 'Cyan',
    swatch: '#22D3EE',
    text: 'text-accent-cyan',
    glow: '0 0 10px -1px rgba(34, 211, 238, 0.56)',
    levels: [
      'var(--xyero-bg-surface-2)',
      'rgba(14, 165, 233, 0.24)',
      'rgba(14, 165, 233, 0.48)',
      'rgba(34, 211, 238, 0.76)',
      'rgba(103, 232, 249, 0.98)',
    ],
  },
  amber: {
    label: 'Amber',
    swatch: '#FBBF24',
    text: 'text-warning',
    glow: '0 0 10px -1px rgba(251, 191, 36, 0.55)',
    levels: [
      'var(--xyero-bg-surface-2)',
      'rgba(245, 158, 11, 0.24)',
      'rgba(245, 158, 11, 0.48)',
      'rgba(251, 191, 36, 0.76)',
      'rgba(253, 224, 71, 0.98)',
    ],
  },
};

const ACTIVITY_LABELS = [
  'Rest day — recovery counts',
  'Light touch · feedback & reviews',
  'Steady session · commits & notes',
  'Deep build · PRs & pairing',
  'Peak ship day · milestone shipped',
];

const WEEKDAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const WEEKDAY_MINI = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

function getMondayIndex(isoDate: string): number {
  const dow = new Date(`${isoDate}T00:00:00Z`).getUTCDay();
  return (dow + 6) % 7; // Mon=0 .. Sun=6
}

function fmtShortDate(isoDate: string): string {
  return new Date(`${isoDate}T00:00:00Z`).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  });
}

function computeStreaks(days: ActivityDay[]): { current: number; longest: number } {
  let longest = 0;
  let run = 0;
  for (const d of days) {
    if (d.count > 0) {
      run += 1;
      if (run > longest) longest = run;
    } else {
      run = 0;
    }
  }
  let current = 0;
  for (let i = days.length - 1; i >= 0; i--) {
    if (days[i].count > 0) current += 1;
    else break;
  }
  return { current, longest };
}

interface WeekColumn {
  index: number;
  cells: Array<ActivityDay | null>;
  validDays: ActivityDay[];
  total: number;
  activeCount: number;
  rangeLabel: string;
  peak: ActivityDay | null;
}

/**
 * Flagship Activity Streak & Momentum Visualization.
 * - True ISO Monday-first calendar columns (accurate weekday rows & pattern bars)
 * - Pinned weekday gutter + mobile auto-scroll to latest week
 * - Switchable Grid ↔ Weekly Momentum Bars modes
 * - 4 live color ramps (Emerald / Indigo / Cyan / Amber)
 * - Live Day / Week Inspector + Day-of-Week shipping rhythm mini-bars
 */
export function InteractiveActivityHeatmap({
  heatmap,
  rangeWeeks = 26,
  onRangeChange,
}: {
  heatmap: ActivityDay[];
  heatColor?: (count: number) => string;
  rangeWeeks?: 14 | 26;
  onRangeChange?: (weeks: 14 | 26) => void;
}) {
  const [mode, setMode] = useState<'grid' | 'bars'>('grid');
  const [rampKey, setRampKey] = useState<RampKey>('emerald');
  const [hoveredDay, setHoveredDay] = useState<ActivityDay | null>(null);
  const [selectedDay, setSelectedDay] = useState<ActivityDay | null>(null);
  const [hoveredWeekIdx, setHoveredWeekIdx] = useState<number | null>(null);
  const [selectedWeekIdx, setSelectedWeekIdx] = useState<number | null>(null);
  const scrollWrapRef = useRef<HTMLDivElement>(null);

  const ramp = HEAT_RAMPS[rampKey];
  const colorFor = (count: number) => ramp.levels[Math.min(4, Math.max(0, Math.round(count)))];

  const visibleDays = useMemo(() => {
    const sliceLen = rangeWeeks * 7;
    return heatmap.length > sliceLen ? heatmap.slice(heatmap.length - sliceLen) : heatmap;
  }, [heatmap, rangeWeeks]);

  const latestDate = visibleDays[visibleDays.length - 1]?.date ?? '';

  // Build true Monday-aligned columns so Mon=row0 .. Sun=row6 accurately
  const columns: WeekColumn[] = useMemo(() => {
    if (visibleDays.length === 0) return [];
    const leadPad = getMondayIndex(visibleDays[0].date);
    const padded: Array<ActivityDay | null> = [
      ...new Array<null>(leadPad).fill(null),
      ...visibleDays,
    ];
    while (padded.length % 7 !== 0) padded.push(null);

    const cols: WeekColumn[] = [];
    for (let i = 0; i < padded.length; i += 7) {
      const cells = padded.slice(i, i + 7);
      const validDays = cells.filter((c): c is ActivityDay => c !== null);
      const total = validDays.reduce((acc, d) => acc + d.count, 0);
      const activeCount = validDays.filter((d) => d.count > 0).length;
      const peak = validDays.reduce<ActivityDay | null>(
        (best, cur) => (!best || cur.count > best.count ? cur : best),
        null
      );
      const rangeLabel =
        validDays.length > 0
          ? validDays.length === 1
            ? fmtShortDate(validDays[0].date)
            : `${fmtShortDate(validDays[0].date)} – ${fmtShortDate(validDays[validDays.length - 1].date)}`
          : '—';
      cols.push({
        index: cols.length,
        cells,
        validDays,
        total,
        activeCount,
        rangeLabel,
        peak,
      });
    }
    return cols;
  }, [visibleDays]);

  const monthMarkers = useMemo(() => {
    const labels: Array<{ idx: number; label: string }> = [];
    let lastMonth = '';
    columns.forEach((col, idx) => {
      const anchor = col.validDays[0];
      if (!anchor) return;
      const dt = new Date(`${anchor.date}T00:00:00Z`);
      const mLabel = dt.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' });
      if (mLabel !== lastMonth) {
        if (labels.length === 0 || idx - labels[labels.length - 1].idx >= 2) {
          labels.push({ idx, label: mLabel });
        }
        lastMonth = mLabel;
      }
    });
    return labels;
  }, [columns]);

  const stats = useMemo(() => {
    const totalActive = visibleDays.filter((d) => d.count > 0).length;
    const totalActions = visibleDays.reduce((acc, d) => acc + d.count, 0);
    const consistency = Math.round((totalActive / Math.max(1, visibleDays.length)) * 100);
    const streaks = computeStreaks(visibleDays);
    const bestDay = visibleDays.reduce(
      (best, cur) => (cur.count >= best.count ? cur : best),
      visibleDays[0] ?? { date: '', count: 0, label: '—' }
    );
    const dailyAvg = totalActions / Math.max(1, visibleDays.length);
    const weeklyAvg = totalActions / Math.max(1, columns.length);
    const maxWeekTotal = Math.max(1, ...columns.map((c) => c.total));

    // Day-of-week totals (Mon=0..Sun=6)
    const dowTotals = new Array<number>(7).fill(0);
    const dowCounts = new Array<number>(7).fill(0);
    for (const d of visibleDays) {
      const idx = getMondayIndex(d.date);
      dowTotals[idx] += d.count;
      dowCounts[idx] += 1;
    }
    const dowAvgs = dowTotals.map((sum, i) => (dowCounts[i] > 0 ? sum / dowCounts[i] : 0));
    const maxDowAvg = Math.max(0.01, ...dowAvgs);
    const minDowAvg = Math.min(...dowAvgs);
    const peakDowIdx = dowAvgs.reduce(
      (bestIdx, val, idx) => (val > dowAvgs[bestIdx] ? idx : bestIdx),
      0
    );

    return {
      totalActive,
      totalActions,
      consistency,
      streaks,
      bestDay,
      dailyAvg,
      weeklyAvg,
      maxWeekTotal,
      dowAvgs,
      maxDowAvg,
      minDowAvg,
      peakDowIdx,
    };
  }, [visibleDays, columns]);

  // Auto-scroll to latest week on mount, range/mode switch, or viewport resize to narrow
  useEffect(() => {
    const el = scrollWrapRef.current;
    if (!el) return;

    let wasScrollable = false;
    const anchorRight = () => {
      const scrollable = el.scrollWidth > el.clientWidth + 4;
      if (scrollable && !wasScrollable) {
        el.scrollLeft = el.scrollWidth;
      }
      wasScrollable = scrollable;
    };

    anchorRight();
    const ro = new ResizeObserver(anchorRight);
    ro.observe(el);
    return () => ro.disconnect();
  }, [rangeWeeks, mode]);

  const activeDay = hoveredDay ?? selectedDay ?? visibleDays[visibleDays.length - 1] ?? null;
  const activeWeekIdx = hoveredWeekIdx ?? selectedWeekIdx ?? Math.max(0, columns.length - 1);
  const activeWeek = columns[activeWeekIdx] ?? null;

  const dayDelta = activeDay ? activeDay.count - stats.dailyAvg : 0;
  const weekDelta = activeWeek ? activeWeek.total - stats.weeklyAvg : 0;

  return (
    <div className="space-y-5">
      {/* Header & Controls Row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <h2 className="font-display text-lg font-bold tracking-tight text-ink sm:text-[19px]">
              Activity Streak
            </h2>
            <span className={`font-mono text-[11px] font-semibold tabular-nums ${ramp.text}`}>
              {stats.streaks.current}d active run
            </span>
          </div>
          <p className="text-xs text-muted">
            <span className="font-mono font-semibold text-ink tabular-nums">
              <AnimatedNumber value={stats.totalActions} />
            </span>{' '}
            build actions across{' '}
            <span className="font-mono font-semibold text-ink tabular-nums">
              <AnimatedNumber value={stats.totalActive} />
            </span>{' '}
            days · avg{' '}
            <span className="font-mono font-semibold text-ink tabular-nums">
              {stats.weeklyAvg.toFixed(1)}
            </span>
            /wk
          </p>
        </div>

        {/* Interactive Toolbar: Color Ramps + Grid/Weekly + 14W/26W */}
        <div className="flex flex-wrap items-center justify-between gap-1.5 sm:justify-end sm:gap-2">
          {/* Heat Ramp Swatches */}
          <div
            role="group"
            aria-label="Heatmap color theme"
            className="inline-flex h-9 items-center gap-2 rounded-xl border border-line bg-canvas/85 px-2.5"
          >
            {(['emerald', 'indigo', 'cyan', 'amber'] as const).map((k) => {
              const active = rampKey === k;
              return (
                <button
                  key={k}
                  type="button"
                  aria-label={`${HEAT_RAMPS[k].label} palette`}
                  aria-pressed={active}
                  onClick={() => setRampKey(k)}
                  className={`size-3 rounded-full transition-transform sm:size-3.5 ${
                    active
                      ? 'ring-2 ring-ink/90 ring-offset-2 ring-offset-canvas'
                      : 'opacity-65 hover:scale-110 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: HEAT_RAMPS[k].swatch }}
                />
              );
            })}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Grid / Weekly Bars Toggle */}
            <div
              role="tablist"
              aria-label="Activity view mode"
              className="inline-flex items-center rounded-xl border border-line bg-canvas/85 p-0.5"
            >
              {(
                [
                  { id: 'grid', label: 'Grid', icon: Grid3X3 },
                  { id: 'bars', label: 'Bars', icon: BarChart3 },
                ] as const
              ).map(({ id, label, icon: Icon }) => {
                const active = mode === id;
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setMode(id)}
                    className={`relative inline-flex min-h-8 items-center gap-1 rounded-[10px] px-2 text-[11px] font-semibold transition-colors sm:gap-1.5 sm:px-2.5 ${
                      active ? 'text-ink' : 'text-muted hover:text-ink'
                    }`}
                  >
                    {active && (
                      <m.span
                        layoutId="heatmap-mode-tab"
                        transition={NAV_SPRING}
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 rounded-[10px] border border-line-strong/65 bg-subtle shadow-sm"
                      />
                    )}
                    <Icon className="relative z-10 size-3.5" />
                    <span className="relative z-10">{label}</span>
                  </button>
                );
              })}
            </div>

            {/* Timeframe 14W / 26W */}
            {onRangeChange && (
              <div
                role="group"
                aria-label="Heatmap timeframe"
                className="inline-flex items-center gap-0.5 rounded-xl border border-line bg-canvas/85 p-0.5"
              >
                {([14, 26] as const).map((w) => {
                  const isOn = rangeWeeks === w;
                  return (
                    <button
                      key={w}
                      type="button"
                      aria-pressed={isOn}
                      onClick={() => onRangeChange(w)}
                      className={`min-h-8 rounded-[10px] px-2 font-mono text-[11px] font-semibold transition-colors sm:px-2.5 ${
                        isOn
                          ? 'bg-subtle text-ink shadow-sm ring-1 ring-line-strong/65'
                          : 'text-muted hover:text-ink'
                      }`}
                    >
                      {w}W
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Visualization Frame */}
      <div className="rounded-2xl border border-line bg-canvas/50 p-3.5 sm:p-4">
        <AnimatePresence mode="wait">
          {mode === 'grid' ? (
            <m.div
              key={`grid-${rangeWeeks}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: SMOOTH_EASE }}
              className="flex min-w-0 items-stretch gap-2"
            >
              {/* Pinned Left Weekday Gutter (stays fixed on mobile scroll!) */}
              <div className="flex shrink-0 flex-col pt-5">
                <div
                  aria-hidden="true"
                  className="grid flex-1 grid-rows-7 gap-1 font-mono text-[9.5px] leading-none text-muted/85 sm:gap-1.5"
                >
                  <span className="flex items-center">Mon</span>
                  <span />
                  <span className="flex items-center">Wed</span>
                  <span />
                  <span className="flex items-center">Fri</span>
                  <span />
                  <span />
                </div>
              </div>

              {/* Horizontally Scrollable Matrix on Mobile, Full-Width Fill on Desktop */}
              <div
                ref={scrollWrapRef}
                className="no-scrollbar min-w-0 flex-1 overflow-x-auto pb-0.5"
                onMouseLeave={() => setHoveredDay(null)}
              >
                <div
                  className={`${
                    rangeWeeks === 26 ? 'min-w-[560px]' : 'min-w-[340px]'
                  } sm:min-w-0 space-y-1.5`}
                >
                  {/* Month Labels */}
                  <div
                    className="grid gap-1 sm:gap-1.5"
                    style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))` }}
                  >
                    {columns.map((col) => {
                      const marker = monthMarkers.find((mm) => mm.idx === col.index);
                      return (
                        <span
                          key={col.index}
                          className="h-3.5 whitespace-nowrap font-mono text-[10px] font-medium leading-none text-muted"
                        >
                          {marker ? marker.label : ''}
                        </span>
                      );
                    })}
                  </div>

                  {/* Contribution Cells */}
                  <div
                    className="grid gap-1 sm:gap-1.5"
                    style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))` }}
                  >
                    {columns.map((col) => (
                      <div key={col.index} className="grid grid-rows-7 gap-1 sm:gap-1.5">
                        {col.cells.map((d, rowIdx) => {
                          if (!d) {
                            return (
                              <span
                                key={`pad-${col.index}-${rowIdx}`}
                                aria-hidden="true"
                                className="aspect-square w-full min-h-[14px] max-h-[26px]"
                              />
                            );
                          }
                          const isHovered = hoveredDay?.date === d.date;
                          const isSelected = selectedDay?.date === d.date;
                          const isLatest = d.date === latestDate;
                          const isPeak = d.count >= 4;
                          return (
                            <button
                              key={d.date}
                              type="button"
                              aria-label={`${d.label}: ${d.count} ${d.count === 1 ? 'action' : 'actions'}`}
                              aria-pressed={isSelected}
                              onMouseEnter={() => setHoveredDay(d)}
                              onFocus={() => setHoveredDay(d)}
                              onBlur={() => setHoveredDay(null)}
                              onClick={() => setSelectedDay((cur) => (cur?.date === d.date ? null : d))}
                              className={`relative aspect-square w-full min-h-[14px] max-h-[26px] ${
                                rangeWeeks === 14 ? 'rounded-[6px]' : 'rounded-[4px]'
                              } border transition-[transform,border-color,box-shadow] duration-150 ${
                                isHovered || isSelected
                                  ? 'z-10 scale-120 border-white/90'
                                  : isLatest
                                  ? 'border-ink/60'
                                  : d.count > 0
                                  ? 'border-white/[0.12] hover:border-white/55'
                                  : 'border-white/[0.04] hover:border-line-strong'
                              }`}
                              style={{
                                backgroundColor: colorFor(d.count),
                                boxShadow:
                                  isHovered || isSelected
                                    ? `0 0 0 2px ${ramp.swatch}55, ${isPeak ? ramp.glow : 'none'}`
                                    : isPeak
                                    ? ramp.glow
                                    : d.count >= 2
                                    ? 'inset 0 1px 0 rgba(255,255,255,0.2)'
                                    : undefined,
                              }}
                            />
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </m.div>
          ) : (
            /* Weekly Momentum Bar Chart Mode */
            <m.div
              key={`bars-${rangeWeeks}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: SMOOTH_EASE }}
              className="space-y-2"
            >
              <div
                ref={scrollWrapRef}
                className="no-scrollbar overflow-x-auto pb-1"
                onMouseLeave={() => setHoveredWeekIdx(null)}
              >
                <div
                  className={`relative ${
                    rangeWeeks === 26 ? 'min-w-[540px]' : 'min-w-[320px]'
                  } sm:min-w-0`}
                >
                  {/* Plot Area with Average Reference Line */}
                  <div className="relative flex h-[156px] items-end gap-1 pt-5 sm:gap-1.5">
                    {/* Dashed Weekly Average Line */}
                    <div
                      aria-hidden="true"
                      style={{
                        bottom: `${Math.min(92, (stats.weeklyAvg / stats.maxWeekTotal) * 100)}%`,
                      }}
                      className="pointer-events-none absolute inset-x-0 z-10 border-t border-dashed border-line-strong/80"
                    >
                      <span className="absolute -top-4 right-0 rounded bg-panel/90 px-1.5 py-0.5 font-mono text-[9.5px] font-medium text-muted tabular-nums">
                        avg {stats.weeklyAvg.toFixed(1)}
                      </span>
                    </div>

                    {columns.map((col, idx) => {
                      const heightPct = Math.max(6, (col.total / stats.maxWeekTotal) * 100);
                      const isActive = activeWeekIdx === idx;
                      const isDimmed = hoveredWeekIdx !== null && hoveredWeekIdx !== idx;
                      return (
                        <button
                          key={col.index}
                          type="button"
                          aria-label={`Week ${col.rangeLabel}: ${col.total} actions across ${col.activeCount} days`}
                          onMouseEnter={() => setHoveredWeekIdx(idx)}
                          onFocus={() => setHoveredWeekIdx(idx)}
                          onClick={() =>
                            setSelectedWeekIdx((cur) => (cur === idx ? null : idx))
                          }
                          className="group relative flex h-full flex-1 flex-col items-center justify-end focus:outline-none"
                        >
                          <m.span
                            initial={{ scaleY: 0 }}
                            animate={{ scaleY: 1 }}
                            transition={{
                              duration: 0.38,
                              delay: Math.min(idx * 0.015, 0.25),
                              ease: SMOOTH_EASE,
                            }}
                            style={{
                              height: `${heightPct}%`,
                              transformOrigin: 'bottom center',
                              backgroundColor: isActive ? ramp.levels[4] : ramp.levels[col.total >= stats.weeklyAvg ? 3 : 2],
                              boxShadow: isActive ? ramp.glow : undefined,
                            }}
                            className={`w-full rounded-t-[5px] border-t border-white/25 transition-opacity duration-150 ${
                              isDimmed ? 'opacity-35' : 'opacity-100'
                            } ${isActive ? 'ring-1 ring-white/60' : ''}`}
                          />
                        </button>
                      );
                    })}
                  </div>

                  {/* Month Axis */}
                  <div
                    className="mt-1.5 grid gap-1 border-t border-line/70 pt-1.5 sm:gap-1.5"
                    style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))` }}
                  >
                    {columns.map((col) => {
                      const marker = monthMarkers.find((mm) => mm.idx === col.index);
                      return (
                        <span
                          key={col.index}
                          className="h-3.5 whitespace-nowrap font-mono text-[10px] text-muted"
                        >
                          {marker ? marker.label : ''}
                        </span>
                      );
                    })}
                  </div>
                </div>
              </div>
            </m.div>
          )}
        </AnimatePresence>

        {/* Live Inspector + Scale Legend */}
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 border-t border-line/80 pt-3">
          <AnimatePresence mode="wait">
            {mode === 'grid' && activeDay ? (
              <m.div
                key={`day-${activeDay.date}-${rampKey}`}
                initial={{ opacity: 0, y: 3 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -3 }}
                transition={TACTILE_SPRING}
                className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs"
              >
                <span
                  aria-hidden="true"
                  className="size-3.5 shrink-0 rounded-[4px] border border-white/20"
                  style={{ backgroundColor: colorFor(activeDay.count) }}
                />
                <span className="font-mono font-semibold text-ink tabular-nums">
                  {activeDay.label}
                  {activeDay.date === latestDate && (
                    <span className="ml-1.5 font-sans text-[10px] font-medium text-muted">
                      (Latest)
                    </span>
                  )}
                </span>
                <span aria-hidden="true" className="text-muted">·</span>
                <span className={`font-mono font-semibold tabular-nums ${ramp.text}`}>
                  {activeDay.count} {activeDay.count === 1 ? 'action' : 'actions'}
                </span>
                <span
                  className={`font-mono text-[11px] tabular-nums ${
                    dayDelta >= 0 ? 'text-ink/80' : 'text-muted'
                  }`}
                >
                  ({dayDelta >= 0 ? '+' : ''}
                  {dayDelta.toFixed(1)} vs avg)
                </span>
                <span aria-hidden="true" className="hidden text-muted md:inline">·</span>
                <span className="hidden text-muted md:inline">
                  {ACTIVITY_LABELS[Math.min(4, activeDay.count)]}
                </span>
              </m.div>
            ) : mode === 'bars' && activeWeek ? (
              <m.div
                key={`wk-${activeWeek.index}-${rampKey}`}
                initial={{ opacity: 0, y: 3 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -3 }}
                transition={TACTILE_SPRING}
                className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs"
              >
                <span
                  aria-hidden="true"
                  className="size-3 shrink-0 rounded-[3px]"
                  style={{ backgroundColor: ramp.swatch }}
                />
                <span className="font-mono font-semibold text-ink tabular-nums">
                  {activeWeek.rangeLabel}
                </span>
                <span aria-hidden="true" className="text-muted">·</span>
                <span className={`font-mono font-semibold tabular-nums ${ramp.text}`}>
                  {activeWeek.total} actions
                </span>
                <span className="font-mono text-[11px] text-muted tabular-nums">
                  {activeWeek.activeCount}/{activeWeek.validDays.length} active ·{' '}
                  {weekDelta >= 0 ? '+' : ''}
                  {weekDelta.toFixed(1)} vs avg
                </span>
              </m.div>
            ) : null}
          </AnimatePresence>

          {mode === 'grid' && (
            <div className="flex items-center gap-1.5 text-[11px] text-muted">
              <span>Less</span>
              {[0, 1, 2, 3, 4].map((lvl) => (
                <span
                  key={lvl}
                  aria-hidden="true"
                  className="size-3 rounded-[3px] border border-white/[0.08]"
                  style={{ backgroundColor: colorFor(lvl) }}
                />
              ))}
              <span>More</span>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Hairline Insights Footer: 4 Stats + Day-of-Week Shipping Pattern */}
      <div className="grid grid-cols-1 gap-5 border-t border-line pt-4 lg:grid-cols-[1.35fr_1fr] lg:items-end lg:gap-8">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="space-y-0.5">
            <p className="flex items-center gap-1.5 text-[11px] font-medium text-muted">
              <Flame className="size-3.5 text-warning" aria-hidden="true" /> Current Streak
            </p>
            <p className="font-mono text-base font-bold text-ink tabular-nums">
              <AnimatedNumber value={stats.streaks.current} suffix=" days" />
            </p>
          </div>
          <div className="space-y-0.5">
            <p className="flex items-center gap-1.5 text-[11px] font-medium text-muted">
              <Zap className="size-3.5 text-brand" aria-hidden="true" /> Longest Run
            </p>
            <p className="font-mono text-base font-bold text-ink tabular-nums">
              <AnimatedNumber value={stats.streaks.longest} suffix=" days" />
            </p>
          </div>
          <div className="space-y-0.5">
            <p className="flex items-center gap-1.5 text-[11px] font-medium text-muted">
              <TrendingUp className="size-3.5 text-mint" aria-hidden="true" /> Consistency
            </p>
            <p className="font-mono text-base font-bold text-ink tabular-nums">
              <AnimatedNumber value={stats.consistency} suffix="%" />
            </p>
          </div>
          <div className="space-y-0.5">
            <p className="flex items-center gap-1.5 text-[11px] font-medium text-muted">
              <Calendar className="size-3.5 text-accent-cyan" aria-hidden="true" /> Best Day
            </p>
            <p className="font-mono text-base font-bold text-ink tabular-nums">
              {stats.bestDay.count} acts
            </p>
          </div>
        </div>

        {/* Day-of-Week Shipping Rhythm Mini-Bars */}
        <div className="space-y-2 border-t border-line pt-3.5 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-medium text-muted">Weekly Rhythm</span>
            <span className={`font-mono font-semibold ${ramp.text}`}>
              Peak: {WEEKDAY_SHORT[stats.peakDowIdx]}
            </span>
          </div>
          <div className="grid grid-cols-7 gap-2" aria-label="Average activity by weekday">
            {stats.dowAvgs.map((avg, idx) => {
              const span = Math.max(0.01, stats.maxDowAvg - stats.minDowAvg);
              const pct = Math.max(24, Math.round(24 + ((avg - stats.minDowAvg) / span) * 76));
              const isPeak = idx === stats.peakDowIdx;
              return (
                <div
                  key={WEEKDAY_SHORT[idx]}
                  title={`${WEEKDAY_SHORT[idx]}: ${avg.toFixed(2)} avg actions`}
                  className="flex flex-col items-center gap-1"
                >
                  <div className="flex h-10 w-full items-end rounded-md bg-canvas/80 p-0.5">
                    <span
                      className="w-full rounded-[3px] transition-all duration-300"
                      style={{
                        height: `${pct}%`,
                        backgroundColor: isPeak ? ramp.levels[4] : ramp.levels[2],
                        boxShadow: isPeak ? ramp.glow : undefined,
                      }}
                    />
                  </div>
                  <span
                    className={`font-mono text-[10px] ${
                      isPeak ? 'font-bold text-ink' : 'text-muted'
                    }`}
                  >
                    {WEEKDAY_MINI[idx]}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Interactive Conversion Funnel using strictly real `SEED_FUNNEL` metrics.
 */
export function InteractiveFunnelChart({
  steps,
}: {
  steps: Array<{ label: string; val: number; pct: number; note: string }>;
}) {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  return (
    <div className="space-y-2.5">
      {steps.map((step, sIdx) => {
        const isActive = activeIdx === sIdx;
        const prev = sIdx > 0 ? steps[sIdx - 1].val : step.val;
        const stepRetention = sIdx > 0 && prev > 0 ? Math.round((step.val / prev) * 100) : 100;

        return (
          <div
            key={step.label}
            tabIndex={0}
            onMouseEnter={() => setActiveIdx(sIdx)}
            onMouseLeave={() => setActiveIdx(null)}
            onFocus={() => setActiveIdx(sIdx)}
            onBlur={() => setActiveIdx(null)}
            className={`rounded-xl px-2.5 py-2 transition-colors ${
              isActive ? 'bg-subtle/90 ring-1 ring-line-strong' : 'hover:bg-subtle/50'
            }`}
          >
            <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
              <span className="flex items-center gap-2 font-semibold text-ink">
                <span>{step.label}</span>
                {isActive && sIdx > 0 && (
                  <m.span
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.14, ease: SMOOTH_EASE }}
                    className="font-mono text-[10px] font-semibold text-brand tabular-nums"
                  >
                    {stepRetention}% of prev
                  </m.span>
                )}
              </span>
              <span className="font-mono text-muted tabular-nums">
                <AnimatedNumber value={step.val} /> · {step.note}
              </span>
            </div>
            <AnimatedBar
              pct={step.pct}
              colorClass={
                isActive
                  ? 'bg-gradient-to-r from-brand via-accent-cyan to-mint'
                  : 'bg-gradient-to-r from-action to-mint'
              }
              heightClass="h-2.5"
              delay={sIdx * 0.05}
              label={step.label}
            />
          </div>
        );
      })}
    </div>
  );
}

/**
 * Dual-segment GPU-animated Wellbeing distribution bar with interactive hover focus.
 */
export function WellbeingSparkBar({
  buildingMinutes,
  scrollingMinutes,
  limitHours,
}: {
  buildingMinutes: number;
  scrollingMinutes: number;
  limitHours: number;
}) {
  const [hoverSeg, setHoverSeg] = useState<'build' | 'scroll' | null>(null);
  const totalCap = Math.max(1, limitHours * 60);
  const buildPct = Math.min(100, (buildingMinutes / totalCap) * 100);
  const scrollPct = Math.min(100 - buildPct, (scrollingMinutes / totalCap) * 100);

  return (
    <div className="space-y-2">
      <div className="relative flex h-3 overflow-hidden rounded-full bg-subtle">
        <m.div
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: 0.5, ease: SMOOTH_EASE }}
          onMouseEnter={() => setHoverSeg('build')}
          onMouseLeave={() => setHoverSeg(null)}
          style={{ width: `${buildPct}%`, transformOrigin: 'left center' }}
          className={`h-full bg-mint transition-opacity ${hoverSeg === 'scroll' ? 'opacity-50' : 'opacity-100'}`}
          title="Building & Collaborating"
        />
        <m.div
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: 0.5, delay: 0.08, ease: SMOOTH_EASE }}
          onMouseEnter={() => setHoverSeg('scroll')}
          onMouseLeave={() => setHoverSeg(null)}
          style={{ width: `${scrollPct}%`, transformOrigin: 'left center' }}
          className={`h-full bg-warning transition-opacity ${hoverSeg === 'build' ? 'opacity-50' : 'opacity-100'}`}
          title="Passive Scrolling"
        />
      </div>
      <div className="flex items-center justify-between text-[11px] text-muted">
        <span className="inline-flex items-center gap-1.5 tabular-nums">
          <span className="size-2 rounded-full bg-mint" aria-hidden="true" />
          Building {Math.round(buildPct)}%
        </span>
        <span className="inline-flex items-center gap-1.5 tabular-nums">
          <span className="size-2 rounded-full bg-warning" aria-hidden="true" />
          Scrolling {Math.round(scrollPct)}%
        </span>
      </div>
    </div>
  );
}
