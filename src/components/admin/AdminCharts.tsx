import { useMemo, useState } from 'react';
import type {
  HourlyPoint,
  MonthlyCohortRow,
  RetentionPoint,
  TrendPoint,
} from '../../lib/adminAnalytics';
import { formatCompact, formatSignedPct } from '../../lib/adminAnalytics';

export type GrowthChartMode = 'hike' | 'tau_taum' | 'dau_wau';

function buildSmoothPath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i === 0 ? i : i - 1];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2 < points.length ? i + 2 : i + 1];
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

export function SparklineMini({
  values,
  color = 'var(--action)',
  height = 28,
}: {
  values: number[];
  color?: string;
  height?: number;
}) {
  const width = 96;
  const max = Math.max(1, ...values);
  const min = Math.min(...values);
  const span = Math.max(1, max - min);
  const pts = values.map((v, i) => ({
    x: (i / Math.max(1, values.length - 1)) * (width - 4) + 2,
    y: height - 4 - ((v - min) / span) * (height - 8),
  }));
  const d = buildSmoothPath(pts);
  const last = pts[pts.length - 1];
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="h-7 w-24 shrink-0 overflow-visible"
      aria-hidden="true"
    >
      <path d={d} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" />
      {last && <circle cx={last.x} cy={last.y} r="3" fill={color} />}
    </svg>
  );
}

export function ActiveGrowthChart({
  data,
  mode,
}: {
  data: TrendPoint[];
  mode: GrowthChartMode;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const W = 760;
  const H = 268;
  const pad = { top: 20, right: 20, bottom: 32, left: 48 };
  const innerW = W - pad.left - pad.right;
  const innerH = H - pad.top - pad.bottom;

  const series = useMemo(() => {
    if (mode === 'hike') {
      return [
        { key: 'newUsers' as const, label: 'New users', color: '#818CF8', fill: true },
        { key: 'churned' as const, label: 'Restricted / churn', color: '#FB7185', fill: false },
      ];
    }
    if (mode === 'tau_taum') {
      return [
        { key: 'taum' as const, label: 'TAUM (Monthly active)', color: '#818CF8', fill: true },
        { key: 'tau' as const, label: 'TAU (Active builders)', color: '#34D399', fill: false },
      ];
    }
    return [
      { key: 'wau' as const, label: 'WAU (Weekly)', color: '#38BDF8', fill: true },
      { key: 'dau' as const, label: 'DAU (Daily)', color: '#34D399', fill: false },
    ];
  }, [mode]);

  const maxVal = useMemo(() => {
    let m = 10;
    for (const pt of data) {
      for (const s of series) {
        m = Math.max(m, pt[s.key]);
      }
    }
    return m * 1.12;
  }, [data, series]);

  const xOf = (i: number) =>
    pad.left + (i / Math.max(1, data.length - 1)) * innerW;
  const yOf = (v: number) =>
    pad.top + innerH - (Math.max(0, v) / maxVal) * innerH;

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => ({
    val: Math.round(maxVal * t),
    y: yOf(maxVal * t),
  }));

  const labelStep = Math.max(1, Math.ceil(data.length / 7));
  const activeIdx = hoverIdx !== null && data[hoverIdx] ? hoverIdx : data.length - 1;
  const activePoint = data[activeIdx];
  const gradId = `xy-growth-grad-${mode}`;

  return (
    <div className="space-y-3">
      {/* Live legend & readout */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-4">
          {series.map((s) => (
            <span key={s.key} className="inline-flex items-center gap-2 text-muted">
              <span
                className="inline-block h-2 w-2 rounded-full"
                style={{ backgroundColor: s.color }}
                aria-hidden="true"
              />
              <span>{s.label}</span>
              <span className="font-mono font-semibold text-ink tabular-nums">
                {activePoint ? formatCompact(activePoint[s.key]) : '—'}
              </span>
            </span>
          ))}
        </div>
        {activePoint && (
          <span className="font-mono text-[11px] text-muted tabular-nums">
            {activePoint.fullLabel}
            {mode === 'hike' && (
              <span className={activePoint.hikePct >= 0 ? 'ml-2 text-mint' : 'ml-2 text-danger'}>
                {formatSignedPct(activePoint.hikePct)} vs avg
              </span>
            )}
          </span>
        )}
      </div>

      {/* SVG Canvas */}
      <div className="relative w-full">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-[230px] w-full select-none sm:h-[268px]"
          role="img"
          aria-label="Active users and growth trend chart"
          onPointerLeave={() => setHoverIdx(null)}
        >
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={series[0].color} stopOpacity="0.28" />
              <stop offset="100%" stopColor={series[0].color} stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {/* Gridlines & Y-axis labels */}
          {yTicks.map((t) => (
            <g key={t.val}>
              <line
                x1={pad.left}
                x2={W - pad.right}
                y1={t.y}
                y2={t.y}
                stroke="currentColor"
                strokeOpacity="0.08"
                strokeDasharray={t.val === 0 ? undefined : '3 4'}
              />
              <text
                x={pad.left - 10}
                y={t.y + 4}
                textAnchor="end"
                fill="currentColor"
                opacity="0.48"
                fontSize="11"
                fontFamily="var(--font-mono, monospace)"
              >
                {formatCompact(t.val)}
              </text>
            </g>
          ))}

          {/* X-axis labels */}
          {data.map((pt, i) => {
            if (i % labelStep !== 0 && i !== data.length - 1) return null;
            return (
              <text
                key={pt.key}
                x={xOf(i)}
                y={H - 8}
                textAnchor={i === 0 ? 'start' : i === data.length - 1 ? 'end' : 'middle'}
                fill="currentColor"
                opacity="0.5"
                fontSize="11"
                fontFamily="var(--font-mono, monospace)"
              >
                {pt.label}
              </text>
            );
          })}

          {/* Hover vertical guideline */}
          {activePoint && (
            <line
              x1={xOf(activeIdx)}
              x2={xOf(activeIdx)}
              y1={pad.top}
              y2={pad.top + innerH}
              stroke="currentColor"
              strokeOpacity="0.16"
              strokeDasharray="2 3"
            />
          )}

          {/* Area & Line paths */}
          {series.map((s) => {
            const pts = data.map((pt, i) => ({ x: xOf(i), y: yOf(pt[s.key]) }));
            const linePath = buildSmoothPath(pts);
            const first = pts[0];
            const last = pts[pts.length - 1];
            const areaPath = `${linePath} L ${last.x.toFixed(1)} ${(pad.top + innerH).toFixed(1)} L ${first.x.toFixed(1)} ${(pad.top + innerH).toFixed(1)} Z`;
            const dot = pts[activeIdx];
            return (
              <g key={s.key}>
                {s.fill && <path d={areaPath} fill={`url(#${gradId})`} />}
                <path
                  d={linePath}
                  fill="none"
                  stroke={s.color}
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {dot && (
                  <>
                    <circle cx={dot.x} cy={dot.y} r="6.5" fill={s.color} fillOpacity="0.18" />
                    <circle cx={dot.x} cy={dot.y} r="3.5" fill={s.color} />
                  </>
                )}
              </g>
            );
          })}

          {/* Invisible hit columns for crisp hover/tap scrub */}
          {data.map((pt, i) => {
            const colW = innerW / Math.max(1, data.length - 1);
            const x = i === 0 ? pad.left : xOf(i) - colW / 2;
            const w = i === 0 || i === data.length - 1 ? colW / 2 : colW;
            return (
              <rect
                key={`hit-${pt.key}`}
                x={Math.max(pad.left, x)}
                y={pad.top}
                width={Math.max(8, w)}
                height={innerH}
                fill="transparent"
                onPointerEnter={() => setHoverIdx(i)}
                onPointerDown={() => setHoverIdx(i)}
                className="cursor-crosshair"
              />
            );
          })}
        </svg>
      </div>
    </div>
  );
}

export function HourlyHikeChart({ data }: { data: HourlyPoint[] }) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const maxActive = Math.max(1, ...data.map((d) => d.active));
  const peakIdx = Math.max(0, data.findIndex((d) => d.isPeak));
  const active = data[hoverIdx ?? peakIdx] ?? data[0];

  return (
    <div className="space-y-4">
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="font-mono text-muted tabular-nums">
          {active?.label} · <strong className="font-semibold text-ink">{active?.signups} new</strong>
          {' · '}
          <span>{formatCompact(active?.active ?? 0)} active</span>
        </span>
        {active?.isPeak && (
          <span className="font-mono text-[11px] font-semibold text-mint">Peak hour</span>
        )}
      </div>

      <div
        className="flex h-36 items-end gap-1 pt-2 sm:gap-1.5"
        role="img"
        aria-label="Hourly user hike today"
        onPointerLeave={() => setHoverIdx(null)}
      >
        {data.map((pt, i) => {
          const pct = Math.max(10, (pt.active / maxActive) * 100);
          const isSelected = (hoverIdx ?? peakIdx) === i;
          return (
            <button
              key={pt.hour}
              type="button"
              onPointerEnter={() => setHoverIdx(i)}
              onFocus={() => setHoverIdx(i)}
              aria-label={`${pt.label}: ${pt.signups} new signups, ${pt.active} active`}
              className="group flex h-full flex-1 flex-col items-center justify-end gap-1.5 focus:outline-none"
            >
              <span
                style={{ height: `${pct}%` }}
                className={`w-full rounded-t-[4px] transition-all duration-150 ${
                  pt.isPeak
                    ? 'bg-mint'
                    : isSelected
                    ? 'bg-action'
                    : 'bg-action/30 group-hover:bg-action/65'
                }`}
              />
            </button>
          );
        })}
      </div>

      <div className="flex items-center justify-between font-mono text-[10px] text-muted tabular-nums">
        <span>00:00</span>
        <span>06:00</span>
        <span>12:00</span>
        <span>18:00</span>
        <span>23:00</span>
      </div>
    </div>
  );
}

export function MonthlyTaumChart({ rows }: { rows: MonthlyCohortRow[] }) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const maxTaum = Math.max(1, ...rows.map((r) => r.taum));
  const active = rows[hoverIdx ?? rows.length - 1];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
        <div>
          <span className="font-mono font-semibold text-ink tabular-nums">
            {active?.month}
          </span>
          <span className="mx-2 text-muted">·</span>
          <span className="font-mono text-ink tabular-nums">
            {formatCompact(active?.taum ?? 0)} TAUM
          </span>
          <span className="mx-2 text-muted">·</span>
          <span className="font-mono text-muted tabular-nums">
            +{formatCompact(active?.newUsers ?? 0)} joined
          </span>
        </div>
        <span
          className={`font-mono text-[11px] font-semibold tabular-nums ${
            (active?.momPct ?? 0) >= 0 ? 'text-mint' : 'text-danger'
          }`}
        >
          {formatSignedPct(active?.momPct ?? 0)} MoM · {active?.retentionPct}% retained
        </span>
      </div>

      <div
        className="flex h-40 items-end gap-1.5 pt-2 sm:gap-2"
        role="img"
        aria-label="12-month Total Active Users Monthly chart"
        onPointerLeave={() => setHoverIdx(null)}
      >
        {rows.map((row, idx) => {
          const pct = Math.max(14, (row.taum / maxTaum) * 100);
          const isSelected = (hoverIdx ?? rows.length - 1) === idx;
          return (
            <button
              key={row.month}
              type="button"
              onPointerEnter={() => setHoverIdx(idx)}
              onFocus={() => setHoverIdx(idx)}
              aria-label={`${row.month}: ${row.taum} TAUM, ${formatSignedPct(row.momPct)} MoM`}
              className="group flex h-full flex-1 flex-col items-center justify-end gap-2 focus:outline-none"
            >
              <span
                style={{ height: `${pct}%` }}
                className={`w-full rounded-t-md transition-all duration-150 ${
                  row.isCurrent
                    ? 'bg-action'
                    : isSelected
                    ? 'bg-action/80'
                    : 'bg-action/32 group-hover:bg-action/65'
                }`}
              />
              <span className="font-mono text-[10px] text-muted tabular-nums">
                {row.month.split(' ')[0]}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function RetentionCurveChart({ points }: { points: RetentionPoint[] }) {
  const W = 420;
  const H = 176;
  const pad = { top: 14, right: 16, bottom: 26, left: 36 };
  const innerW = W - pad.left - pad.right;
  const innerH = H - pad.top - pad.bottom;

  const xOf = (i: number) => pad.left + (i / Math.max(1, points.length - 1)) * innerW;
  const yOf = (pct: number) => pad.top + innerH - (pct / 100) * innerH;

  const actualPath = buildSmoothPath(points.map((p, i) => ({ x: xOf(i), y: yOf(p.pct) })));
  const benchPath = buildSmoothPath(points.map((p, i) => ({ x: xOf(i), y: yOf(p.benchmarkPct) })));

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-4 text-xs text-muted">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-mint" /> XYERO cohort
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-3 bg-muted/70" /> Industry avg
        </span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-44 w-full" role="img" aria-label="User retention curve">
        {[0, 25, 50, 75, 100].map((tick) => (
          <g key={tick}>
            <line
              x1={pad.left}
              x2={W - pad.right}
              y1={yOf(tick)}
              y2={yOf(tick)}
              stroke="currentColor"
              strokeOpacity="0.08"
              strokeDasharray={tick === 0 ? undefined : '2 4'}
            />
            <text
              x={pad.left - 8}
              y={yOf(tick) + 4}
              textAnchor="end"
              fill="currentColor"
              opacity="0.48"
              fontSize="10"
              fontFamily="var(--font-mono, monospace)"
            >
              {tick}%
            </text>
          </g>
        ))}

        <path d={benchPath} fill="none" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.6" strokeDasharray="4 4" />
        <path d={actualPath} fill="none" stroke="#34D399" strokeWidth="2.4" strokeLinecap="round" />

        {points.map((pt, i) => (
          <g key={pt.label}>
            <circle cx={xOf(i)} cy={yOf(pt.pct)} r="3.2" fill="#34D399" />
            <text
              x={xOf(i)}
              y={H - 8}
              textAnchor="middle"
              fill="currentColor"
              opacity="0.52"
              fontSize="10"
              fontFamily="var(--font-mono, monospace)"
            >
              {pt.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}
