import type { UserPreferences } from '../../types';
import { ActionButton, GlassSheet } from '../LiquidUI';

export function WellbeingModal({
  totalHours,
  buildingMinutes,
  scrollingMinutes,
  prefs,
  onClose,
  onContinueSprint,
}: {
  totalHours: number;
  buildingMinutes: number;
  scrollingMinutes: number;
  prefs: UserPreferences;
  onClose: () => void;
  onContinueSprint: () => void;
}) {
  return (
    <GlassSheet
      title="Time for a mindful pause"
      subtitle={`You've been active for ${totalHours}h today on XYERO.`}
      onClose={onClose}
      glassStyle={prefs.glassStyle}
      reducedTransparency={prefs.reducedTransparency}
      maxWidth="460px"
    >
      <div className="space-y-5">
        <p className="text-sm leading-relaxed text-muted">
          Your offline energy and sleep matter just as much as what you ship. Take 10 minutes to stretch, hydrate, or step away from screens.
        </p>

        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-line bg-canvas/60 p-3.5">
            <p className="text-xs text-muted">Building &amp; Collabs</p>
            <p className="mt-1 font-mono text-xl font-bold text-mint tabular-nums">{buildingMinutes}m</p>
          </div>
          <div className="rounded-xl border border-line bg-canvas/60 p-3.5">
            <p className="text-xs text-muted">Passive Scrolling</p>
            <p className="mt-1 font-mono text-xl font-bold text-warning tabular-nums">{scrollingMinutes}m</p>
          </div>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row">
          <ActionButton variant="primary" className="flex-1" onClick={onClose}>
            Take a break now
          </ActionButton>
          <ActionButton variant="secondary" className="flex-1" onClick={onContinueSprint}>
            Continue — hackathon sprint
          </ActionButton>
        </div>
      </div>
    </GlassSheet>
  );
}

export default WellbeingModal;
