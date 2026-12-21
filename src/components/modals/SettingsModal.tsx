import { useState } from 'react';
import { Moon, ShieldAlert, Sun, Trash2 } from 'lucide-react';
import type { GlassStyle, UserPreferences } from '../../types';
import { ActionButton, GlassSheet } from '../LiquidUI';
import { SpringSwitch } from '../InteractivePrimitives';

export function SettingsModal({
  prefs,
  onChange,
  onClose,
  onResetDemo,
  onPreviewWellbeing,
  onDeleteAccount,
}: {
  prefs: UserPreferences;
  onChange: (next: UserPreferences) => void;
  onClose: () => void;
  onResetDemo: () => void;
  onPreviewWellbeing: () => void;
  onDeleteAccount: () => void;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);

  return (
    <GlassSheet
      title="Appearance & Privacy"
      subtitle="Liquid Glass tiers, accessibility fallbacks, and 2026 compliance controls."
      onClose={onClose}
      glassStyle={prefs.glassStyle}
      reducedTransparency={prefs.reducedTransparency}
      sheet
    >
      <div className="space-y-5">
        <div className="space-y-2">
          <p className="text-xs font-bold text-ink">Theme</p>
          <div className="grid grid-cols-2 gap-2.5">
            {(['dark', 'light'] as const).map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={prefs.theme === t}
                onClick={() => onChange({ ...prefs, theme: t })}
                className={`flex min-h-11 items-center justify-center gap-2 rounded-xl border text-sm font-semibold transition-colors ${
                  prefs.theme === t
                    ? 'border-action/60 bg-action/14 text-brand'
                    : 'border-line bg-canvas/55 text-muted hover:text-ink'
                }`}
              >
                {t === 'dark' ? <Moon className="size-4" /> : <Sun className="size-4" />}
                {t === 'dark' ? 'Obsidian Dark' : 'Architectural Light'}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-bold text-ink">Liquid Glass intensity</p>
          <div className="grid grid-cols-4 gap-1.5 rounded-xl border border-line bg-canvas/55 p-1">
            {(['Clear', 'Balanced', 'Frosted', 'Solid'] as GlassStyle[]).map((style) => (
              <button
                key={style}
                type="button"
                aria-pressed={prefs.glassStyle === style}
                onClick={() => onChange({ ...prefs, glassStyle: style })}
                className={`min-h-10 rounded-lg text-xs font-semibold transition-all ${
                  prefs.glassStyle === style
                    ? 'bg-panel text-brand shadow-sm ring-1 ring-line'
                    : 'text-muted hover:text-ink'
                }`}
              >
                {style}
              </button>
            ))}
          </div>
          <p className="text-[11px] text-muted">
            Safe opacity defaults locked at 0.78 Light / 0.85 Dark (blur capped ≤12px). Select Solid for zero translucency.
          </p>
        </div>

        <div className="space-y-2.5">
          <SpringSwitch
            checked={prefs.compactDock}
            onChange={(next) => onChange({ ...prefs, compactDock: next })}
            label="Compact dock on scroll"
            description="Auto-collapses floating dock after downward scroll."
          />
          <SpringSwitch
            checked={prefs.reducedTransparency}
            onChange={(next) => onChange({ ...prefs, reducedTransparency: next })}
            label="Battery Saver / Reduce Transparency"
            description="Disables backdrop blur and WebGL shader backdrop."
          />
          <SpringSwitch
            checked={prefs.aiConsentGranted}
            onChange={(next) => onChange({ ...prefs, aiConsentGranted: next })}
            label="AI prompt processing consent (Apple 5.1.2)"
            description="Explicit consent before external LLM calls."
          />
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-ink">Daily wellbeing nudge goal</span>
            <span className="font-mono text-brand tabular-nums">{prefs.dailyLimitHours} hours</span>
          </div>
          <input
            type="range"
            min={2}
            max={8}
            step={1}
            value={prefs.dailyLimitHours}
            onChange={(e) => onChange({ ...prefs, dailyLimitHours: Number(e.target.value) })}
            className="w-full accent-action"
          />
          <button
            type="button"
            onClick={() => {
              onClose();
              onPreviewWellbeing();
            }}
            className="text-xs font-semibold text-brand hover:underline"
          >
            Preview 8-hour mindful pause overlay
          </button>
        </div>

        <div className="rounded-xl border border-line bg-canvas/50 p-3.5 text-xs leading-relaxed text-muted">
          <p className="flex items-center gap-1.5 font-bold text-ink">
            <ShieldAlert className="size-4 text-mint" /> Safety &amp; 2026 Compliance
          </p>
          <p className="mt-1">
            18+ campus pilot · DPDP Rules 2025 itemized consent · IT Rules 2026 SGI labels &amp; 2h takedown readiness · Instant block &amp; 24h UGC moderation SLA.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
          <ActionButton variant="ghost" size="sm" onClick={onResetDemo}>
            Reset demo data
          </ActionButton>
          {!confirmDelete ? (
            <ActionButton variant="danger" size="sm" onClick={() => setConfirmDelete(true)}>
              <Trash2 className="size-3.5" /> Delete account
            </ActionButton>
          ) : (
            <ActionButton
              variant="danger"
              size="sm"
              onClick={() => {
                setConfirmDelete(false);
                onDeleteAccount();
              }}
            >
              Confirm permanent wipe
            </ActionButton>
          )}
        </div>
      </div>
    </GlassSheet>
  );
}

export default SettingsModal;
