import type { ProofBadge, UserPreferences } from '../../types';
import { ActionButton, GlassSheet } from '../LiquidUI';
import { ProofBadgeMedallion } from '../ProofBadge';

export function BadgeModal({
  badge,
  prefs,
  onClose,
}: {
  badge: ProofBadge;
  prefs: UserPreferences;
  onClose: () => void;
}) {
  return (
    <GlassSheet
      title={badge.name}
      subtitle={`${badge.tier.toUpperCase()} tier · Top ${badge.rarityPercentile}% of campus builders`}
      onClose={onClose}
      glassStyle={prefs.glassStyle}
      reducedTransparency={prefs.reducedTransparency}
      sheet
      maxWidth="460px"
    >
      <div className="space-y-5">
        <div className="flex items-center gap-4">
          <ProofBadgeMedallion badge={badge} size="lg" />
          <p className="text-sm leading-relaxed text-muted">{badge.description}</p>
        </div>

        <dl className="grid gap-3 rounded-2xl border border-line bg-canvas/60 p-4 text-sm">
          <div className="flex items-center justify-between gap-2">
            <dt className="text-muted">Proof Reference</dt>
            <dd className="font-mono font-semibold text-brand tabular-nums">{badge.proofRef}</dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-muted">Verified By</dt>
            <dd className="font-medium text-ink">{badge.proofLabel}</dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt className="text-muted">Unlocked (UTC)</dt>
            <dd className="font-mono text-xs text-ink tabular-nums">
              {badge.unlockedAt.slice(0, 10)}
            </dd>
          </div>
        </dl>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-ink">Next tier progress</span>
            <span className="font-mono text-muted tabular-nums">{badge.progress}%</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-subtle">
            <div
              className="h-full rounded-full bg-gradient-to-r from-action to-mint"
              style={{ width: `${badge.progress}%` }}
            />
          </div>
          <p className="text-xs text-muted">{badge.nextTierLabel}</p>
        </div>

        <ActionButton variant="primary" className="w-full" onClick={onClose}>
          Done
        </ActionButton>
      </div>
    </GlassSheet>
  );
}

export default BadgeModal;
