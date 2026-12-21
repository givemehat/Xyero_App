import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import type { UserPreferences } from '../../types';
import { ActionButton, GlassSheet, inputCls } from '../LiquidUI';

export function OnboardingModal({
  prefs,
  onClose,
  onComplete,
}: {
  prefs: UserPreferences;
  onClose: () => void;
  onComplete: (role: string, windowRange: [number, number]) => void;
}) {
  const [step, setStep] = useState(0);
  const [role, setRole] = useState('Student · Builder · Athlete');
  const [accepted18, setAccepted18] = useState(true);
  const [startHour, setStartHour] = useState(19);
  const [endHour, setEndHour] = useState(23);

  return (
    <GlassSheet
      title="Quick Builder Setup"
      subtitle={`Step ${step + 1} of 2 · Takes under 30 seconds`}
      onClose={onClose}
      glassStyle={prefs.glassStyle}
      reducedTransparency={prefs.reducedTransparency}
      maxWidth="460px"
    >
      {step === 0 ? (
        <div className="space-y-4">
          <div className="flex items-center gap-3 rounded-xl border border-action/30 bg-action/10 p-3.5 text-sm text-ink">
            <Sparkles className="size-5 shrink-0 text-brand" />
            <span>Dynamic identity lets you balance campus classes, sports, and evening builds.</span>
          </div>
          <label className="grid gap-1.5 text-xs font-semibold text-ink">
            Headline identity
            <input type="text" value={role} onChange={(e) => setRole(e.target.value)} className={inputCls} />
          </label>
          <label className="flex items-center gap-2.5 text-xs text-muted">
            <input
              type="checkbox"
              checked={accepted18}
              onChange={(e) => setAccepted18(e.target.checked)}
              className="size-4 accent-action"
            />
            I confirm I am 18+ and agree to consent-first collaboration rules (DPDP 2025).
          </label>
          <ActionButton
            variant="primary"
            className="w-full"
            disabled={!accepted18 || !role.trim()}
            onClick={() => setStep(1)}
          >
            Continue
          </ActionButton>
        </div>
      ) : (
        <div className="space-y-4">
          <p className="text-sm text-muted">
            Set your preferred daily collaboration window so Mind Match can show accurate schedule overlap rings.
          </p>
          <div className="grid grid-cols-2 gap-3">
            <label className="grid gap-1.5 text-xs font-semibold text-ink">
              Start hour (24h)
              <input
                type="number"
                min={0}
                max={22}
                value={startHour}
                onChange={(e) => setStartHour(Number(e.target.value))}
                className={inputCls}
              />
            </label>
            <label className="grid gap-1.5 text-xs font-semibold text-ink">
              End hour (24h)
              <input
                type="number"
                min={1}
                max={24}
                value={endHour}
                onChange={(e) => setEndHour(Number(e.target.value))}
                className={inputCls}
              />
            </label>
          </div>
          <ActionButton
            variant="primary"
            className="w-full"
            onClick={() => onComplete(role.trim(), [startHour, Math.max(startHour + 1, endHour)])}
          >
            Save &amp; launch workspace
          </ActionButton>
        </div>
      )}
    </GlassSheet>
  );
}

export default OnboardingModal;
