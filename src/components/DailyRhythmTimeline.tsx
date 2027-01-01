import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, m } from 'motion/react';
import {
  AlertTriangle,
  BarChart3,
  CalendarClock,
  Clock,
  Eye,
  LayoutList,
  Minus,
  Moon,
  Pencil,
  Plus,
  Sparkles,
  Sun,
  Sunrise,
  Sunset,
  Trash2,
  X,
} from 'lucide-react';
import type { DailyRhythmBlock, Visibility } from '../types';
import { ActionButton, inputCls } from './LiquidUI';
import { AnimatedBar, NAV_SPRING, SMOOTH_EASE } from './MotionPrimitives';

type AccentKey = DailyRhythmBlock['accent'];

const ACCENT_META: Record<
  AccentKey,
  {
    label: string;
    bg: string;
    bgHover: string;
    border: string;
    borderSelected: string;
    stripe: string;
    text: string;
    dot: string;
    swatch: string;
    blockSurface: string;
    blockSurfaceSelected: string;
  }
> = {
  brand: {
    label: 'Indigo',
    bg: 'bg-action/14',
    bgHover: 'hover:bg-action/20',
    border: 'border-brand/30',
    borderSelected: 'border-brand',
    stripe: 'bg-brand',
    text: 'text-brand',
    dot: 'bg-brand',
    swatch: '#818CF8',
    blockSurface: 'color-mix(in oklch, var(--xyero-accent-primary) 13%, var(--xyero-bg-surface-2))',
    blockSurfaceSelected: 'color-mix(in oklch, var(--xyero-accent-primary) 22%, var(--xyero-bg-surface-2))',
  },
  mint: {
    label: 'Emerald',
    bg: 'bg-mint/13',
    bgHover: 'hover:bg-mint/19',
    border: 'border-mint/30',
    borderSelected: 'border-mint',
    stripe: 'bg-mint',
    text: 'text-mint',
    dot: 'bg-mint',
    swatch: '#4ADE80',
    blockSurface: 'color-mix(in oklch, var(--xyero-success) 12%, var(--xyero-bg-surface-2))',
    blockSurfaceSelected: 'color-mix(in oklch, var(--xyero-success) 21%, var(--xyero-bg-surface-2))',
  },
  warning: {
    label: 'Amber',
    bg: 'bg-warning/13',
    bgHover: 'hover:bg-warning/19',
    border: 'border-warning/30',
    borderSelected: 'border-warning',
    stripe: 'bg-warning',
    text: 'text-warning',
    dot: 'bg-warning',
    swatch: '#FBBF24',
    blockSurface: 'color-mix(in oklch, var(--xyero-warning) 12%, var(--xyero-bg-surface-2))',
    blockSurfaceSelected: 'color-mix(in oklch, var(--xyero-warning) 20%, var(--xyero-bg-surface-2))',
  },
  rose: {
    label: 'Rose',
    bg: 'bg-danger/13',
    bgHover: 'hover:bg-danger/19',
    border: 'border-danger/30',
    borderSelected: 'border-danger',
    stripe: 'bg-danger',
    text: 'text-danger',
    dot: 'bg-danger',
    swatch: '#F87171',
    blockSurface: 'color-mix(in oklch, var(--xyero-danger) 12%, var(--xyero-bg-surface-2))',
    blockSurfaceSelected: 'color-mix(in oklch, var(--xyero-danger) 20%, var(--xyero-bg-surface-2))',
  },
};

const DAY_PARTS = [
  { id: 'night', label: 'Night', start: 0, end: 6, icon: Moon, tint: 'bg-canvas/45' },
  { id: 'morning', label: 'Morning', start: 6, end: 12, icon: Sunrise, tint: 'bg-subtle/35' },
  { id: 'afternoon', label: 'Afternoon', start: 12, end: 18, icon: Sun, tint: 'bg-subtle/50' },
  { id: 'evening', label: 'Evening', start: 18, end: 24, icon: Sunset, tint: 'bg-canvas/35' },
] as const;

const ROLE_PRESETS = ['Developer', 'Researcher', 'Student', 'Athlete', 'Design', 'Esports'];
const VISIBILITY_OPTS: Array<{ value: Visibility; short: string }> = [
  { value: 'Public', short: 'Public' },
  { value: 'Campus Only', short: 'Campus' },
  { value: 'Connections', short: 'Peers' },
  { value: 'Private', short: 'Private' },
];
const RULER_TICKS = [0, 3, 6, 9, 12, 15, 18, 21, 24];

interface OpenGap {
  id: string;
  startHour: number;
  endHour: number;
  duration: number;
}

function fmtHour(h: number): string {
  const hr = ((Math.floor(h) % 24) + 24) % 24;
  if (h === 24) return '12 AM';
  const period = hr >= 12 ? 'PM' : 'AM';
  const display = hr % 12 || 12;
  return `${display} ${period}`;
}

function fmtCompact24(h: number): string {
  return `${String(Math.min(24, Math.max(0, Math.round(h)))).padStart(2, '0')}:00`;
}

function fmtTinyRange(start: number, end: number): string {
  const s = String(Math.min(24, Math.max(0, Math.round(start)))).padStart(2, '0');
  const e = String(Math.min(24, Math.max(0, Math.round(end)))).padStart(2, '0');
  return `${s}–${e}h`;
}

function fmtClock(date: Date): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function computeSchedule(blocks: DailyRhythmBlock[], nowHourDecimal: number) {
  const covered = new Array<boolean>(24).fill(false);
  for (const b of blocks) {
    const s = Math.max(0, Math.min(23, Math.floor(b.startHour)));
    const e = Math.max(s + 1, Math.min(24, Math.ceil(b.endHour)));
    for (let h = s; h < e; h++) covered[h] = true;
  }

  const gaps: OpenGap[] = [];
  let runStart: number | null = null;
  for (let h = 0; h < 24; h++) {
    if (!covered[h] && runStart === null) {
      runStart = h;
    } else if (covered[h] && runStart !== null) {
      gaps.push({
        id: `gap-${runStart}-${h}`,
        startHour: runStart,
        endHour: h,
        duration: h - runStart,
      });
      runStart = null;
    }
  }
  if (runStart !== null) {
    gaps.push({
      id: `gap-${runStart}-24`,
      startHour: runStart,
      endHour: 24,
      duration: 24 - runStart,
    });
  }

  const scheduledHours = covered.filter(Boolean).length;
  const freeHours = 24 - scheduledHours;
  const sorted = [...blocks].sort((a, b) => a.startHour - b.startHour || a.endHour - b.endHour);
  const activeBlock = sorted.find((b) => nowHourDecimal >= b.startHour && nowHourDecimal < b.endHour) ?? null;
  const nextBlock = sorted.find((b) => b.startHour > nowHourDecimal) ?? sorted[0] ?? null;
  const peakGap = gaps.reduce<OpenGap | null>(
    (best, g) => (!best || g.duration > best.duration ? g : best),
    null
  );

  // Build chronological timeline rows interleaving blocks & open gaps (>= 1h)
  const agendaItems: Array<
    | { kind: 'block'; key: string; startHour: number; block: DailyRhythmBlock }
    | { kind: 'gap'; key: string; startHour: number; gap: OpenGap }
  > = [
    ...sorted.map((block) => ({ kind: 'block' as const, key: block.id, startHour: block.startHour, block })),
    ...gaps
      .filter((g) => g.duration >= 1)
      .map((gap) => ({ kind: 'gap' as const, key: gap.id, startHour: gap.startHour, gap })),
  ].sort((a, b) => a.startHour - b.startHour || (a.kind === 'block' ? -1 : 1));

  // Role share breakdown
  const roleMap = new Map<string, { role: string; hours: number; accent: AccentKey; count: number }>();
  for (const b of sorted) {
    const dur = Math.max(1, b.endHour - b.startHour);
    const prev = roleMap.get(b.role);
    if (prev) {
      prev.hours += dur;
      prev.count += 1;
    } else {
      roleMap.set(b.role, { role: b.role, hours: dur, accent: b.accent, count: 1 });
    }
  }
  const roleBreakdown = [...roleMap.values()].sort((a, b) => b.hours - a.hours);

  return { scheduledHours, freeHours, activeBlock, nextBlock, sorted, gaps, peakGap, agendaItems, roleBreakdown };
}

export function DailyRhythmTimeline({
  blocks,
  isViewer,
  onSave,
}: {
  blocks: DailyRhythmBlock[];
  isViewer: boolean;
  onSave: (next: DailyRhythmBlock[]) => void;
}) {
  const [view, setView] = useState<'timeline' | 'agenda' | 'split'>('timeline');
  const [selectedId, setSelectedId] = useState<string | null>(blocks[0]?.id ?? null);
  const [editorMode, setEditorMode] = useState<'closed' | 'add' | 'edit'>('closed');
  const [now, setNow] = useState(() => new Date());
  const scrollTrackRef = useRef<HTMLDivElement>(null);

  const [draft, setDraft] = useState<{
    id?: string;
    role: string;
    title: string;
    description: string;
    startHour: number;
    endHour: number;
    accent: AccentKey;
    visibility: Visibility;
  }>({
    role: 'Developer',
    title: '',
    description: '',
    startHour: 19,
    endHour: 22,
    accent: 'brand',
    visibility: 'Public',
  });

  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(t);
  }, []);

  const nowDecimal = now.getHours() + now.getMinutes() / 60;
  const nowPct = Math.max(0, Math.min(100, (nowDecimal / 24) * 100));

  const schedule = useMemo(() => computeSchedule(blocks, nowDecimal), [blocks, nowDecimal]);
  const { scheduledHours, freeHours, activeBlock, nextBlock, sorted, gaps, peakGap, agendaItems, roleBreakdown } =
    schedule;

  const selected = useMemo(
    () => blocks.find((b) => b.id === selectedId) ?? sorted[0] ?? null,
    [blocks, selectedId, sorted]
  );

  // Center the mobile scrollable timeline on current time on mount, view switch, or viewport resize to narrow
  useEffect(() => {
    if (view !== 'timeline') return;
    const el = scrollTrackRef.current;
    if (!el) return;

    let wasScrollable = false;
    const centerOnNow = () => {
      const scrollable = el.scrollWidth > el.clientWidth + 4;
      if (scrollable && !wasScrollable) {
        const target = (nowPct / 100) * el.scrollWidth - el.clientWidth / 2;
        el.scrollTo({ left: Math.max(0, target), behavior: 'auto' });
      }
      wasScrollable = scrollable;
    };

    centerOnNow();
    const ro = new ResizeObserver(centerOnNow);
    ro.observe(el);
    return () => ro.disconnect();
  }, [view, nowPct]);

  const jumpTrackTo = (centerHour: number) => {
    const el = scrollTrackRef.current;
    if (!el) return;
    const pct = Math.max(0, Math.min(1, centerHour / 24));
    const target = pct * el.scrollWidth - el.clientWidth / 2;
    el.scrollTo({ left: Math.max(0, target), behavior: 'smooth' });
  };

  const openAdd = (prefillStart?: number, prefillEnd?: number) => {
    const s = prefillStart ?? peakGap?.startHour ?? 19;
    const e = prefillEnd ?? Math.min(24, Math.max(s + 1, s + 3));
    setDraft({
      role: 'Developer',
      title: '',
      description: '',
      startHour: Math.max(0, Math.min(23, s)),
      endHour: Math.max(Math.min(23, s) + 1, Math.min(24, e)),
      accent: 'brand',
      visibility: 'Public',
    });
    setEditorMode('add');
  };

  const openEdit = (b: DailyRhythmBlock) => {
    setDraft({
      id: b.id,
      role: b.role,
      title: b.title,
      description: b.description,
      startHour: b.startHour,
      endHour: b.endHour,
      accent: b.accent,
      visibility: b.visibility,
    });
    setSelectedId(b.id);
    setEditorMode('edit');
  };

  const overlappingBlocks = useMemo(() => {
    if (editorMode === 'closed') return [];
    return blocks.filter(
      (b) =>
        b.id !== draft.id &&
        Math.max(b.startHour, draft.startHour) < Math.min(b.endHour, draft.endHour)
    );
  }, [blocks, draft.id, draft.startHour, draft.endHour, editorMode]);

  const submitDraft = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.title.trim()) return;
    const startHour = Math.max(0, Math.min(23, Math.round(draft.startHour)));
    const endHour = Math.max(startHour + 1, Math.min(24, Math.round(draft.endHour)));

    if (editorMode === 'edit' && draft.id) {
      onSave(
        blocks.map((b) =>
          b.id === draft.id
            ? {
                ...b,
                role: draft.role,
                title: draft.title.trim(),
                description: draft.description.trim() || 'Focus window.',
                startHour,
                endHour,
                accent: draft.accent,
                visibility: draft.visibility,
              }
            : b
        )
      );
      setSelectedId(draft.id);
    } else {
      const next: DailyRhythmBlock = {
        id: `rb-${Date.now()}`,
        role: draft.role,
        title: draft.title.trim(),
        description: draft.description.trim() || 'User-defined focus window.',
        startHour,
        endHour,
        accent: draft.accent,
        tags: [draft.role],
        visibility: draft.visibility,
      };
      onSave([...blocks, next]);
      setSelectedId(next.id);
    }
    setEditorMode('closed');
  };

  const removeBlock = (id: string) => {
    const next = blocks.filter((b) => b.id !== id);
    onSave(next);
    if (selectedId === id) setSelectedId(next[0]?.id ?? null);
    if (editorMode === 'edit' && draft.id === id) setEditorMode('closed');
  };

  const previewLeft = (draft.startHour / 24) * 100;
  const previewWidth = Math.max(4.16, ((draft.endHour - draft.startHour) / 24) * 100);

  return (
    <section className="surface-card rounded-[22px] p-4 sm:p-6 space-y-5">
      {/* Header Row — clean stacked layout on mobile, single row on desktop */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <h2 className="font-display text-lg font-bold tracking-tight text-ink sm:text-[19px]">
                Daily Rhythm
              </h2>
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium text-mint tabular-nums">
                <span className="relative flex size-2 shrink-0">
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-mint opacity-65" />
                  <span className="relative inline-flex size-2 rounded-full bg-mint" />
                </span>
                {activeBlock ? `${activeBlock.role} · now` : `Open · ${fmtClock(now)}`}
              </span>
            </div>
            <p className="text-xs text-muted">
              24-hour availability rhythm for clean teammate overlap — manual blocks only.
            </p>
          </div>

          {isViewer && (
            <div className="sm:hidden shrink-0">
              <ActionButton
                size="sm"
                variant={editorMode === 'add' ? 'primary' : 'secondary'}
                onClick={() => (editorMode === 'add' ? setEditorMode('closed') : openAdd())}
                aria-label={editorMode === 'add' ? 'Close block editor' : 'Add rhythm block'}
              >
                {editorMode === 'add' ? <X className="size-4" /> : <Plus className="size-4" />}
                <span>{editorMode === 'add' ? 'Close' : 'Add'}</span>
              </ActionButton>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          {/* 3-mode View Switcher */}
          <div
            role="tablist"
            aria-label="Daily rhythm view"
            className="grid flex-1 grid-cols-3 items-center rounded-xl border border-line bg-canvas/85 p-0.5 sm:inline-flex sm:flex-none"
          >
            {(
              [
                { id: 'timeline', label: 'Timeline', icon: CalendarClock },
                { id: 'agenda', label: 'Agenda', icon: LayoutList },
                { id: 'split', label: 'Split', icon: BarChart3 },
              ] as const
            ).map(({ id, label, icon: Icon }) => {
              const active = view === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setView(id)}
                  className={`relative inline-flex min-h-9 items-center justify-center gap-1.5 rounded-[10px] px-2.5 text-xs font-semibold transition-colors sm:min-h-8 ${
                    active ? 'text-ink' : 'text-muted hover:text-ink'
                  }`}
                >
                  {active && (
                    <m.span
                      layoutId="rhythm-view-tab"
                      transition={NAV_SPRING}
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 rounded-[10px] border border-line-strong/65 bg-subtle shadow-sm"
                    />
                  )}
                  <Icon className="relative z-10 size-3.5 shrink-0" />
                  <span className="relative z-10">{label}</span>
                </button>
              );
            })}
          </div>

          {isViewer && (
            <span className="hidden sm:inline-flex">
              <ActionButton
                size="sm"
                variant={editorMode === 'add' ? 'primary' : 'secondary'}
                onClick={() => (editorMode === 'add' ? setEditorMode('closed') : openAdd())}
              >
                {editorMode === 'add' ? <X className="size-4" /> : <Plus className="size-4" />}
                <span>{editorMode === 'add' ? 'Close' : 'Add block'}</span>
              </ActionButton>
            </span>
          )}
        </div>
      </div>

      {/* 24h Proportional Micro-Strip + Crisp Hairline 2×2 / 4-col Metrics */}
      <div className="space-y-3">
        <div
          aria-hidden="true"
          className="relative h-2 w-full overflow-hidden rounded-full bg-canvas/90 ring-1 ring-inset ring-white/[0.06]"
        >
          {sorted.map((block) => {
            const left = (block.startHour / 24) * 100;
            const width = Math.max(2, ((block.endHour - block.startHour) / 24) * 100);
            return (
              <span
                key={block.id}
                style={{ left: `${left}%`, width: `${width}%` }}
                className={`absolute inset-y-0 rounded-full opacity-90 ${ACCENT_META[block.accent].stripe}`}
              />
            );
          })}
          <span
            style={{ left: `${nowPct}%` }}
            className="absolute inset-y-0 w-[2px] -translate-x-1/2 bg-white shadow-[0_0_6px_#fff]"
          />
        </div>

        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-4">
          <div className="bg-canvas/85 px-3.5 py-2.5">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">Scheduled</p>
            <p className="mt-0.5 font-mono text-sm font-bold text-ink tabular-nums">
              {scheduledHours}h <span className="text-[11px] font-normal text-muted">/ 24h</span>
            </p>
          </div>
          <div className="bg-canvas/85 px-3.5 py-2.5">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">Open Focus</p>
            <p className="mt-0.5 font-mono text-sm font-bold text-mint tabular-nums">
              {freeHours}h <span className="text-[11px] font-normal text-muted">free</span>
            </p>
          </div>
          <div className="bg-canvas/85 px-3.5 py-2.5">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">Longest Gap</p>
            <p className="mt-0.5 truncate font-mono text-xs font-bold text-ink tabular-nums">
              {peakGap
                ? `${fmtCompact24(peakGap.startHour)}–${fmtCompact24(peakGap.endHour)} · ${peakGap.duration}h`
                : 'Full day'}
            </p>
          </div>
          <div className="bg-canvas/85 px-3.5 py-2.5">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-muted">
              {activeBlock ? 'Up Next' : 'Next Block'}
            </p>
            <p className="mt-0.5 truncate font-mono text-xs font-semibold text-brand tabular-nums">
              {nextBlock ? `${nextBlock.role} · ${fmtCompact24(nextBlock.startHour)}` : '—'}
            </p>
          </div>
        </div>
      </div>

      {/* Main View Content */}
      <AnimatePresence mode="wait">
        {view === 'timeline' && (
          <m.div
            key="timeline"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: SMOOTH_EASE }}
            className="space-y-4"
          >
            {/* Mobile Quick-Jump Strip */}
            <div className="flex items-center justify-between gap-2 sm:hidden">
              <div className="flex flex-1 items-center gap-1 overflow-x-auto no-scrollbar">
                {[
                  { label: 'Night', center: 3 },
                  { label: 'Morning', center: 9 },
                  { label: 'Afternoon', center: 15 },
                  { label: 'Evening', center: 21 },
                ].map((jump) => (
                  <button
                    key={jump.label}
                    type="button"
                    onClick={() => jumpTrackTo(jump.center)}
                    className="shrink-0 rounded-lg border border-line bg-canvas/80 px-2.5 py-1 text-[11px] font-medium text-muted transition-colors active:bg-subtle active:text-ink"
                  >
                    {jump.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => jumpTrackTo(nowDecimal)}
                className="shrink-0 rounded-lg border border-mint/35 bg-mint/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-mint tabular-nums"
              >
                Now
              </button>
            </div>

            {/* Horizontally scrollable 24h timeline on narrow screens, full-width on desktop */}
            <div className="min-w-0">
              <div
                ref={scrollTrackRef}
                className="no-scrollbar -mx-1 overflow-x-auto px-1 pb-1"
              >
                <div className="min-w-[1080px] lg:min-w-0">
                  {/* Single Quiet Time Rail: day-parts aligned above the 24h hour ticks */}
                  <div className="mb-1.5 grid grid-cols-4 border-b border-line/60 pb-1.5">
                    {DAY_PARTS.map(({ id, label, icon: Icon }) => (
                      <div
                        key={id}
                        className="flex items-center gap-1.5 px-2 text-[11px] font-medium text-muted"
                      >
                        <Icon className="size-3 shrink-0 opacity-75" />
                        <span>{label}</span>
                      </div>
                    ))}
                  </div>

                  <div className="relative mb-2 h-4 font-mono text-[10.5px] text-muted tabular-nums">
                    {RULER_TICKS.map((hr) => {
                      const pct = (hr / 24) * 100;
                      const align =
                        hr === 0
                          ? 'translate-x-0'
                          : hr === 24
                          ? '-translate-x-full'
                          : '-translate-x-1/2';
                      return (
                        <span
                          key={hr}
                          style={{ left: `${pct}%` }}
                          className={`absolute top-0 whitespace-nowrap leading-none ${align}`}
                        >
                          {String(hr).padStart(2, '0')}:00
                        </span>
                      );
                    })}
                  </div>

                  {/* Interactive Track Shell — overflow-hidden kept strictly on background so playhead never clips */}
                  <div className="relative pt-[22px]">
                    {/* Rounded Track Surface */}
                    <div className="relative h-[88px] overflow-hidden rounded-2xl border border-line bg-canvas">
                      {/* Subtle alternating day-part bands */}
                      <div aria-hidden="true" className="pointer-events-none absolute inset-0 grid grid-cols-4">
                        {DAY_PARTS.map((p) => (
                          <div key={p.id} className={`${p.tint} border-r border-line/50 last:border-r-0`} />
                        ))}
                      </div>

                      {/* Vertical Hour Grid Hairlines (behind opaque blocks) */}
                      {Array.from({ length: 23 }).map((_, idx) => {
                        const hr = idx + 1;
                        if (hr % 6 === 0) return null;
                        const isMajor = hr % 3 === 0;
                        return (
                          <span
                            key={hr}
                            aria-hidden="true"
                            style={{ left: `${(hr / 24) * 100}%` }}
                            className={`pointer-events-none absolute inset-y-0 w-px ${
                              isMajor ? 'bg-line/70' : 'bg-line/30'
                            }`}
                          />
                        );
                      })}

                      {/* Quiet Open Focus Windows (hover reveals scheduling affordance) */}
                      {gaps
                        .filter((g) => g.duration >= 2)
                        .map((gap) => {
                          const left = (gap.startHour / 24) * 100;
                          const width = ((gap.endHour - gap.startHour) / 24) * 100;
                          return (
                            <button
                              key={gap.id}
                              type="button"
                              disabled={!isViewer}
                              onClick={() => openAdd(gap.startHour, gap.endHour)}
                              title={`Open window ${fmtCompact24(gap.startHour)}–${fmtCompact24(gap.endHour)} (${gap.duration}h)${isViewer ? ' — click to schedule' : ''}`}
                              style={{ left: `calc(${left}% + 4px)`, width: `calc(${width}% - 8px)` }}
                              className={`group absolute inset-y-2.5 z-[1] flex flex-col items-center justify-center rounded-xl border border-transparent px-1 text-center transition-colors ${
                                isViewer
                                  ? 'hover:border-brand/35 hover:bg-action/[0.08] cursor-pointer'
                                  : 'cursor-default'
                              }`}
                            >
                              <span className="font-mono text-[10.5px] font-medium text-muted/65 transition-colors group-hover:text-brand tabular-nums">
                                {gap.duration}h open
                              </span>
                              {isViewer && gap.duration >= 3 && (
                                <span className="mt-0.5 text-[10px] font-medium text-brand opacity-0 transition-opacity group-hover:opacity-100">
                                  + Schedule
                                </span>
                              )}
                            </button>
                          );
                        })}

                      {/* Scheduled Role Blocks — opaque tinted surfaces so gridlines never bleed through text */}
                      {sorted.map((block) => {
                        const meta = ACCENT_META[block.accent];
                        const dur = Math.max(1, block.endHour - block.startHour);
                        const left = (block.startHour / 24) * 100;
                        const width = Math.max(4.5, (dur / 24) * 100);
                        const isSelected = selected?.id === block.id;
                        const isNow = activeBlock?.id === block.id;
                        const isCompact = dur <= 2;

                        return (
                          <button
                            key={block.id}
                            type="button"
                            onClick={() => setSelectedId(block.id)}
                            aria-pressed={isSelected}
                            title={`${block.role}: ${block.title} (${fmtHour(block.startHour)} – ${fmtHour(block.endHour)})`}
                            style={{
                              left: `calc(${left}% + 3px)`,
                              width: `calc(${width}% - 6px)`,
                              backgroundColor: isSelected ? meta.blockSurfaceSelected : meta.blockSurface,
                            }}
                            className={`group absolute inset-y-2 z-10 flex flex-col justify-between overflow-hidden rounded-xl border text-left transition-[transform,border-color,box-shadow] duration-150 ${
                              isCompact ? 'px-2 py-2' : 'px-3 py-2'
                            } ${
                              isSelected
                                ? `z-20 -translate-y-px ${meta.borderSelected} shadow-sm`
                                : `${meta.border} hover:-translate-y-px hover:border-line-strong`
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex items-center justify-between gap-1">
                                <span
                                  className={`truncate font-display font-semibold leading-tight ${
                                    isCompact ? 'text-[11px]' : 'text-xs'
                                  } ${meta.text}`}
                                >
                                  {block.role}
                                </span>
                                {!isCompact && (
                                  <span className="shrink-0 font-mono text-[10px] font-medium text-muted tabular-nums">
                                    {dur}h
                                  </span>
                                )}
                              </div>
                              {!isCompact && (
                                <p className="mt-1 truncate text-[11px] leading-snug text-text-secondary">
                                  {block.title}
                                </p>
                              )}
                            </div>

                            <div className="flex items-center justify-between gap-1.5">
                              <span className="whitespace-nowrap font-mono text-[10px] text-muted tabular-nums group-hover:text-ink">
                                {isCompact
                                  ? fmtTinyRange(block.startHour, block.endHour)
                                  : `${fmtCompact24(block.startHour)}–${fmtCompact24(block.endHour)}`}
                              </span>
                              {isNow && (
                                <span className="shrink-0 font-mono text-[9.5px] font-semibold uppercase tracking-wide text-mint">
                                  Now
                                </span>
                              )}
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {/* Connected Unclipped Live Current-Time Playhead */}
                    <div
                      aria-hidden="true"
                      style={{ left: `${nowPct}%` }}
                      className="pointer-events-none absolute inset-y-0 z-30 flex -translate-x-1/2 flex-col items-center"
                    >
                      <span
                        className="whitespace-nowrap rounded-md border border-brand/45 bg-panel px-1.5 py-0.5 font-mono text-[10px] font-semibold leading-none text-brand shadow-sm tabular-nums"
                      >
                        {fmtClock(now)}
                      </span>
                      <span className="h-1 w-[1.5px] bg-brand" />
                      <span className="size-2 shrink-0 rounded-full bg-brand ring-2 ring-canvas" />
                      <span className="w-[1.5px] flex-1 bg-brand/75" />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Selected Block Inspector Strip */}
            {selected ? (
              <m.div
                key={selected.id}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.16, ease: SMOOTH_EASE }}
                className="flex flex-col gap-3 rounded-2xl border border-line bg-subtle/45 p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <span
                    aria-hidden="true"
                    className={`mt-0.5 h-11 w-1 shrink-0 rounded-full ${ACCENT_META[selected.accent].stripe}`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                      <span className="font-display font-bold text-ink">{selected.role}</span>
                      <span aria-hidden="true" className="text-muted">·</span>
                      <span className={`font-mono font-semibold tabular-nums ${ACCENT_META[selected.accent].text}`}>
                        {fmtHour(selected.startHour)} – {fmtHour(selected.endHour)}
                      </span>
                      <span className="font-mono text-[11px] text-muted tabular-nums">
                        ({Math.max(1, selected.endHour - selected.startHour)}h)
                      </span>
                      <span className="inline-flex items-center gap-1 text-[11px] text-muted">
                        <Eye className="size-3" /> {selected.visibility}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-semibold text-ink">{selected.title}</p>
                    {selected.description && (
                      <p className="mt-0.5 text-xs leading-relaxed text-muted">{selected.description}</p>
                    )}
                  </div>
                </div>

                {isViewer && (
                  <div className="flex shrink-0 items-center gap-2 sm:pl-4">
                    <button
                      type="button"
                      onClick={() => openEdit(selected)}
                      className="inline-flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-xl border border-line bg-canvas px-3 text-xs font-medium text-ink transition-colors hover:border-line-strong sm:flex-none"
                    >
                      <Pencil className="size-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove ${selected.title}`}
                      onClick={() => removeBlock(selected.id)}
                      className="grid size-9 shrink-0 place-items-center rounded-xl border border-line bg-canvas text-muted transition-colors hover:border-danger/40 hover:text-danger"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </div>
                )}
              </m.div>
            ) : (
              <p className="rounded-2xl border border-dashed border-line p-5 text-center text-xs text-muted">
                No daily rhythm blocks yet. Add a window so teammates know your best overlap hours.
              </p>
            )}
          </m.div>
        )}

        {view === 'agenda' && (
          /* Cron-style Vertical Agenda with Interleaved Open Focus Gaps */
          <m.div
            key="agenda"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: SMOOTH_EASE }}
            className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-canvas/45"
          >
            {agendaItems.length === 0 ? (
              <p className="p-6 text-center text-xs text-muted">No blocks scheduled.</p>
            ) : (
              agendaItems.map((item) => {
                if (item.kind === 'gap') {
                  const g = item.gap;
                  return (
                    <div
                      key={item.key}
                      className="flex flex-wrap items-center justify-between gap-2 bg-canvas/20 px-4 py-2.5"
                    >
                      <div className="flex items-center gap-3">
                        <span className="w-[74px] shrink-0 font-mono text-[11px] text-muted/80 tabular-nums">
                          {fmtCompact24(g.startHour)}–{fmtCompact24(g.endHour)}
                        </span>
                        <span className="h-5 w-px border-l border-dashed border-line-strong" aria-hidden="true" />
                        <span className="text-xs text-muted">
                          Open window · <span className="font-mono text-ink/75 tabular-nums">{g.duration}h</span> free
                        </span>
                      </div>
                      {isViewer && (
                        <button
                          type="button"
                          onClick={() => openAdd(g.startHour, g.endHour)}
                          className="inline-flex min-h-8 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-brand transition-colors hover:bg-action/10"
                        >
                          <Plus className="size-3.5" /> Schedule
                        </button>
                      )}
                    </div>
                  );
                }

                const block = item.block;
                const meta = ACCENT_META[block.accent];
                const dur = Math.max(1, block.endHour - block.startHour);
                const isNow = activeBlock?.id === block.id;
                return (
                  <div
                    key={item.key}
                    className={`flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-subtle/40 ${
                      isNow ? 'bg-action/[0.06]' : ''
                    }`}
                  >
                    <div className="w-[74px] shrink-0 font-mono text-xs tabular-nums">
                      <p className="font-semibold text-ink">{fmtCompact24(block.startHour)}</p>
                      <p className="text-[11px] text-muted">
                        {fmtCompact24(block.endHour)} · {dur}h
                      </p>
                    </div>
                    <span className={`h-9 w-1 shrink-0 rounded-full ${meta.stripe}`} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <p className="truncate font-display text-sm font-bold text-ink">
                          {block.title}
                        </p>
                        {isNow && (
                          <span className="font-mono text-[10px] font-semibold uppercase tracking-wide text-mint">
                            Now
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-xs text-muted">
                        <span className={meta.text}>{block.role}</span> · {block.visibility}
                        {block.description ? ` · ${block.description}` : ''}
                      </p>
                    </div>
                    {isViewer && (
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          aria-label={`Edit ${block.title}`}
                          onClick={() => openEdit(block)}
                          className="grid size-9 place-items-center rounded-xl text-muted transition-colors hover:bg-subtle hover:text-ink"
                        >
                          <Pencil className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${block.title}`}
                          onClick={() => removeBlock(block.id)}
                          className="grid size-9 place-items-center rounded-xl text-muted transition-colors hover:bg-subtle hover:text-danger"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </m.div>
        )}

        {view === 'split' && (
          /* Visual 24h Allocation Breakdown + Overlap Windows */
          <m.div
            key="split"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.18, ease: SMOOTH_EASE }}
            className="grid gap-4 lg:grid-cols-[1.3fr_1fr]"
          >
            <div className="space-y-3 rounded-2xl border border-line bg-canvas/55 p-4">
              <div className="flex items-center justify-between">
                <p className="font-display text-sm font-bold text-ink">24h Time Allocation</p>
                <span className="font-mono text-[11px] text-muted tabular-nums">
                  {roleBreakdown.length} roles · {freeHours}h open
                </span>
              </div>
              <div className="space-y-3">
                {roleBreakdown.map((item, idx) => {
                  const pct = Math.min(100, Math.round((item.hours / 24) * 100));
                  const meta = ACCENT_META[item.accent];
                  return (
                    <div key={item.role} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="inline-flex items-center gap-2 font-medium text-ink">
                          <span className={`size-2 rounded-full ${meta.dot}`} />
                          {item.role}
                        </span>
                        <span className="font-mono text-muted tabular-nums">
                          <strong className="text-ink">{item.hours}h</strong> · {pct}%
                        </span>
                      </div>
                      <AnimatedBar
                        pct={pct}
                        colorClass={meta.stripe}
                        heightClass="h-2"
                        delay={idx * 0.05}
                        label={`${item.role} hours`}
                      />
                    </div>
                  );
                })}
                <div className="space-y-1.5 border-t border-line/70 pt-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-2 font-medium text-muted">
                      <span className="size-2 rounded-full border border-dashed border-muted" />
                      Open / Rest & Overlap
                    </span>
                    <span className="font-mono text-mint tabular-nums">
                      <strong>{freeHours}h</strong> · {Math.round((freeHours / 24) * 100)}%
                    </span>
                  </div>
                  <AnimatedBar
                    pct={Math.round((freeHours / 24) * 100)}
                    colorClass="bg-mint/45"
                    heightClass="h-2"
                    delay={0.18}
                    label="Open focus hours"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-3 rounded-2xl border border-line bg-canvas/55 p-4">
              <div>
                <p className="font-display text-sm font-bold text-ink">Best Open Windows</p>
                <p className="text-xs text-muted">Unscheduled blocks ideal for pairing or calls.</p>
              </div>
              {gaps.filter((g) => g.duration >= 2).length === 0 ? (
                <p className="text-xs text-muted">No open windows ≥ 2h today.</p>
              ) : (
                <div className="space-y-2">
                  {gaps
                    .filter((g) => g.duration >= 2)
                    .sort((a, b) => b.duration - a.duration)
                    .slice(0, 4)
                    .map((g) => (
                      <div
                        key={g.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-line bg-subtle/40 px-3 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="font-mono text-xs font-semibold text-ink tabular-nums">
                            {fmtHour(g.startHour)} – {fmtHour(g.endHour)}
                          </p>
                          <p className="text-[11px] text-mint tabular-nums">{g.duration} hours free</p>
                        </div>
                        {isViewer && (
                          <button
                            type="button"
                            onClick={() => openAdd(g.startHour, g.endHour)}
                            className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-line bg-canvas px-2.5 text-xs font-medium text-ink transition-colors hover:border-brand/50 hover:text-brand"
                          >
                            <Plus className="size-3.5" /> Fill
                          </button>
                        )}
                      </div>
                    ))}
                </div>
              )}
            </div>
          </m.div>
        )}
      </AnimatePresence>

      {/* Inline Add / Edit Drawer with Overlap-Aware Live Track & Zero Native Select */}
      <AnimatePresence initial={false}>
        {editorMode !== 'closed' && isViewer && (
          <m.form
            onSubmit={submitDraft}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.22, ease: SMOOTH_EASE }}
            className="overflow-hidden"
          >
            <div className="space-y-4 rounded-2xl border border-line-strong/55 bg-canvas/90 p-4 sm:p-5">
              <div className="flex items-center justify-between">
                <p className="inline-flex items-center gap-1.5 font-display text-sm font-bold text-ink">
                  <Sparkles className="size-4 text-brand" />
                  {editorMode === 'edit' ? 'Edit rhythm block' : 'Add rhythm block'}
                </p>
                <button
                  type="button"
                  aria-label="Cancel editor"
                  onClick={() => setEditorMode('closed')}
                  className="grid size-8 place-items-center rounded-lg text-muted hover:bg-subtle hover:text-ink"
                >
                  <X className="size-4" />
                </button>
              </div>

              {/* Overlap-Aware Live Preview Track */}
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-muted tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <Clock className="size-3" /> Preview against your day
                  </span>
                  <span className="font-semibold text-ink">
                    {fmtHour(draft.startHour)} – {fmtHour(draft.endHour)} ({Math.max(1, draft.endHour - draft.startHour)}h)
                  </span>
                </div>
                <div className="relative h-4 overflow-hidden rounded-full bg-subtle">
                  {blocks
                    .filter((b) => b.id !== draft.id)
                    .map((b) => (
                      <span
                        key={b.id}
                        aria-hidden="true"
                        style={{
                          left: `${(b.startHour / 24) * 100}%`,
                          width: `${Math.max(2, ((b.endHour - b.startHour) / 24) * 100)}%`,
                        }}
                        className="absolute inset-y-0.5 rounded-full bg-white/15"
                      />
                    ))}
                  <div
                    style={{ left: `${previewLeft}%`, width: `${previewWidth}%` }}
                    className={`absolute inset-y-0 rounded-full transition-all duration-150 ${ACCENT_META[draft.accent].stripe}`}
                  />
                </div>
                {overlappingBlocks.length > 0 && (
                  <p className="inline-flex items-center gap-1.5 text-[11px] text-warning">
                    <AlertTriangle className="size-3.5 shrink-0" />
                    Overlaps {overlappingBlocks.map((b) => `${b.role} (${fmtCompact24(b.startHour)}–${fmtCompact24(b.endHour)})`).join(', ')}
                  </p>
                )}
              </div>

              {/* Role Preset Chips */}
              <div className="flex flex-wrap gap-1.5">
                {ROLE_PRESETS.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setDraft((d) => ({ ...d, role: r }))}
                    className={`min-h-8 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                      draft.role === r
                        ? 'border-action/55 bg-action/15 text-brand'
                        : 'border-line bg-panel text-muted hover:text-ink'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  required
                  placeholder="Block title (e.g. Deep Systems Coding)"
                  value={draft.title}
                  onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
                  className={inputCls}
                />
                <input
                  type="text"
                  placeholder="Short note (optional)"
                  value={draft.description}
                  onChange={(e) => setDraft((d) => ({ ...d, description: e.target.value }))}
                  className={inputCls}
                />
              </div>

              {/* Touch-Friendly Start / End Steppers + Sliders */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5 text-xs text-muted">
                  <div className="flex items-center justify-between">
                    <span>Start hour</span>
                    <div className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                      <button
                        type="button"
                        aria-label="Decrease start hour"
                        onClick={() =>
                          setDraft((d) => ({ ...d, startHour: Math.max(0, d.startHour - 1) }))
                        }
                        className="grid size-6 place-items-center rounded-md border border-line bg-panel text-ink hover:bg-subtle"
                      >
                        <Minus className="size-3" />
                      </button>
                      <span className="w-11 text-center font-semibold text-ink">
                        {fmtCompact24(draft.startHour)}
                      </span>
                      <button
                        type="button"
                        aria-label="Increase start hour"
                        onClick={() =>
                          setDraft((d) => {
                            const s = Math.min(23, d.startHour + 1);
                            return { ...d, startHour: s, endHour: Math.max(s + 1, d.endHour) };
                          })
                        }
                        className="grid size-6 place-items-center rounded-md border border-line bg-panel text-ink hover:bg-subtle"
                      >
                        <Plus className="size-3" />
                      </button>
                    </div>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={23}
                    value={draft.startHour}
                    onChange={(e) => {
                      const s = Number(e.target.value);
                      setDraft((d) => ({ ...d, startHour: s, endHour: Math.max(s + 1, d.endHour) }));
                    }}
                    className="w-full accent-[var(--xyero-accent-fill-btn)]"
                  />
                </div>

                <div className="space-y-1.5 text-xs text-muted">
                  <div className="flex items-center justify-between">
                    <span>End hour</span>
                    <div className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                      <button
                        type="button"
                        aria-label="Decrease end hour"
                        onClick={() =>
                          setDraft((d) => {
                            const en = Math.max(1, d.endHour - 1);
                            return { ...d, endHour: en, startHour: Math.min(d.startHour, en - 1) };
                          })
                        }
                        className="grid size-6 place-items-center rounded-md border border-line bg-panel text-ink hover:bg-subtle"
                      >
                        <Minus className="size-3" />
                      </button>
                      <span className="w-11 text-center font-semibold text-ink">
                        {fmtCompact24(draft.endHour)}
                      </span>
                      <button
                        type="button"
                        aria-label="Increase end hour"
                        onClick={() =>
                          setDraft((d) => ({ ...d, endHour: Math.min(24, d.endHour + 1) }))
                        }
                        className="grid size-6 place-items-center rounded-md border border-line bg-panel text-ink hover:bg-subtle"
                      >
                        <Plus className="size-3" />
                      </button>
                    </div>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={24}
                    value={draft.endHour}
                    onChange={(e) => {
                      const en = Number(e.target.value);
                      setDraft((d) => ({ ...d, endHour: en, startHour: Math.min(d.startHour, en - 1) }));
                    }}
                    className="w-full accent-[var(--xyero-accent-fill-btn)]"
                  />
                </div>
              </div>

              {/* Color Swatches + Segmented Visibility (Zero Native Select) + Submit */}
              <div className="flex flex-col gap-3 border-t border-line/70 pt-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-1.5" role="group" aria-label="Block color">
                    {(['brand', 'mint', 'warning', 'rose'] as const).map((a) => (
                      <button
                        key={a}
                        type="button"
                        aria-label={`Color ${ACCENT_META[a].label}`}
                        onClick={() => setDraft((d) => ({ ...d, accent: a }))}
                        className={`size-6 rounded-full border-2 transition-transform hover:scale-110 ${
                          draft.accent === a ? 'border-ink scale-110' : 'border-transparent opacity-70'
                        }`}
                        style={{ backgroundColor: ACCENT_META[a].swatch }}
                      />
                    ))}
                  </div>

                  <div
                    role="group"
                    aria-label="Block visibility"
                    className="inline-flex items-center rounded-xl border border-line bg-panel p-0.5"
                  >
                    {VISIBILITY_OPTS.map((v) => {
                      const active = draft.visibility === v.value;
                      return (
                        <button
                          key={v.value}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setDraft((d) => ({ ...d, visibility: v.value }))}
                          className={`min-h-8 rounded-lg px-2.5 text-[11px] font-semibold transition-colors ${
                            active
                              ? 'bg-subtle text-ink ring-1 ring-line-strong/60'
                              : 'text-muted hover:text-ink'
                          }`}
                        >
                          {v.short}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2">
                  <ActionButton size="sm" variant="ghost" onClick={() => setEditorMode('closed')}>
                    Cancel
                  </ActionButton>
                  <ActionButton type="submit" size="sm" variant="primary">
                    {editorMode === 'edit' ? 'Save changes' : 'Add to rhythm'}
                  </ActionButton>
                </div>
              </div>
            </div>
          </m.form>
        )}
      </AnimatePresence>
    </section>
  );
}
