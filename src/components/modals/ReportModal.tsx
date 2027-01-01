import { useState, type FormEvent } from 'react';
import { m } from 'motion/react';
import { CheckCircle2, Flag, ShieldAlert, X } from 'lucide-react';
import type { ModerationItem, ReportPriority } from '../../types';
import { ActionButton } from '../LiquidUI';

export interface ReportTarget {
  entityType: ModerationItem['entityType'];
  entityId: string;
  targetTitle: string;
  targetExcerpt: string;
  targetAuthor: string;
  authorId?: string;
}

interface ReportModalProps {
  target: ReportTarget;
  reporterName: string;
  onClose: () => void;
  onSubmitReport: (item: ModerationItem, blockAuthor: boolean) => void;
  onOpenQueue: () => void;
  isAdmin?: boolean;
}

const REASONS = [
  'Spam / Generic AI Slop',
  'Harassment',
  'Impersonation',
  'Misinformation',
  'Missing SGI / AI Label',
];

const SLA_HOURS: Record<ReportPriority, { label: string; hours: number }> = {
  nudity_impersonation: { label: '2 hours', hours: 2 },
  legal_order: { label: '3 hours', hours: 3 },
  sgi_takedown: { label: '36 hours', hours: 36 },
  standard: { label: '7 days', hours: 168 },
};

export default function ReportModal({
  target,
  reporterName,
  onClose,
  onSubmitReport,
  onOpenQueue,
  isAdmin = false,
}: ReportModalProps) {
  const [reason, setReason] = useState(REASONS[0]);
  const [details, setDetails] = useState('');
  const [priority, setPriority] = useState<ReportPriority>('standard');
  const [blockAuthor, setBlockAuthor] = useState(false);
  const [receipt, setReceipt] = useState<{ id: string; slaLabel: string } | null>(null);

  const selectReason = (next: string) => {
    setReason(next);
    // Auto-escalate compliance priorities per IT Rules 2026
    if (next === 'Impersonation') setPriority('nudity_impersonation');
    else if (next === 'Missing SGI / AI Label') setPriority('sgi_takedown');
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const id = `mod-${Date.now().toString().slice(-6)}`;
    const sla = SLA_HOURS[priority];
    const now = Date.now();
    const item: ModerationItem = {
      id,
      entityType: target.entityType,
      entityId: target.entityId,
      targetTitle: target.targetTitle,
      targetExcerpt: target.targetExcerpt,
      targetAuthor: target.targetAuthor,
      reporterName,
      reasonCode: reason,
      details: details.trim() || undefined,
      priority,
      status: 'open',
      sgiFlag: reason === 'Missing SGI / AI Label',
      createdAt: now,
      slaDueAt: now + sla.hours * 3600_000,
    };
    onSubmitReport(item, blockAuthor);
    setReceipt({ id, slaLabel: sla.label });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Report content"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
    >
      <m.div
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.18 }}
        className="w-full max-w-[520px] rounded-2xl border border-line bg-panel p-6 shadow-2xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2 text-ink">
            <Flag className="size-4 text-danger" />
            <h2 className="font-display text-lg font-bold">
              {receipt ? 'Report received' : 'Report content'}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close report dialog"
            onClick={onClose}
            className="grid size-9 place-items-center rounded-lg text-muted hover:bg-subtle hover:text-ink"
          >
            <X className="size-4" />
          </button>
        </div>

        {receipt ? (
          <div className="space-y-4 py-2">
            <div className="flex items-start gap-3 rounded-xl border border-mint/35 bg-mint/10 p-4">
              <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-mint" />
              <div className="text-xs leading-relaxed text-ink">
                <p className="font-semibold">Queued for moderator review</p>
                <p className="mt-1 text-muted">
                  Reference ID:{' '}
                  <span className="font-mono font-semibold text-ink">{receipt.id}</span> · Expected
                  SLA window: <strong className="text-ink">{receipt.slaLabel}</strong>.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              {isAdmin && (
                <ActionButton variant="secondary" size="sm" onClick={() => { onClose(); onOpenQueue(); }}>
                  View in Admin Portal
                </ActionButton>
              )}
              <ActionButton variant="primary" size="sm" onClick={onClose}>
                Done
              </ActionButton>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="rounded-xl border border-line bg-canvas/60 p-3 text-xs">
              <p className="font-semibold text-ink">{target.targetTitle}</p>
              <p className="mt-0.5 line-clamp-2 text-muted">{target.targetExcerpt}</p>
              <p className="mt-1 font-mono text-[10px] text-muted">
                {target.entityType} by {target.targetAuthor}
              </p>
            </div>

            <fieldset className="space-y-1.5">
              <legend className="text-xs font-medium text-muted">Reason for report</legend>
              {REASONS.map((r) => (
                <label
                  key={r}
                  className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-xs transition-colors ${
                    reason === r
                      ? 'border-action/50 bg-action/10 text-ink font-medium'
                      : 'border-line bg-canvas/40 text-muted hover:text-ink'
                  }`}
                >
                  <input
                    type="radio"
                    name="report-reason"
                    checked={reason === r}
                    onChange={() => selectReason(r)}
                    className="accent-[var(--color-action)]"
                  />
                  {r}
                </label>
              ))}
            </fieldset>

            <label className="block space-y-1 text-xs font-medium text-muted">
              <span>Priority / SLA track</span>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as ReportPriority)}
                className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-xs text-ink"
              >
                <option value="standard">Standard review (7 days SLA)</option>
                <option value="sgi_takedown">Missing SGI / AI Label (36 hours SLA)</option>
                <option value="legal_order">Legal / Grievance order (3 hours SLA)</option>
                <option value="nudity_impersonation">Impersonation / Urgent harm (2 hours SLA)</option>
              </select>
            </label>

            <label className="block space-y-1 text-xs font-medium text-muted">
              <span>Additional context (optional)</span>
              <textarea
                rows={2}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Share links or specifics to speed up triage…"
                className="w-full rounded-xl border border-line bg-canvas p-2.5 text-xs text-ink focus:border-brand focus:outline-none"
              />
            </label>

            {target.authorId && (
              <label className="flex cursor-pointer items-center gap-2 text-xs text-muted">
                <input
                  type="checkbox"
                  checked={blockAuthor}
                  onChange={(e) => setBlockAuthor(e.target.checked)}
                  className="size-4 accent-[var(--color-action)]"
                />
                <ShieldAlert className="size-3.5 text-warning" />
                Also block {target.targetAuthor} locally
              </label>
            )}

            <div className="flex justify-end gap-2 border-t border-line pt-4">
              <ActionButton type="button" variant="secondary" size="sm" onClick={onClose}>
                Cancel
              </ActionButton>
              <ActionButton type="submit" variant="primary" size="sm">
                Submit report
              </ActionButton>
            </div>
          </form>
        )}
      </m.div>
    </div>
  );
}
