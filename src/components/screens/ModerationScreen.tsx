import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Scale,
  Search,
  Shield,
  ShieldAlert,
  ShieldBan,
  ShieldCheck,
  X,
} from 'lucide-react';
import type {
  ModerationAction,
  ModerationAuditEntry,
  ModerationItem,
  ModerationStatus,
  Post,
  ReportPriority,
} from '../../types';
import { ActionButton } from '../LiquidUI';
import { projectPath } from '../../lib/router';

interface ModerationScreenProps {
  queue: ModerationItem[];
  auditLog: ModerationAuditEntry[];
  posts?: Post[];
  onTakeAction: (itemId: string, action: ModerationAction, note: string) => void;
  onEscalatePriority?: (itemId: string, next: ReportPriority) => void;
  onToggleSgiFlag?: (itemId: string) => void;
  onNavigate: (path: string) => void;
  embedded?: boolean;
  initialTab?: 'queue' | 'audit';
}

const PRIORITY_META: Record<
  ReportPriority,
  { label: string; windowLabel: string; totalMs: number; tone: string; clause: string }
> = {
  nudity_impersonation: {
    label: 'Urgent',
    windowLabel: '2h SLA',
    totalMs: 2 * 3600_000,
    tone: 'text-danger',
    clause: 'IT Rules 2026 §3(2)(b) — Non-consensual / Severe Harm',
  },
  legal_order: {
    label: 'Legal',
    windowLabel: '3h SLA',
    totalMs: 3 * 3600_000,
    tone: 'text-warning',
    clause: 'IT Rules 2026 §3(1)(d) — Legal / Court Order & Impersonation',
  },
  sgi_takedown: {
    label: 'SGI / AI',
    windowLabel: '36h SLA',
    totalMs: 36 * 3600_000,
    tone: 'text-brand',
    clause: 'AI & SGI Policy §2 — Mandatory Synthetic Media Disclosure',
  },
  standard: {
    label: 'Standard',
    windowLabel: '7d SLA',
    totalMs: 7 * 24 * 3600_000,
    tone: 'text-muted',
    clause: 'Community Guidelines §4 — Conduct & Integrity Review',
  },
};

const DECISION_TEMPLATES = [
  'Confirmed policy breach — action applied and audit note logged.',
  'Missing SGI disclosure label — notified author under 36h SLA.',
  'Insufficient evidence after manual review — dismissed.',
  'Escalated to designated Grievance Officer for legal review.',
  'Author corrected violation — content restored in good standing.',
];

const LOW_IMPACT_ACTIONS: Array<{ action: ModerationAction; label: string; desc: string }> = [
  { action: 'hide', label: 'Hide', desc: 'De-list from feeds while under review' },
  { action: 'warn', label: 'Warn', desc: 'Send formal policy reminder to author' },
  { action: 'restore', label: 'Restore', desc: 'Return content to public visibility' },
  { action: 'dismiss', label: 'Dismiss', desc: 'Close report with no enforcement' },
];

const HIGH_IMPACT_ACTIONS: Array<{ action: ModerationAction; label: string; desc: string }> = [
  { action: 'remove', label: 'Remove', desc: 'Permanently take down target content' },
  { action: 'suspend', label: 'Suspend', desc: 'Temporarily lock account access' },
  { action: 'ban', label: 'Ban', desc: 'Permanently terminate account' },
];

const STATUS_OPTS: Array<{ id: 'all' | ModerationStatus; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'open', label: 'Open' },
  { id: 'actioned', label: 'Actioned' },
  { id: 'dismissed', label: 'Dismissed' },
  { id: 'restored', label: 'Restored' },
];

const PRIORITY_OPTS: Array<{ id: 'all' | ReportPriority; label: string }> = [
  { id: 'all', label: 'All priorities' },
  { id: 'nudity_impersonation', label: 'Urgent · 2h' },
  { id: 'legal_order', label: 'Legal · 3h' },
  { id: 'sgi_takedown', label: 'SGI · 36h' },
  { id: 'standard', label: 'Standard · 7d' },
];

const ENTITY_OPTS: Array<{ id: 'all' | ModerationItem['entityType']; label: string }> = [
  { id: 'all', label: 'All targets' },
  { id: 'listing', label: 'Listing' },
  { id: 'comment', label: 'Comment' },
  { id: 'profile', label: 'Profile' },
  { id: 'message', label: 'Message' },
];

function formatSla(
  item: ModerationItem,
  now: number
): { label: string; state: 'breached' | 'warn' | 'ok'; pctRemaining: number } {
  const diffMs = item.slaDueAt - now;
  const totalMs = Math.max(1, item.slaDueAt - item.createdAt || PRIORITY_META[item.priority].totalMs);
  const absMin = Math.floor(Math.abs(diffMs) / 60_000);
  const hrs = Math.floor(absMin / 60);
  const mins = absMin % 60;
  const stamp = hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;
  const pctRemaining = Math.max(0, Math.min(100, (diffMs / totalMs) * 100));
  if (diffMs < 0) return { label: `Breached ${stamp}`, state: 'breached', pctRemaining: 0 };
  if (diffMs < 2 * 3600_000) return { label: `${stamp} left`, state: 'warn', pctRemaining };
  return { label: `${stamp} left`, state: 'ok', pctRemaining };
}

function downloadCsv(filename: string, rows: string[][]) {
  const escaped = rows
    .map((cols) => cols.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
    .join('\n');
  const blob = new Blob([escaped], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function ModerationScreen({
  queue,
  auditLog,
  posts = [],
  onTakeAction,
  onEscalatePriority,
  onToggleSgiFlag,
  onNavigate,
  embedded = false,
  initialTab = 'queue',
}: ModerationScreenProps) {
  const [tab, setTab] = useState<'queue' | 'audit'>(initialTab);
  const [statusFilter, setStatusFilter] = useState<'all' | ModerationStatus>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | ReportPriority>('all');
  const [entityFilter, setEntityFilter] = useState<'all' | ModerationItem['entityType']>('all');
  const [search, setSearch] = useState('');
  const [auditActionFilter, setAuditActionFilter] = useState<'all' | ModerationAction>('all');
  const [auditSearch, setAuditSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(queue[0]?.id ?? null);
  const [note, setNote] = useState('');
  const [pendingDangerAction, setPendingDangerAction] = useState<ModerationAction | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(t);
  }, []);

  // Reset pending destructive confirmation when switching cases
  useEffect(() => {
    setPendingDangerAction(null);
  }, [selectedId]);

  const stats = useMemo(() => {
    const open = queue.filter((i) => i.status === 'open');
    const breached = open.filter((i) => i.slaDueAt < now).length;
    const atRisk = open.filter((i) => i.slaDueAt >= now && i.slaDueAt - now < 2 * 3600_000).length;
    const sgi = open.filter((i) => i.sgiFlag).length;
    const resolved = queue.filter((i) => i.status === 'actioned' || i.status === 'dismissed' || i.status === 'restored').length;
    return { open: open.length, breached, atRisk, sgi, resolved };
  }, [queue, now]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return queue
      .filter((i) => (statusFilter === 'all' ? true : i.status === statusFilter))
      .filter((i) => (priorityFilter === 'all' ? true : i.priority === priorityFilter))
      .filter((i) => (entityFilter === 'all' ? true : i.entityType === entityFilter))
      .filter((i) => {
        if (!q) return true;
        return (
          i.id.toLowerCase().includes(q) ||
          i.targetTitle.toLowerCase().includes(q) ||
          i.targetAuthor.toLowerCase().includes(q) ||
          i.reporterName.toLowerCase().includes(q) ||
          i.reasonCode.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        // Open items always first, then earliest SLA deadline
        if (a.status === 'open' && b.status !== 'open') return -1;
        if (a.status !== 'open' && b.status === 'open') return 1;
        return a.slaDueAt - b.slaDueAt;
      });
  }, [queue, statusFilter, priorityFilter, entityFilter, search]);

  const selected = useMemo(
    () => filtered.find((i) => i.id === selectedId) ?? filtered[0] ?? null,
    [filtered, selectedId]
  );

  const matchedPost = useMemo(() => {
    if (!selected || selected.entityType !== 'listing') return null;
    return posts.find((p) => p.id === selected.entityId) ?? null;
  }, [posts, selected]);

  const filteredAudit = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    return auditLog.filter((entry) => {
      if (auditActionFilter !== 'all' && entry.action !== auditActionFilter) return false;
      if (!q) return true;
      return (
        entry.queueId.toLowerCase().includes(q) ||
        entry.action.toLowerCase().includes(q) ||
        entry.actor.toLowerCase().includes(q) ||
        entry.note.toLowerCase().includes(q)
      );
    });
  }, [auditLog, auditActionFilter, auditSearch]);

  const commitAction = (action: ModerationAction, overrideNote?: string) => {
    if (!selected) return;
    const finalNote = (overrideNote ?? note).trim() || `Decision: ${action} (${PRIORITY_META[selected.priority].windowLabel})`;
    onTakeAction(selected.id, action, finalNote);
    setNote('');
    setPendingDangerAction(null);
  };

  const handleCopyId = async (id: string) => {
    try {
      await navigator.clipboard.writeText(id);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  const handleExportAudit = () => {
    const rows = [
      ['Audit ID', 'Case ID', 'Action', 'Actor', 'Note', 'Timestamp (ISO)'],
      ...filteredAudit.map((e) => [
        e.id,
        e.queueId,
        e.action,
        e.actor,
        e.note,
        new Date(e.at).toISOString(),
      ]),
    ];
    downloadCsv(`xyero-moderation-audit-${new Date().toISOString().slice(0, 10)}.csv`, rows);
  };

  return (
    <div className={embedded ? 'space-y-6 pb-8' : 'mx-auto max-w-[1140px] space-y-6 pb-12'}>
      {/* Console Header */}
      <div className="flex flex-col gap-4 border-b border-line pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <p className="font-mono text-[11px] font-medium text-brand">
            Trust &amp; Safety Operations · IT Rules 2026
          </p>
          {embedded ? (
            <h2 className="font-display text-xl font-bold tracking-tight text-ink sm:text-2xl">
              {tab === 'audit' ? 'Immutable Audit Log' : 'Moderation & Grievances'}
            </h2>
          ) : (
            <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-[28px]">
              Moderation Console
            </h1>
          )}
          <p className="text-sm text-muted">
            Review escalated reports, enforce policy SLAs, and maintain an immutable audit trail.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <ActionButton variant="secondary" size="sm" onClick={handleExportAudit}>
            <Download className="size-3.5" />
            <span>Export CSV</span>
          </ActionButton>
          <ActionButton
            variant="ghost"
            size="sm"
            onClick={() => onNavigate('/legal/grievance')}
          >
            <Scale className="size-3.5" />
            <span>SLA Policy</span>
            <ArrowUpRight className="size-3.5" />
          </ActionButton>
        </div>
      </div>

      {/* Single-Elevation Hairline KPI Strip */}
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-4">
        <MetricCell label="Open cases" value={stats.open} hint="Awaiting review" icon={Shield} />
        <MetricCell
          label="SLA breached"
          value={stats.breached}
          hint={stats.atRisk > 0 ? `${stats.atRisk} due < 2h` : 'Monitor closely'}
          icon={AlertTriangle}
          tone={stats.breached > 0 ? 'danger' : stats.atRisk > 0 ? 'warning' : 'mint'}
        />
        <MetricCell
          label="SGI / AI flags"
          value={stats.sgi}
          hint="36h review window"
          icon={ShieldAlert}
          tone={stats.sgi > 0 ? 'warning' : undefined}
        />
        <MetricCell
          label="Resolved"
          value={stats.resolved}
          hint={`${auditLog.length} logged actions`}
          icon={CheckCircle2}
          tone="mint"
        />
      </div>

      {/* Primary View Tabs + Filter Toolbar (Zero Native Selects) */}
      <div className="space-y-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div
            role="tablist"
            aria-label="Moderation sections"
            className="inline-flex w-fit items-center rounded-xl border border-line bg-canvas p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'queue'}
              onClick={() => setTab('queue')}
              className={`min-h-8 rounded-lg px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                tab === 'queue' ? 'bg-subtle text-ink shadow-sm' : 'text-muted hover:text-ink'
              }`}
            >
              Active Queue{' '}
              <span className="ml-1 font-mono text-[11px] text-muted tabular-nums">
                {queue.length}
              </span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'audit'}
              onClick={() => setTab('audit')}
              className={`min-h-8 rounded-lg px-3.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                tab === 'audit' ? 'bg-subtle text-ink shadow-sm' : 'text-muted hover:text-ink'
              }`}
            >
              Audit Log{' '}
              <span className="ml-1 font-mono text-[11px] text-muted tabular-nums">
                {auditLog.length}
              </span>
            </button>
          </div>

          {/* Search Field */}
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
            <input
              type="search"
              value={tab === 'queue' ? search : auditSearch}
              onChange={(e) => (tab === 'queue' ? setSearch(e.target.value) : setAuditSearch(e.target.value))}
              placeholder={
                tab === 'queue'
                  ? 'Search case ID, author, reason…'
                  : 'Filter log by ID, actor, note…'
              }
              className="h-9 w-full rounded-xl border border-line bg-canvas pl-8 pr-8 text-xs text-ink placeholder:text-muted/70 focus:border-brand focus:outline-none"
            />
            {(tab === 'queue' ? search : auditSearch) && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => (tab === 'queue' ? setSearch('') : setAuditSearch(''))}
                className="absolute right-2 top-1/2 grid size-5 -translate-y-1/2 place-items-center rounded text-muted hover:text-ink"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>
        </div>

        {tab === 'queue' ? (
          <div className="space-y-2">
            <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
              {/* Status Filter Segmented Controls */}
              <div className="no-scrollbar flex flex-nowrap items-center gap-1.5 overflow-x-auto sm:flex-wrap" role="group" aria-label="Filter by status">
                {STATUS_OPTS.map((opt) => {
                  const active = statusFilter === opt.id;
                  const count =
                    opt.id === 'all' ? queue.length : queue.filter((i) => i.status === opt.id).length;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setStatusFilter(opt.id)}
                      className={`min-h-8 shrink-0 rounded-lg border px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'border-brand/45 bg-action/12 text-brand'
                          : 'border-line bg-panel text-muted hover:border-line-strong hover:text-ink'
                      }`}
                    >
                      {opt.label}{' '}
                      <span className="ml-0.5 font-mono text-[10.5px] opacity-75 tabular-nums">
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Priority Filter Segmented Controls */}
              <div className="no-scrollbar flex flex-nowrap items-center gap-1.5 overflow-x-auto sm:flex-wrap" role="group" aria-label="Filter by priority">
                {PRIORITY_OPTS.map((opt) => {
                  const active = priorityFilter === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setPriorityFilter(opt.id)}
                      className={`min-h-8 shrink-0 rounded-lg border px-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'border-line-strong bg-subtle text-ink'
                          : 'border-transparent bg-transparent text-muted hover:bg-subtle/60 hover:text-ink'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Entity Type Filter */}
            <div className="no-scrollbar flex flex-nowrap items-center gap-1.5 overflow-x-auto border-t border-line/60 pt-2 sm:flex-wrap" role="group" aria-label="Filter by target type">
              <span className="mr-1 text-[11px] font-medium text-muted shrink-0">Target:</span>
              {ENTITY_OPTS.map((opt) => {
                const active = entityFilter === opt.id;
                const count =
                  opt.id === 'all' ? queue.length : queue.filter((i) => i.entityType === opt.id).length;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setEntityFilter(opt.id)}
                    className={`min-h-7 shrink-0 rounded-md px-2 text-[11px] font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-subtle text-ink'
                        : 'text-muted hover:bg-subtle/50 hover:text-ink'
                    }`}
                  >
                    {opt.label}
                    <span className="ml-1 font-mono text-[10px] opacity-70 tabular-nums">{count}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter audit log by action">
            {(['all', 'hide', 'warn', 'remove', 'suspend', 'ban', 'restore', 'dismiss'] as const).map(
              (act) => {
                const active = auditActionFilter === act;
                return (
                  <button
                    key={act}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setAuditActionFilter(act)}
                    className={`min-h-8 rounded-lg border px-2.5 text-xs font-medium capitalize transition-colors whitespace-nowrap ${
                      active
                        ? 'border-brand/45 bg-action/12 text-brand'
                        : 'border-line bg-panel text-muted hover:text-ink'
                    }`}
                  >
                    {act === 'all' ? 'All actions' : act}
                  </button>
                );
              }
            )}
          </div>
        )}
      </div>

      {/* Main Content Area */}
      {tab === 'queue' ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)]">
          {/* Case List */}
          <div className="overflow-hidden rounded-2xl border border-line bg-panel">
            <div className="flex items-center justify-between border-b border-line px-4 py-2.5 text-[11px] font-medium text-muted">
              <span>Sorted by status &amp; SLA deadline</span>
              <span className="font-mono tabular-nums">{filtered.length} shown</span>
            </div>

            {filtered.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 px-6 py-14 text-center">
                <ShieldCheck className="size-7 text-mint/80" />
                <p className="text-sm font-semibold text-ink">No matching cases</p>
                <p className="max-w-xs text-xs text-muted">
                  Clear your active filters or search term to inspect all reports in the queue.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter('all');
                    setPriorityFilter('all');
                    setEntityFilter('all');
                    setSearch('');
                  }}
                  className="mt-1 text-xs font-semibold text-brand hover:underline"
                >
                  Reset filters
                </button>
              </div>
            ) : (
              <ul className="divide-y divide-line">
                {filtered.map((item) => {
                  const sla = formatSla(item, now);
                  const meta = PRIORITY_META[item.priority];
                  const isSelected = selected?.id === item.id;
                  const statusTone =
                    item.status === 'open'
                      ? 'text-brand'
                      : item.status === 'actioned'
                      ? 'text-mint'
                      : item.status === 'restored'
                      ? 'text-accent-cyan'
                      : 'text-muted';

                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => setSelectedId(item.id)}
                        className={`flex w-full flex-col gap-2 px-4 py-3.5 text-left transition-colors ${
                          isSelected ? 'bg-subtle' : 'hover:bg-subtle/45'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="truncate font-mono text-muted tabular-nums">
                            {item.id} · <span className="capitalize">{item.entityType}</span> ·{' '}
                            <span className={`font-semibold capitalize ${statusTone}`}>{item.status}</span>
                          </span>
                          {item.status === 'open' ? (
                            <span
                              className={`inline-flex shrink-0 items-center gap-1 font-mono font-semibold tabular-nums ${
                                sla.state === 'breached'
                                  ? 'text-danger'
                                  : sla.state === 'warn'
                                  ? 'text-warning'
                                  : 'text-mint'
                              }`}
                            >
                              <Clock className="size-3" />
                              {sla.label}
                            </span>
                          ) : (
                            <span className="shrink-0 font-mono text-muted tabular-nums">
                              {new Date(item.createdAt).toLocaleDateString()}
                            </span>
                          )}
                        </div>

                        <div>
                          <p className="font-display text-sm font-semibold leading-snug text-ink">
                            {item.targetTitle}
                          </p>
                          <p className="mt-0.5 text-xs text-muted">
                            <span className={meta.tone}>{meta.label}</span>
                            <span aria-hidden="true"> · </span>
                            <span>{item.reasonCode}</span>
                            <span aria-hidden="true"> · </span>
                            <span>{item.targetAuthor}</span>
                            {item.sgiFlag && (
                              <>
                                <span aria-hidden="true"> · </span>
                                <span className="font-medium text-warning">SGI flag</span>
                              </>
                            )}
                          </p>
                        </div>

                        {item.status === 'open' && (
                          <div className="h-1 w-full overflow-hidden rounded-full bg-canvas">
                            <div
                              style={{ width: `${sla.state === 'breached' ? 100 : Math.max(6, 100 - sla.pctRemaining)}%` }}
                              className={`h-full rounded-full transition-all ${
                                sla.state === 'breached'
                                  ? 'bg-danger'
                                  : sla.state === 'warn'
                                  ? 'bg-warning'
                                  : 'bg-mint/70'
                              }`}
                            />
                          </div>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Case Inspector & Enforcement Desk */}
          <section className="h-fit space-y-5 rounded-2xl border border-line bg-panel p-5 sm:p-6">
            {selected ? (
              <>
                <header className="space-y-2 border-b border-line pb-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-mono text-[11px] text-muted tabular-nums">
                      <span className="font-semibold text-ink">{selected.id}</span>
                      <button
                        type="button"
                        onClick={() => void handleCopyId(selected.id)}
                        className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-muted hover:bg-subtle hover:text-ink"
                        title="Copy case ID"
                      >
                        {copiedId === selected.id ? (
                          <>
                            <Check className="size-3 text-mint" /> Copied
                          </>
                        ) : (
                          <>
                            <Copy className="size-3" /> Copy
                          </>
                        )}
                      </button>
                    </div>
                    <span className={`font-mono text-[11px] font-semibold ${PRIORITY_META[selected.priority].tone}`}>
                      {PRIORITY_META[selected.priority].label} · {PRIORITY_META[selected.priority].windowLabel}
                    </span>
                  </div>

                  <h2 className="font-display text-lg font-bold leading-snug text-ink">
                    {selected.targetTitle}
                  </h2>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                    <span>
                      Target: <strong className="font-medium text-ink">{selected.targetAuthor}</strong>
                      {' · '}Reported by <strong className="font-medium text-ink">{selected.reporterName}</strong>
                    </span>
                    {matchedPost && (
                      <button
                        type="button"
                        onClick={() => onNavigate(projectPath(matchedPost.projectPid))}
                        className="inline-flex items-center gap-1 font-medium text-brand hover:underline"
                      >
                        Inspect target <ExternalLink className="size-3" />
                      </button>
                    )}
                  </div>
                </header>

                {/* Evidence & Policy Mapping */}
                <div className="space-y-3 rounded-xl border border-line bg-canvas/75 p-4 text-xs">
                  <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <div>
                      <dt className="text-[11px] text-muted">Violation category</dt>
                      <dd className="mt-0.5 font-semibold text-ink">{selected.reasonCode}</dd>
                    </div>
                    <div>
                      <dt className="text-[11px] text-muted">Policy reference</dt>
                      <dd className="mt-0.5 font-medium text-ink">
                        {PRIORITY_META[selected.priority].clause}
                      </dd>
                    </div>
                  </dl>

                  <div className="border-t border-line pt-3">
                    <p className="text-[11px] font-medium text-muted">Captured snapshot</p>
                    <p className="mt-1 leading-relaxed text-text-secondary">{selected.targetExcerpt}</p>
                  </div>

                  {selected.details && (
                    <div className="border-t border-line pt-3">
                      <p className="text-[11px] font-medium text-muted">Reporter statement</p>
                      <p className="mt-1 leading-relaxed text-muted">“{selected.details}”</p>
                    </div>
                  )}
                </div>

                {/* SLA Escalation & SGI / AI Disclosure Controls */}
                {(onEscalatePriority || onToggleSgiFlag) && (
                  <div className="flex flex-col gap-3 rounded-xl border border-line bg-canvas/55 p-3.5 sm:flex-row sm:items-center sm:justify-between">
                    {onEscalatePriority && (
                      <div className="space-y-1.5">
                        <p className="text-[11px] font-medium text-muted">Escalate SLA window</p>
                        <div className="flex flex-wrap gap-1">
                          {(['standard', 'sgi_takedown', 'legal_order', 'nudity_impersonation'] as ReportPriority[]).map(
                            (p) => {
                              const active = selected.priority === p;
                              return (
                                <button
                                  key={p}
                                  type="button"
                                  disabled={active}
                                  onClick={() => onEscalatePriority(selected.id, p)}
                                  className={`min-h-7 rounded-md border px-2 text-[11px] font-medium transition-colors ${
                                    active
                                      ? 'border-brand/50 bg-action/12 text-brand'
                                      : 'border-line bg-panel text-muted hover:text-ink'
                                  }`}
                                >
                                  {PRIORITY_META[p].label} · {PRIORITY_META[p].windowLabel}
                                </button>
                              );
                            }
                          )}
                        </div>
                      </div>
                    )}
                    {onToggleSgiFlag && (
                      <button
                        type="button"
                        onClick={() => onToggleSgiFlag(selected.id)}
                        className={`min-h-8 shrink-0 rounded-lg border px-3 text-xs font-semibold transition-colors ${
                          selected.sgiFlag
                            ? 'border-warning/45 bg-warning/12 text-warning hover:bg-warning/20'
                            : 'border-line bg-panel text-ink hover:bg-subtle'
                        }`}
                      >
                        {selected.sgiFlag ? 'Remove SGI / AI flag' : 'Mark SGI / AI'}
                      </button>
                    )}
                  </div>
                )}

                {selected.moderatorNote && (
                  <div className="rounded-xl border border-line bg-subtle/45 px-3.5 py-2.5 text-xs">
                    <span className="font-medium text-muted">Previous decision note: </span>
                    <span className="text-ink">{selected.moderatorNote}</span>
                  </div>
                )}

                {/* Decision Note + Quick Templates */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="mod-decision-note" className="text-xs font-semibold text-ink">
                      Decision rationale (saved to immutable audit log)
                    </label>
                    <span className="font-mono text-[10.5px] text-muted tabular-nums">
                      {note.length}/400
                    </span>
                  </div>
                  <textarea
                    id="mod-decision-note"
                    rows={3}
                    maxLength={400}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Document policy findings, evidence reviewed, or escalation reason…"
                    className="w-full rounded-xl border border-line bg-canvas p-3 text-xs leading-relaxed text-ink placeholder:text-muted/70 focus:border-brand focus:outline-none"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {DECISION_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl}
                        type="button"
                        onClick={() => setNote(tpl)}
                        className="rounded-lg border border-line bg-canvas px-2 py-1 text-left text-[11px] text-muted transition-colors hover:border-line-strong hover:text-ink"
                      >
                        {tpl.split(' — ')[0]}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Tiered Enforcement Actions */}
                <div className="space-y-3 border-t border-line pt-4">
                  <div className="space-y-2">
                    <p className="text-[11px] font-medium text-muted">Standard actions</p>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {LOW_IMPACT_ACTIONS.map((btn) => (
                        <button
                          key={btn.action}
                          type="button"
                          title={btn.desc}
                          onClick={() => commitAction(btn.action)}
                          className="min-h-9 rounded-xl border border-line bg-canvas px-3 text-xs font-semibold text-ink transition-colors hover:border-line-strong hover:bg-subtle"
                        >
                          {btn.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="text-[11px] font-medium text-muted">High-impact enforcement (requires confirmation)</p>
                    {pendingDangerAction ? (
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger/40 bg-danger/10 p-3 text-xs">
                        <span className="inline-flex items-center gap-2 font-medium text-danger">
                          <ShieldBan className="size-4 shrink-0" />
                          Confirm <strong className="uppercase">{pendingDangerAction}</strong> on {selected.id}?
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setPendingDangerAction(null)}
                            className="min-h-8 rounded-lg border border-line bg-panel px-2.5 text-xs font-medium text-ink hover:bg-subtle"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => commitAction(pendingDangerAction)}
                            className="min-h-8 rounded-lg bg-danger px-3 text-xs font-semibold text-white hover:brightness-110"
                          >
                            Confirm {pendingDangerAction}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-3 gap-2">
                        {HIGH_IMPACT_ACTIONS.map((btn) => (
                          <button
                            key={btn.action}
                            type="button"
                            title={btn.desc}
                            onClick={() => setPendingDangerAction(btn.action)}
                            className="min-h-9 rounded-xl border border-danger/35 bg-danger/10 px-3 text-xs font-semibold text-danger transition-colors hover:bg-danger/18"
                          >
                            {btn.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center justify-center py-12 text-center text-sm text-muted">
                Select a case from the queue to inspect evidence and take action.
              </div>
            )}
          </section>
        </div>
      ) : (
        /* Filterable Immutable Audit Log */
        <div className="overflow-hidden rounded-2xl border border-line bg-panel">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead className="border-b border-line bg-canvas/70 text-[11px] font-semibold text-muted">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">Case</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Actor</th>
                  <th className="px-4 py-3">Recorded rationale</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredAudit.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-12 text-center text-sm text-muted">
                      No audit entries match your current filter.
                    </td>
                  </tr>
                ) : (
                  filteredAudit.map((entry) => {
                    const actionTone =
                      entry.action === 'remove' || entry.action === 'suspend' || entry.action === 'ban'
                        ? 'text-danger'
                        : entry.action === 'restore'
                        ? 'text-mint'
                        : entry.action === 'dismiss'
                        ? 'text-muted'
                        : 'text-brand';
                    return (
                      <tr key={entry.id} className="transition-colors hover:bg-subtle/40">
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] text-muted tabular-nums">
                          {new Date(entry.at).toLocaleString()}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-mono font-medium text-ink">
                          {entry.queueId}
                        </td>
                        <td className={`whitespace-nowrap px-4 py-3 font-mono font-semibold uppercase ${actionTone}`}>
                          {entry.action}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-ink">{entry.actor}</td>
                        <td className="px-4 py-3 text-text-secondary">
                          <span className="inline-flex items-start gap-2">
                            <FileText className="mt-0.5 size-3.5 shrink-0 text-muted" />
                            <span>{entry.note}</span>
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

function MetricCell({
  label,
  value,
  hint,
  icon: Icon,
  tone,
}: {
  label: string;
  value: number;
  hint: string;
  icon: typeof Shield;
  tone?: 'danger' | 'warning' | 'mint';
}) {
  const toneClass =
    tone === 'danger'
      ? 'text-danger'
      : tone === 'warning'
      ? 'text-warning'
      : tone === 'mint'
      ? 'text-mint'
      : 'text-ink';
  return (
    <div className="bg-panel p-4">
      <div className="flex items-center justify-between text-xs text-muted">
        <span>{label}</span>
        <Icon className={`size-4 ${toneClass}`} />
      </div>
      <p className={`mt-1.5 font-display text-2xl font-bold tabular-nums ${toneClass}`}>{value}</p>
      <p className="mt-0.5 text-[11px] text-muted">{hint}</p>
    </div>
  );
}
