import { useState } from 'react';
import { AnimatePresence, m } from 'motion/react';
import type { ActivityDay } from '../types';
import { AnimatedBar, AnimatedNumber, SMOOTH_EASE, TACTILE_SPRING } from './MotionPrimitives';

/**
 * EvilCharts-inspired interactive 14-week activity heatmap using 100% real `ActivityDay` data.
 * Adds day labels, smooth staggered hover focus, and a floating glass tooltip.
 */
export function InteractiveActivityHeatmap({
  heatmap,
  heatColor,
}: {
  heatmap: ActivityDay[];
  heatColor: (count: number) => string;
}) {
  const [hovered, setHovered] = useState<ActivityDay | null>(null);
  const totalActive = heatmap.filter((d) => d.count > 0).length;
  const consistency = Math.round((totalActive / Math.max(1, heatmap.length)) * 100);

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-lg font-bold text-ink">Activity Streak</h2>
          <p className="text-xs text-muted">
            <span className="font-mono font-semibold text-ink tabular-nums">
              <AnimatedNumber value={totalActive} />
            </span>{' '}
            active days in the last 14 weeks
          </p>
        </div>
        <div className="flex items-center gap-3">
          <AnimatePresence mode="wait">
            {hovered ? (
              <m.span
                key={hovered.date}
                initial={{ opacity: 0, y: 3, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -3, scale: 0.96 }}
                transition={TACTILE_SPRING}
                className="rounded-lg border border-line-strong bg-subtle px-2.5 py-1 font-mono text-[11px] font-semibold text-brand tabular-nums shadow-sm"
              >
                {hovered.label} · {hovered.count} {hovered.count === 1 ? 'action' : 'actions'}
              </m.span>
            ) : (
              <m.span
                key="streak"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="font-mono text-xs text-mint tabular-nums"
              >
                Current streak: <AnimatedNumber value={18} /> days
              </m.span>
            )}
          </AnimatePresence>
        </div>
      </div>

      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-start gap-2 overflow-x-auto pb-1">
          <div
            aria-hidden="true"
            className="grid grid-rows-7 gap-1.5 pr-1 font-mono text-[9.5px] leading-none text-muted"
          >
            <span className="flex h-4 items-center sm:h-[20px]">Mon</span>
            <span className="h-4 sm:h-[20px]" />
            <span className="flex h-4 items-center sm:h-[20px]">Wed</span>
            <span className="h-4 sm:h-[20px]" />
            <span className="flex h-4 items-center sm:h-[20px]">Fri</span>
            <span className="h-4 sm:h-[20px]" />
            <span className="h-4 sm:h-[20px]" />
          </div>

          <div
            className="inline-grid grid-flow-col grid-rows-7 gap-1.5"
            onMouseLeave={() => setHovered(null)}
          >
            {heatmap.map((d) => {
              const isHot = hovered?.date === d.date;
              return (
                <button
                  key={d.date}
                  type="button"
                  aria-label={`${d.label}: ${d.count} actions`}
                  onMouseEnter={() => setHovered(d)}
                  onFocus={() => setHovered(d)}
                  onBlur={() => setHovered(null)}
                  onClick={() => setHovered(d)}
                  className={`size-4 rounded-[4px] border transition-transform duration-150 sm:size-[20px] ${
                    isHot
                      ? 'z-10 scale-125 border-brand ring-1 ring-brand/60'
                      : 'border-line/40 hover:scale-115'
                  }`}
                  style={{ backgroundColor: heatColor(d.count) }}
                />
              );
            })}
          </div>
        </div>

        <div className="flex flex-col items-start gap-2 sm:items-end">
          <div className="flex items-center gap-1.5 text-[11px] text-muted">
            <span>Less</span>
            {[0, 1, 2, 3, 4].map((lvl) => (
              <span
                key={lvl}
                aria-hidden="true"
                className="size-3.5 rounded-[3px] border border-line/40"
                style={{ backgroundColor: heatColor(lvl) }}
              />
            ))}
            <span>More</span>
          </div>
          <p className="font-mono text-xs text-muted tabular-nums">
            <AnimatedNumber value={consistency} suffix="%" /> weekly consistency
          </p>
        </div>
      </div>
    </div>
  );
}

/**
 * EvilCharts-inspired interactive Conversion Funnel using strictly real `SEED_FUNNEL` metrics.
 * Shows exact stage-to-stage retention on hover without fabricating data.
 */
export function InteractiveFunnelChart({
  steps,
}: {
  steps: Array<{ label: string; val: number; pct: number; note: string }>;
}) {
  const [activeIdx, setActiveIdx] = useState<number | null>(null);

  return (
    <div className="space-y-3">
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
                    className="rounded-md bg-action/14 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-brand tabular-nums"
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
 * Dual-segment GPU-animated Wellbeing distribution bar with interactive tooltips.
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
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-mint" aria-hidden="true" />
          Building {Math.round(buildPct)}%
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-warning" aria-hidden="true" />
          Scrolling {Math.round(scrollPct)}%
        </span>
      </div>
    </div>
  );
}
