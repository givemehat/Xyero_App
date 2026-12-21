import { Code2, Flame, Rocket, ShieldCheck, Trophy, Users } from 'lucide-react';
import type { ProofBadge } from '../types';

const EMBLEMS = {
  rocket: Rocket,
  shield: ShieldCheck,
  trophy: Trophy,
  code: Code2,
  users: Users,
  flame: Flame,
};

const TIER_LABELS: Record<ProofBadge['tier'], string> = {
  bronze: 'Bronze',
  silver: 'Silver',
  gold: 'Gold',
  diamond: 'Diamond',
};

const TIER_RIM: Record<ProofBadge['tier'], string> = {
  bronze: 'badge-rim-bronze',
  silver: 'badge-rim-silver',
  gold: 'badge-rim-gold',
  diamond: 'badge-rim-diamond',
};

/**
 * Tiered verification medallion & inline ProofBadge pill.
 * Uses non-color redundant cues (geometric icon + tier text + proofRef ID).
 */
export function ProofBadgeMedallion({
  badge,
  size = 'md',
  onClick,
}: {
  badge: ProofBadge;
  size?: 'sm' | 'md' | 'lg';
  onClick?: () => void;
}) {
  const Icon = EMBLEMS[badge.emblem];
  const dim = size === 'lg' ? 'size-16' : size === 'sm' ? 'size-9' : 'size-12';
  const iconDim = size === 'lg' ? 'size-7' : size === 'sm' ? 'size-4' : 'size-5';

  const medal = (
    <span className={`relative inline-grid shrink-0 place-items-center rounded-2xl p-[2.5px] ${TIER_RIM[badge.tier]} ${dim}`}>
      <span className="grid size-full place-items-center rounded-[13.5px] bg-[#0B0E14] text-white">
        <Icon className={iconDim} strokeWidth={1.9} />
      </span>
    </span>
  );

  if (!onClick) return medal;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Inspect ${badge.name} (${TIER_LABELS[badge.tier]} tier, proof ${badge.proofRef})`}
      className="group surface-card surface-card-interactive flex w-full items-center gap-3.5 rounded-[20px] p-3.5 text-left transition-transform duration-150 active:scale-[0.98]"
    >
      <span className="transition-transform duration-200 ease-out group-hover:-translate-y-0.5 group-hover:scale-105">
        {medal}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-display text-sm font-bold text-ink">{badge.name}</span>
        <span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted">
          <span className="font-semibold text-accent-cyan">{TIER_LABELS[badge.tier]}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{badge.proofRef}</span>
        </span>
      </span>
      <span className="font-mono text-xs font-semibold text-brand tabular-nums shrink-0">
        Top {badge.rarityPercentile}%
      </span>
    </button>
  );
}
