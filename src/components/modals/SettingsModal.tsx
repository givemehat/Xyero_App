import { useEffect, useState } from 'react';
import { AnimatePresence, m } from 'motion/react';
import {
  Bell,
  Download,
  HeartPulse,
  Keyboard,
  Moon,
  Palette,
  Shield,
  Sliders,
  Smartphone,
  Sparkles,
  Sun,
  Trash2,
  UserCog,
  X,
} from 'lucide-react';
import type {
  AccentTheme,
  ConsentRecord,
  FontScale,
  GlassStyle,
  HeaderBehavior,
  MotionMode,
  NotificationPrefs,
  Person,
  ProfileState,
  UiDensity,
  UserPreferences,
} from '../../types';
import { ActionButton } from '../LiquidUI';
import { SpringSwitch } from '../InteractivePrimitives';
import { SMOOTH_EASE } from '../MotionPrimitives';
import { PWAInstallPanel } from '../PWAInstall';

type SettingsTab =
  | 'appearance'
  | 'profile'
  | 'notifications'
  | 'feed'
  | 'privacy'
  | 'devices'
  | 'wellbeing';

const TABS: Array<{ id: SettingsTab; label: string; icon: typeof Palette }> = [
  { id: 'appearance', label: 'Appearance', icon: Palette },
  { id: 'profile', label: 'Profile & Rhythm', icon: UserCog },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'feed', label: 'Feed & Match', icon: Sparkles },
  { id: 'privacy', label: 'Privacy & Data', icon: Shield },
  { id: 'devices', label: 'App & Devices', icon: Smartphone },
  { id: 'wellbeing', label: 'Wellbeing & Keys', icon: HeartPulse },
];

const ACCENTS: Array<{ id: AccentTheme; label: string; color: string }> = [
  { id: 'indigo', label: 'Indigo', color: '#818CF8' },
  { id: 'cyan', label: 'Cyan', color: '#38BDF8' },
  { id: 'emerald', label: 'Emerald', color: '#34D399' },
  { id: 'amber', label: 'Amber', color: '#FBBF24' },
  { id: 'rose', label: 'Rose', color: '#FB7185' },
];

const SHORTCUTS = [
  { keys: '⌘K / Ctrl+K', action: 'Open global Command Palette' },
  { keys: 'Esc', action: 'Close active sheet, drawer, or modal' },
  { keys: 'Ctrl+Enter', action: 'Send comment or reply in drawer' },
  { keys: '↑ / ↓', action: 'Navigate @mentions or search items' },
];

export function SettingsModal({
  prefs,
  profile,
  consent,
  notificationPrefs,
  blockedPeople,
  onChange,
  onUpdateProfile,
  onUpdateConsent,
  onUpdateNotificationPrefs,
  onUnblockPerson,
  onExportWorkspace,
  onClose,
  onResetDemo,
  onPreviewWellbeing,
  onDeleteAccount,
  onNavigate,
  isAdmin = false,
}: {
  prefs: UserPreferences;
  profile?: ProfileState;
  consent?: ConsentRecord;
  notificationPrefs?: NotificationPrefs;
  blockedPeople?: Person[];
  onChange: (next: UserPreferences) => void;
  onUpdateProfile?: (patch: Partial<ProfileState>) => void;
  onUpdateConsent?: (next: ConsentRecord) => void;
  onUpdateNotificationPrefs?: (next: NotificationPrefs) => void;
  onUnblockPerson?: (personId: string) => void;
  onExportWorkspace?: () => void;
  onClose: () => void;
  onResetDemo: () => void;
  onPreviewWellbeing: () => void;
  onDeleteAccount: () => void;
  onNavigate?: (path: string) => void;
  isAdmin?: boolean;
}) {
  const [tab, setTab] = useState<SettingsTab>('appearance');
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const accent = prefs.accentTheme ?? 'indigo';
  const density = prefs.density ?? 'comfortable';
  const fontScale = prefs.fontScale ?? 'md';
  const motionMode = prefs.motionMode ?? 'full';
  const headerBehavior = prefs.headerBehavior ?? 'locked';
  const defaultFeedTab = prefs.defaultFeedTab ?? 'For You';
  const breakMinutes = prefs.breakReminderMinutes ?? 60;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Workspace settings"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-0 backdrop-blur-sm sm:items-center sm:p-5"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <m.div
        initial={{ opacity: 0, y: 24, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 16, scale: 0.98 }}
        transition={{ duration: 0.22, ease: SMOOTH_EASE }}
        className="flex h-[90dvh] w-full max-w-[840px] flex-col overflow-hidden rounded-t-[26px] border border-line-strong/40 bg-panel shadow-[0_32px_90px_-16px_rgba(0,0,0,0.72)] sm:h-[640px] sm:rounded-2xl"
      >
        {/* Top Modal Header */}
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="grid size-8 place-items-center rounded-xl bg-action/15 text-brand">
              <Sliders className="size-4" />
            </span>
            <div>
              <h2 className="font-display text-base font-bold text-ink">Settings</h2>
              <p className="text-[11px] text-muted">
                Appearance, scroll behavior, notifications, matching &amp; DPDP controls.
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close settings"
            onClick={onClose}
            className="grid size-9 place-items-center rounded-xl text-muted transition-colors hover:bg-subtle hover:text-ink"
          >
            <X className="size-4" />
          </button>
        </header>

        {/* Responsive 2-Column Body */}
        <div className="flex min-h-0 flex-1 flex-col sm:flex-row">
          {/* Left Rail / Mobile Scrollable Tabs */}
          <nav
            aria-label="Settings sections"
            className="no-scrollbar flex shrink-0 gap-1 overflow-x-auto border-b border-line bg-canvas/45 p-2.5 sm:w-[208px] sm:flex-col sm:border-b-0 sm:border-r sm:p-3"
          >
            {TABS.map(({ id, label, icon: Icon }) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  type="button"
                  aria-current={active ? 'page' : undefined}
                  onClick={() => setTab(id)}
                  className={`flex min-h-10 shrink-0 items-center gap-2.5 whitespace-nowrap rounded-xl px-3 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-action/15 text-brand'
                      : 'text-muted hover:bg-subtle hover:text-ink'
                  }`}
                >
                  <Icon className="size-4 shrink-0" />
                  <span>{label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right Panel Scrollable Content */}
          <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
            <AnimatePresence mode="wait">
              <m.div
                key={tab}
                initial={{ opacity: 0, x: 8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -8 }}
                transition={{ duration: 0.16, ease: SMOOTH_EASE }}
                className="space-y-3"
              >
                {tab === 'appearance' && (
                  <>
                    <SectionTitle title="Theme" desc="Choose your primary workspace luminance." />
                    <div className="grid grid-cols-2 gap-2.5">
                      {(['dark', 'light'] as const).map((t) => (
                        <button
                          key={t}
                          type="button"
                          aria-pressed={prefs.theme === t}
                          onClick={() => onChange({ ...prefs, theme: t })}
                          className={`flex min-h-11 items-center justify-center gap-2 rounded-xl border text-xs font-semibold transition-colors ${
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

                    <SectionTitle title="Accent color" desc="Updates active tabs, progress bars, and focus rings live." />
                    <div className="flex flex-wrap gap-2">
                      {ACCENTS.map((a) => (
                        <button
                          key={a.id}
                          type="button"
                          aria-pressed={accent === a.id}
                          onClick={() => onChange({ ...prefs, accentTheme: a.id })}
                          className={`inline-flex min-h-10 items-center gap-2 rounded-xl border px-3 text-xs font-semibold transition-all ${
                            accent === a.id
                              ? 'border-line-strong bg-subtle text-ink'
                              : 'border-line bg-canvas/50 text-muted hover:text-ink'
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className="size-3 rounded-full"
                            style={{ backgroundColor: a.color }}
                          />
                          {a.label}
                        </button>
                      ))}
                    </div>

                    <SectionTitle title="Top bar scroll behavior" desc="Control how the header bar moves while scrolling." />
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {(
                        [
                          { id: 'locked', title: 'Always locked', desc: 'Stays pinned at top on mobile & desktop with frosted morph & progress bar.' },
                          { id: 'smart', title: 'Smart auto-hide', desc: 'Hides smoothly on scroll down, reveals instantly on scroll up.' },
                        ] as Array<{ id: HeaderBehavior; title: string; desc: string }>
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          aria-pressed={headerBehavior === opt.id}
                          onClick={() => onChange({ ...prefs, headerBehavior: opt.id })}
                          className={`rounded-xl border p-3.5 text-left transition-colors ${
                            headerBehavior === opt.id
                              ? 'border-action/60 bg-action/12'
                              : 'border-line bg-canvas/50 hover:border-line-strong'
                          }`}
                        >
                          <p className={`text-xs font-bold ${headerBehavior === opt.id ? 'text-brand' : 'text-ink'}`}>
                            {opt.title}
                          </p>
                          <p className="mt-1 text-[11px] text-muted">{opt.desc}</p>
                        </button>
                      ))}
                    </div>

                    <SectionTitle title="Liquid Glass intensity" desc="Controls translucency & blur on floating chrome." />
                    <div className="grid grid-cols-4 gap-1.5 rounded-xl border border-line bg-canvas/55 p-1">
                      {(['Clear', 'Balanced', 'Frosted', 'Solid'] as GlassStyle[]).map((style) => (
                        <button
                          key={style}
                          type="button"
                          aria-pressed={prefs.glassStyle === style}
                          onClick={() => onChange({ ...prefs, glassStyle: style })}
                          className={`min-h-9 rounded-lg text-xs font-semibold transition-all ${
                            prefs.glassStyle === style
                              ? 'bg-panel text-brand shadow-sm ring-1 ring-line'
                              : 'text-muted hover:text-ink'
                          }`}
                        >
                          {style}
                        </button>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div className="space-y-2">
                        <p className="text-xs font-bold text-ink">Interface density</p>
                        <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-line bg-canvas/55 p-1">
                          {(['comfortable', 'compact'] as UiDensity[]).map((d) => (
                            <button
                              key={d}
                              type="button"
                              onClick={() => onChange({ ...prefs, density: d })}
                              className={`min-h-9 rounded-lg text-xs font-semibold capitalize ${
                                density === d ? 'bg-panel text-brand ring-1 ring-line' : 'text-muted'
                              }`}
                            >
                              {d}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <p className="text-xs font-bold text-ink">Text scale</p>
                        <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-line bg-canvas/55 p-1">
                          {(['sm', 'md', 'lg'] as FontScale[]).map((fs) => (
                            <button
                              key={fs}
                              type="button"
                              onClick={() => onChange({ ...prefs, fontScale: fs })}
                              className={`min-h-9 rounded-lg text-xs font-semibold uppercase ${
                                fontScale === fs ? 'bg-panel text-brand ring-1 ring-line' : 'text-muted'
                              }`}
                            >
                              {fs}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2.5 border-t border-line pt-4">
                      <SpringSwitch
                        checked={motionMode === 'reduced'}
                        onChange={(next) => onChange({ ...prefs, motionMode: next ? 'reduced' : 'full' })}
                        label="Reduce motion & ambient orbs"
                        description="Turns off ambient drifts and heavy springs for ultra-crisp scrolling."
                      />
                      <SpringSwitch
                        checked={prefs.compactDock}
                        onChange={(next) => onChange({ ...prefs, compactDock: next })}
                        label="Compact mobile dock on scroll"
                        description="Slims the bottom navigation pill while scrolling downward."
                      />
                      <SpringSwitch
                        checked={prefs.reducedTransparency}
                        onChange={(next) => onChange({ ...prefs, reducedTransparency: next })}
                        label="Battery Saver / Solid Chrome"
                        description="Disables backdrop blur and WebGL shader backdrop."
                      />
                    </div>
                  </>
                )}

                {tab === 'profile' && (
                  <>
                    <SectionTitle title="Identity & Availability" desc="Control how teammates discover and reach you." />
                    {profile && (
                      <div className="rounded-xl border border-line bg-canvas/50 p-4 text-xs space-y-1.5">
                        <p className="font-display text-sm font-bold text-ink">{profile.name}</p>
                        <p className="text-muted">
                          @{profile.username} · {profile.role} · {profile.campus}
                        </p>
                        <p className="font-mono text-mint tabular-nums">
                          Window: {String(profile.availabilityWindow[0]).padStart(2, '0')}:00–
                          {String(profile.availabilityWindow[1]).padStart(2, '0')}:00 · {profile.timezone}
                        </p>
                      </div>
                    )}
                    {profile && onUpdateProfile && (
                      <SpringSwitch
                        checked={profile.acceptingRequests}
                        onChange={(next) => onUpdateProfile({ acceptingRequests: next })}
                        label="Accepting collaboration requests"
                        description="Pause incoming invites during exams or deep shipping sprints."
                      />
                    )}
                    {onNavigate && (
                      <div className="flex flex-wrap gap-2.5 pt-2">
                        <ActionButton
                          variant="primary"
                          size="sm"
                          onClick={() => {
                            onClose();
                            onNavigate('/settings/profile');
                          }}
                        >
                          Open full profile editor
                        </ActionButton>
                        <ActionButton
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            onClose();
                            onNavigate('/onboarding');
                          }}
                        >
                          Re-run setup wizard
                        </ActionButton>
                      </div>
                    )}
                  </>
                )}

                {tab === 'notifications' && (
                  <>
                    <SectionTitle title="Alerts & Cadence" desc="Keep signal high and suppress passive pings." />
                    {notificationPrefs && onUpdateNotificationPrefs ? (
                      <div className="space-y-3">
                        <SpringSwitch
                          checked={notificationPrefs.connections}
                          onChange={(next) => onUpdateNotificationPrefs({ ...notificationPrefs, connections: next })}
                          label="Connections & invites"
                          description="New collab requests and accepted messages."
                        />
                        <SpringSwitch
                          checked={notificationPrefs.applications}
                          onChange={(next) => onUpdateNotificationPrefs({ ...notificationPrefs, applications: next })}
                          label="Project applications"
                          description="Applicants and status updates on #XY pages."
                        />
                        <SpringSwitch
                          checked={notificationPrefs.projects}
                          onChange={(next) => onUpdateNotificationPrefs({ ...notificationPrefs, projects: next })}
                          label="Comments & project updates"
                          description="Replies, mentions, and pinned author notes."
                        />
                        <SpringSwitch
                          checked={notificationPrefs.wellbeing}
                          onChange={(next) => onUpdateNotificationPrefs({ ...notificationPrefs, wellbeing: next })}
                          label="Wellbeing nudges"
                          description="Gentle pacing reminders before reaching your daily goal."
                        />
                        <label className="block space-y-1.5 border-t border-line pt-4 text-xs font-medium text-muted">
                          <span>Email digest frequency</span>
                          <select
                            value={notificationPrefs.emailDigest}
                            onChange={(e) =>
                              onUpdateNotificationPrefs({
                                ...notificationPrefs,
                                emailDigest: e.target.value as NotificationPrefs['emailDigest'],
                              })
                            }
                            className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-xs text-ink sm:max-w-xs"
                          >
                            <option value="instant">Instant</option>
                            <option value="daily">Daily summary</option>
                            <option value="weekly">Weekly roundup</option>
                            <option value="off">Off</option>
                          </select>
                        </label>
                      </div>
                    ) : null}

                    <div className="space-y-3 border-t border-line pt-4">
                      <SpringSwitch
                        checked={Boolean(prefs.quietHoursEnabled)}
                        onChange={(next) => onChange({ ...prefs, quietHoursEnabled: next })}
                        label="Quiet hours"
                        description={`Mute non-urgent alerts between ${prefs.quietHoursStart ?? 23}:00 and ${prefs.quietHoursEnd ?? 7}:00.`}
                      />
                      <SpringSwitch
                        checked={prefs.hapticSounds !== false}
                        onChange={(next) => onChange({ ...prefs, hapticSounds: next })}
                        label="Micro-interaction feedback"
                        description="Subtle tactile press cues on tabs and reactions."
                      />
                    </div>
                  </>
                )}

                {tab === 'feed' && (
                  <>
                    <SectionTitle title="Feed & Mind Match" desc="Tune default views and synthetic-media filters." />
                    <div className="space-y-2">
                      <p className="text-xs font-bold text-ink">Default feed tab</p>
                      <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-line bg-canvas/55 p-1">
                        {(['For You', 'Following', 'Projects'] as const).map((ft) => (
                          <button
                            key={ft}
                            type="button"
                            onClick={() => onChange({ ...prefs, defaultFeedTab: ft })}
                            className={`min-h-9 rounded-lg text-xs font-semibold ${
                              defaultFeedTab === ft ? 'bg-panel text-brand ring-1 ring-line' : 'text-muted'
                            }`}
                          >
                            {ft}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <p className="text-xs font-bold text-ink">Campus discovery scope</p>
                      <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-line bg-canvas/55 p-1">
                        {(['Local', 'Global'] as const).map((scope) => (
                          <button
                            key={scope}
                            type="button"
                            onClick={() => onChange({ ...prefs, campusScope: scope })}
                            className={`min-h-9 rounded-lg text-xs font-semibold ${
                              prefs.campusScope === scope ? 'bg-panel text-brand ring-1 ring-line' : 'text-muted'
                            }`}
                          >
                            {scope}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-2.5 border-t border-line pt-4">
                      <SpringSwitch
                        checked={Boolean(prefs.hideSgiPosts)}
                        onChange={(next) => onChange({ ...prefs, hideSgiPosts: next })}
                        label="Hide SGI / AI-labelled media posts"
                        description="Removes synthetically generated cover graphics from your feed."
                      />
                      <SpringSwitch
                        checked={prefs.aiConsentGranted}
                        onChange={(next) => onChange({ ...prefs, aiConsentGranted: next })}
                        label="AI prompt processing consent"
                        description="Allow semantic Mind Match query parsing when enabled."
                      />
                    </div>
                  </>
                )}

                {tab === 'privacy' && (
                  <>
                    <SectionTitle title="DPDP Consent & Safety" desc="Full visibility and control over your local & synced records." />
                    {consent && onUpdateConsent && (
                      <div className="space-y-2.5">
                        <SpringSwitch
                          checked={consent.itemizedMatching}
                          onChange={(next) =>
                            onUpdateConsent({ ...consent, itemizedMatching: next, updatedAt: Date.now() })
                          }
                          label="Mind Match ranking consent"
                          description="Use skills and Daily Rhythm blocks to score teammate overlap."
                        />
                        <SpringSwitch
                          checked={consent.itemizedAnalytics}
                          onChange={(next) =>
                            onUpdateConsent({ ...consent, itemizedAnalytics: next, updatedAt: Date.now() })
                          }
                          label="Personal wellbeing & streak analytics"
                          description="Compute active streaks and focus ratio locally."
                        />
                      </div>
                    )}

                    {/* Blocked Users Manager */}
                    <div className="space-y-2 border-t border-line pt-4">
                      <p className="text-xs font-bold text-ink">
                        Blocked users ({blockedPeople?.length ?? 0})
                      </p>
                      {blockedPeople && blockedPeople.length > 0 ? (
                        <div className="divide-y divide-line rounded-xl border border-line bg-canvas/50">
                          {blockedPeople.map((p) => (
                            <div key={p.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs">
                              <span className="truncate font-semibold text-ink">
                                {p.name} <span className="font-normal text-muted">@{p.username}</span>
                              </span>
                              <button
                                type="button"
                                onClick={() => onUnblockPerson?.(p.id)}
                                className="font-semibold text-brand hover:underline"
                              >
                                Unblock
                              </button>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-muted">No blocked accounts.</p>
                      )}
                    </div>

                    {/* Links & Export */}
                    <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
                      {onExportWorkspace && (
                        <ActionButton variant="secondary" size="sm" onClick={onExportWorkspace}>
                          <Download className="size-3.5" /> Export workspace JSON
                        </ActionButton>
                      )}
                      {onNavigate && (
                        <>
                          {isAdmin && (
                            <ActionButton
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                onClose();
                                onNavigate('/admin');
                              }}
                            >
                              Admin Portal
                            </ActionButton>
                          )}
                          <ActionButton
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              onClose();
                              onNavigate('/legal/privacy');
                            }}
                          >
                            Privacy &amp; legal
                          </ActionButton>
                        </>
                      )}
                    </div>

                    {/* Danger Zone */}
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
                  </>
                )}

                {tab === 'devices' && (
                  <>
                    <SectionTitle
                      title="Install on Android & PC"
                      desc="Run XYERO as a standalone app on your phone and computer from the exact same web app."
                    />
                    <PWAInstallPanel />
                  </>
                )}

                {tab === 'wellbeing' && (
                  <>
                    <SectionTitle title="Digital Wellbeing" desc="Gentle pacing boundaries designed for builders." />
                    <div className="space-y-2 rounded-xl border border-line bg-canvas/50 p-4">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-ink">Daily session goal</span>
                        <span className="font-mono font-semibold text-brand tabular-nums">
                          {prefs.dailyLimitHours} hours
                        </span>
                      </div>
                      <input
                        type="range"
                        min={2}
                        max={8}
                        step={1}
                        value={prefs.dailyLimitHours}
                        onChange={(e) => onChange({ ...prefs, dailyLimitHours: Number(e.target.value) })}
                        className="w-full accent-[var(--xyero-accent-fill-btn)]"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onPreviewWellbeing();
                        }}
                        className="text-xs font-semibold text-brand hover:underline"
                      >
                        Preview 8-hour mindful pause overlay →
                      </button>
                    </div>

                    <div className="space-y-2">
                      <p className="text-xs font-bold text-ink">Break reminder interval</p>
                      <div className="grid grid-cols-4 gap-1.5 rounded-xl border border-line bg-canvas/55 p-1">
                        {[30, 45, 60, 90].map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => onChange({ ...prefs, breakReminderMinutes: m })}
                            className={`min-h-9 rounded-lg font-mono text-xs font-semibold tabular-nums ${
                              breakMinutes === m ? 'bg-panel text-brand ring-1 ring-line' : 'text-muted'
                            }`}
                          >
                            {m}m
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-2.5 border-t border-line pt-4">
                      <p className="inline-flex items-center gap-1.5 text-xs font-bold text-ink">
                        <Keyboard className="size-4 text-brand" /> Keyboard shortcuts
                      </p>
                      <div className="divide-y divide-line rounded-xl border border-line bg-canvas/50">
                        {SHORTCUTS.map((s) => (
                          <div key={s.keys} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs">
                            <span className="text-muted">{s.action}</span>
                            <kbd className="shrink-0 rounded-md border border-line bg-subtle px-2 py-0.5 font-mono text-[10px] font-semibold text-ink">
                              {s.keys}
                            </kbd>
                          </div>
                        ))}
                      </div>
                    </div>
                  </>
                )}
              </m.div>
            </AnimatePresence>
          </div>
        </div>
      </m.div>
    </div>
  );
}

function SectionTitle({ title, desc }: { title: string; desc: string }) {
  return (
    <div className="space-y-0.5 pt-3 first:pt-0">
      <h3 className="font-display text-sm font-bold text-ink">{title}</h3>
      <p className="text-xs leading-relaxed text-muted">{desc}</p>
    </div>
  );
}

export default SettingsModal;
