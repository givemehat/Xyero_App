import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  Eye,
  Plus,
  Settings,
  ShieldCheck,
  Trophy,
} from 'lucide-react';
import {
  ASSETS,
  SEED_BADGES,
  SEED_COHORT,
  SEED_FUNNEL,
  generateActivityHeatmap,
} from '../data/seed';
import {
  computeFunnelRates,
  computeImpactScore,
  computeWellbeingState,
} from '../lib/engine';
import type {
  ActivityDay,
  DailyRhythmBlock,
  Person,
  ProfileState,
  ProofBadge,
  Visibility,
} from '../types';
import { ActionButton, OverlapAvatar, SegmentedTabs, Skeleton, inputCls } from './LiquidUI';
import { AnimatedBar, AnimatedNumber } from './MotionPrimitives';
import {
  InteractiveActivityHeatmap,
  InteractiveFunnelChart,
  WellbeingSparkBar,
} from './AnalyticsCharts';
import { KpiStatCard } from './InteractivePrimitives';
import { ProofBadgeMedallion } from './ProofBadge';

export function ProfileSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading Profile">
      <Skeleton className="h-60 w-full rounded-[22px]" />
      <Skeleton className="h-40 w-full rounded-[20px]" />
      <Skeleton className="h-36 w-full rounded-[20px]" />
    </div>
  );
}

const RHYTHM_ACCENTS: Record<DailyRhythmBlock['accent'], string> = {
  brand: 'bg-action/14 text-brand border-action/30',
  mint: 'bg-mint/14 text-mint border-mint/30',
  warning: 'bg-warning/14 text-warning border-warning/30',
  rose: 'bg-danger/14 text-danger border-danger/30',
};

function fmtHour(h: number): string {
  const period = h >= 12 ? 'PM' : 'AM';
  const hr = h % 12 || 12;
  return `${hr} ${period}`;
}

export function ProfileView({
  profile,
  isViewer,
  personOverride,
  buildingMinutes,
  scrollingMinutes,
  dailyLimitHours,
  onSaveRhythm,
  onOpenSettings,
  onOpenWellbeingModal,
  onOpenSaved,
  onOpenOnboarding,
  onSelectBadge,
  onSendRequest,
  requestSent,
  savedCount,
}: {
  profile: ProfileState;
  isViewer: boolean;
  personOverride?: Person;
  buildingMinutes: number;
  scrollingMinutes: number;
  dailyLimitHours: number;
  onSaveRhythm: (rhythm: DailyRhythmBlock[]) => void;
  onOpenSettings: () => void;
  onOpenWellbeingModal: () => void;
  onOpenSaved: () => void;
  onOpenOnboarding: () => void;
  onSelectBadge: (badge: ProofBadge) => void;
  onSendRequest?: (p: Person) => void;
  requestSent?: boolean;
  savedCount: number;
}) {
  const [sectionTab, setSectionTab] = useState<'Private Analytics' | 'Hub League'>('Private Analytics');
  const [addingRhythm, setAddingRhythm] = useState(false);
  const [newRole, setNewRole] = useState({
    role: 'Researcher',
    title: '',
    startHour: 19,
    endHour: 21,
    visibility: 'Campus Only' as Visibility,
    accent: 'brand' as DailyRhythmBlock['accent'],
  });

  const heatmap = useMemo(() => generateActivityHeatmap(), []);
  const totalActiveDays = heatmap.filter((d) => d.count > 0).length;
  const consistencyPct = Math.round((totalActiveDays / Math.max(1, heatmap.length)) * 100);
  const funnelRates = computeFunnelRates(SEED_FUNNEL);
  const wellbeing = computeWellbeingState(buildingMinutes, scrollingMinutes, dailyLimitHours);

  // Anti-gaming comparison benchmark (real builder vs farmer vs spammer)
  const impactSim = useMemo(() => {
    return [
      {
        label: 'You (Real Builder)',
        ...computeImpactScore({
          shippedProjects: 2,
          confirmedUniqueCollabs: 2,
          verifiedEndorsements: 1,
          outreachCount: 10,
          positiveReplies: 4,
          activeDays: 20,
        }),
        tone: 'bg-action',
      },
      {
        label: 'Mutual-Spam Farmer',
        ...computeImpactScore({
          shippedProjects: 0,
          confirmedUniqueCollabs: 1,
          verifiedEndorsements: 0,
          outreachCount: 12,
          positiveReplies: 5,
          activeDays: 20,
        }),
        tone: 'bg-warning',
      },
      {
        label: 'Cold-DM Spammer (0.5×)',
        ...computeImpactScore({
          shippedProjects: 0,
          confirmedUniqueCollabs: 0,
          verifiedEndorsements: 0,
          outreachCount: 30,
          positiveReplies: 1,
          activeDays: 10,
        }),
        tone: 'bg-danger',
      },
    ];
  }, []);

  const displayName = personOverride?.name ?? profile.name;
  const displayUsername = personOverride?.username ?? profile.username;
  const displayRole = personOverride?.role ?? profile.role;
  const displayBio = personOverride?.bio ?? profile.bio;
  const displayPhoto = personOverride?.photo ?? ASSETS.avatars[4];
  const displaySkills = personOverride?.skills ?? profile.skills;

  const heatColor = (count: number) => {
    if (count === 0) return 'var(--xyero-bg-surface-2)';
    if (count === 1) return 'rgba(109, 133, 255, 0.28)';
    if (count === 2) return 'rgba(109, 133, 255, 0.52)';
    if (count === 3) return 'rgba(70, 216, 193, 0.72)';
    return 'rgba(70, 216, 193, 0.98)';
  };

  const handleExportCard = () => {
    const md = [
      `# ${displayName} (@${displayUsername})`,
      `**${displayRole}** · ${personOverride?.campus ?? profile.campus}`,
      '',
      displayBio,
      '',
      `- **Availability**: ${personOverride?.availabilityWindow ?? '7:00 PM – 11:00 PM IST'}`,
      `- **Impact Score**: ${personOverride?.impactScore ?? 56.0}`,
      `- **Skills**: ${displaySkills.join(', ')}`,
      '',
      '## Verified Proof Badges',
      ...SEED_BADGES.map((b) => `- **${b.name}** (${b.tier.toUpperCase()}) — \`${b.proofRef}\` (Top ${b.rarityPercentile}%)`),
      '',
      '_Exported from XYERO Collaboration OS_',
    ].join('\n');

    try {
      const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${displayUsername}-xyero-profile.md`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      navigator.clipboard?.writeText(md).catch(() => {});
    }
  };

  return (
    <div className="animate-arrive space-y-6">
      {/* Profile Hero Header */}
      <section className="surface-card overflow-hidden rounded-[22px]">
        <div className="relative h-28 overflow-hidden border-b border-line bg-[#080d18] sm:h-36">
          <img
            src={ASSETS.sentinel}
            alt="Ambient constellation backdrop"
            referrerPolicy="no-referrer"
            className="absolute inset-0 size-full object-cover opacity-35"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-panel via-panel/30 to-transparent" />
          {isViewer && (
            <div className="absolute right-4 top-4 flex items-center gap-2">
              <ActionButton size="sm" onClick={onOpenSaved}>
                Saved ({savedCount})
              </ActionButton>
              <button
                type="button"
                aria-label="Open settings"
                onClick={onOpenSettings}
                className="grid size-10 place-items-center rounded-xl border border-line bg-panel text-ink transition-colors hover:bg-raised"
              >
                <Settings className="size-4" />
              </button>
            </div>
          )}
        </div>

        <div className="px-5 pb-6 sm:px-6">
          <div className="-mt-10 flex flex-wrap items-end justify-between gap-4">
            <div className="flex items-end gap-4">
              <div className="rounded-full bg-panel p-1.5 ring-1 ring-line">
                <OverlapAvatar
                  src={displayPhoto}
                  name={displayName}
                  size={74}
                  overlapScore={personOverride?.overlapScore ?? 100}
                  showRing
                />
              </div>
              <div className="pb-1">
                <div className="flex items-center gap-1.5">
                  <h1 className="font-display text-2xl font-bold tracking-tight text-ink">
                    {displayName}
                  </h1>
                  <CheckCircle2 className="size-5 text-brand" />
                </div>
                <p className="text-sm text-muted">
                  @{displayUsername} · {displayRole}
                </p>
              </div>
            </div>

            {isViewer ? (
              <div className="flex flex-wrap gap-2">
                <ActionButton size="sm" onClick={handleExportCard}>
                  <Download className="size-4" /> Export card
                </ActionButton>
                <ActionButton size="sm" onClick={onOpenOnboarding}>
                  Edit rhythm / setup
                </ActionButton>
              </div>
            ) : personOverride && onSendRequest ? (
              <ActionButton
                variant={requestSent ? 'secondary' : 'primary'}
                size="sm"
                disabled={requestSent}
                onClick={() => onSendRequest(personOverride)}
              >
                {requestSent ? 'Request sent' : 'Request collaboration'}
              </ActionButton>
            ) : null}
          </div>

          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted">{displayBio}</p>

          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted">
            <span className="font-semibold text-ink">Level {personOverride?.level ?? 4} Builder</span>
            <span aria-hidden="true">·</span>
            <span>{personOverride?.campus ?? profile.campus}</span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 text-mint">
              <Clock className="size-3.5" /> {personOverride?.availabilityWindow ?? '7:00 PM – 11:00 PM IST'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-ink tabular-nums">
              Impact <AnimatedNumber value={personOverride?.impactScore ?? 56.0} decimals={1} />
            </span>
          </div>

          <p className="mt-3 text-xs font-medium text-muted">{displaySkills.join('  ·  ')}</p>
        </div>
      </section>

      {/* My Daily Rhythm */}
      <section className="surface-card rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold text-ink">My Daily Rhythm</h2>
            <p className="text-xs text-muted">
              User-defined roles &amp; reach-out windows — zero background GPS tracking.
            </p>
          </div>
          {isViewer && (
            <ActionButton size="sm" onClick={() => setAddingRhythm((v) => !v)}>
              <Plus className="size-4" /> Add block
            </ActionButton>
          )}
        </div>

        <div className="relative h-9 overflow-hidden rounded-xl border border-line bg-canvas">
          {profile.rhythm.map((block) => {
            const left = (block.startHour / 24) * 100;
            const width = Math.max(6, ((block.endHour - block.startHour) / 24) * 100);
            return (
              <div
                key={block.id}
                style={{ left: `${left}%`, width: `${width}%` }}
                title={`${block.role}: ${fmtHour(block.startHour)} – ${fmtHour(block.endHour)}`}
                className={`absolute top-1 bottom-1 flex items-center justify-center overflow-hidden rounded-lg border px-1 text-[11px] font-bold ${RHYTHM_ACCENTS[block.accent]}`}
              >
                <span className="truncate">{block.role}</span>
              </div>
            );
          })}
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          {profile.rhythm.map((block) => (
            <div key={block.id} className="rounded-xl border border-line bg-subtle/60 p-3.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-bold text-ink">{block.role}</span>
                <span className="inline-flex items-center gap-1 text-[11px] text-muted">
                  <Eye className="size-3" /> {block.visibility}
                </span>
              </div>
              <p className="mt-1 font-mono text-xs text-brand tabular-nums">
                {fmtHour(block.startHour)} – {fmtHour(block.endHour)}
              </p>
              <p className="mt-1 text-xs text-muted">{block.title}</p>
            </div>
          ))}
        </div>

        {addingRhythm && isViewer && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newRole.title.trim()) return;
              const next: DailyRhythmBlock = {
                id: `r-${Date.now()}`,
                role: newRole.role,
                title: newRole.title.trim(),
                description: 'Custom rhythm window.',
                startHour: Math.min(22, Math.max(0, newRole.startHour)),
                endHour: Math.min(24, Math.max(newRole.startHour + 1, newRole.endHour)),
                accent: newRole.accent,
                tags: [],
                visibility: newRole.visibility,
              };
              onSaveRhythm([...profile.rhythm, next]);
              setNewRole({ ...newRole, title: '' });
              setAddingRhythm(false);
            }}
            className="grid gap-3 rounded-xl border border-line bg-canvas p-4 sm:grid-cols-4 animate-arrive"
          >
            <input
              type="text"
              required
              placeholder="Activity title"
              value={newRole.title}
              onChange={(e) => setNewRole({ ...newRole, title: e.target.value })}
              className={`${inputCls} sm:col-span-2`}
            />
            <select
              value={newRole.role}
              onChange={(e) => setNewRole({ ...newRole, role: e.target.value })}
              className={inputCls}
            >
              <option>Student</option>
              <option>Athlete</option>
              <option>Researcher</option>
              <option>Developer</option>
              <option>Esports</option>
            </select>
            <ActionButton type="submit" variant="primary">
              Save
            </ActionButton>
          </form>
        )}
      </section>

      {/* BoardUI-inspired KPI Stat Strip (100% real profile data) */}
      <section aria-label="Builder metrics" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiStatCard
          label="Impact Score"
          value={personOverride?.impactScore ?? 56.0}
          decimals={1}
          hint="Anti-gaming weighted"
          accentClass="text-brand"
        />
        <KpiStatCard
          label="Active Days"
          value={totalActiveDays}
          hint="Last 14 weeks"
        />
        <KpiStatCard
          label="Consistency"
          value={consistencyPct}
          suffix="%"
          hint="18-day streak"
          accentClass="text-mint"
        />
        <KpiStatCard
          label="Shipped Builds"
          value={personOverride?.shippedCount ?? SEED_FUNNEL.shippedProjects}
          hint="Verified proof"
        />
      </section>

      {/* Activity Streak Heatmap (EvilCharts-inspired interactive tooltips) */}
      <section className="bento-lazy surface-card rounded-[20px] p-5">
        <InteractiveActivityHeatmap heatmap={heatmap} heatColor={heatColor} />
      </section>

      {/* 4-Tier Verified Proof Badges */}
      <section className="bento-lazy surface-card rounded-[20px] p-5 space-y-3.5">
        <div>
          <h2 className="font-display text-lg font-bold text-ink">Verified Proof Badges</h2>
          <p className="text-xs text-muted">Tap any medallion to inspect its proof ID, unlock date, and rarity.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {SEED_BADGES.map((badge) => (
            <ProofBadgeMedallion key={badge.id} badge={badge} onClick={() => onSelectBadge(badge)} />
          ))}
        </div>
      </section>

      {/* Private Analytics vs Scoped Hub League Toggle */}
      {isViewer && (
        <section className="bento-lazy space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-lg font-bold text-ink">Growth & Accountability</h2>
            <SegmentedTabs
              label="Profile insights"
              items={['Private Analytics', 'Hub League'] as const}
              value={sectionTab}
              onChange={setSectionTab}
              compact
            />
          </div>

          {sectionTab === 'Private Analytics' ? (
            <div className="grid gap-4 lg:grid-cols-2">
              {/* Conversion Funnel */}
              <div className="surface-card rounded-2xl p-5 space-y-4">
                <div>
                  <h3 className="font-display text-base font-bold text-ink">Private Conversion Funnel</h3>
                  <p className="text-xs text-muted">Visible only to you — measures real shipping, not likes.</p>
                </div>
                <InteractiveFunnelChart
                  steps={[
                    { label: 'Posts Viewed', val: SEED_FUNNEL.viewed, pct: 100, note: 'baseline' },
                    { label: 'Outreach Sent', val: SEED_FUNNEL.outreach, pct: Math.max(12, funnelRates.outreachRate), note: `${funnelRates.outreachRate}% rate` },
                    { label: 'Positive Replies', val: SEED_FUNNEL.responses, pct: Math.max(10, funnelRates.responseRate), note: `${funnelRates.responseRate}% reply` },
                    { label: 'Mutual Collabs', val: SEED_FUNNEL.confirmedCollabs, pct: Math.max(8, funnelRates.collabRate), note: `${funnelRates.collabRate}% match` },
                    { label: 'Shipped Projects', val: SEED_FUNNEL.shippedProjects, pct: Math.max(6, funnelRates.shipRate), note: `${funnelRates.shipRate}% shipped` },
                  ]}
                />
              </div>

              {/* 8-Hour Wellbeing & Anti-Gaming Impact Score */}
              <div className="space-y-4">
                <div className="surface-card rounded-2xl p-5 space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display text-base font-bold text-ink">Daily Wellbeing Monitor</h3>
                      <p className="text-xs text-muted">{wellbeing.headline}</p>
                    </div>
                    <span className="font-mono text-lg font-bold text-mint tabular-nums">
                      <AnimatedNumber value={wellbeing.totalHours} decimals={1} />h / {wellbeing.limitHours}h
                    </span>
                  </div>

                  <WellbeingSparkBar
                    buildingMinutes={wellbeing.buildingMinutes}
                    scrollingMinutes={wellbeing.scrollingMinutes}
                    limitHours={wellbeing.limitHours}
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
                    <span>
                      Building: <strong className="font-mono text-ink tabular-nums"><AnimatedNumber value={wellbeing.buildingMinutes} />m</strong>
                      <span aria-hidden="true"> · </span>
                      Scrolling: <strong className="font-mono text-ink tabular-nums"><AnimatedNumber value={wellbeing.scrollingMinutes} />m</strong>
                    </span>
                    <button
                      type="button"
                      onClick={onOpenWellbeingModal}
                      className="font-semibold text-brand hover:underline"
                    >
                      Preview 8h nudge
                    </button>
                  </div>
                </div>

                {/* Anti-Gaming Impact Comparison */}
                <div className="surface-card rounded-2xl p-5 space-y-3">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="size-4 text-brand" />
                    <h3 className="font-display text-base font-bold text-ink">Anti-Gaming Impact Model</h3>
                  </div>
                  {impactSim.map((row, rIdx) => (
                    <div key={row.label} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium text-ink">{row.label}</span>
                        <span className="font-mono text-muted tabular-nums">
                          <AnimatedNumber value={row.score} decimals={1} /> pts
                        </span>
                      </div>
                      <AnimatedBar
                        pct={Math.min(100, (row.score / 70) * 100)}
                        colorClass={row.tone}
                        delay={rIdx * 0.06}
                        label={row.label}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="surface-card overflow-hidden rounded-2xl">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3.5">
                <div className="flex items-center gap-2">
                  <Trophy className="size-4 text-warning" />
                  <h3 className="font-display text-sm font-bold text-ink">
                    GBU Builders Cohort · Weekly League (Top 6 of 30)
                  </h3>
                </div>
                <span className="text-xs text-muted">Scoped cohort — resets Monday</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[540px] border-collapse text-left">
                  <thead>
                    <tr className="border-b border-line bg-subtle/40 text-[10.5px] font-bold uppercase tracking-wider text-muted">
                      <th scope="col" className="py-2.5 pl-5 pr-2">Rank</th>
                      <th scope="col" className="px-3 py-2.5">Builder</th>
                      <th scope="col" className="px-3 py-2.5">Hub</th>
                      <th scope="col" className="px-3 py-2.5 text-right">Shipped</th>
                      <th scope="col" className="py-2.5 pl-3 pr-5 text-right">Weekly Impact</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {SEED_COHORT.map((member, idx) => {
                      const topScore = Math.max(1, ...SEED_COHORT.map((m) => m.weeklyImpact));
                      return (
                        <tr
                          key={member.id}
                          className={`transition-colors ${
                            member.isViewer ? 'bg-action/10 hover:bg-action/14' : 'hover:bg-subtle/60'
                          }`}
                        >
                          <td className="py-3 pl-5 pr-2 font-mono text-xs font-bold tabular-nums">
                            <span
                              className={`inline-grid size-6 place-items-center rounded-md ${
                                idx === 0
                                  ? 'bg-warning/18 text-warning'
                                  : idx === 1
                                  ? 'bg-raised text-ink'
                                  : idx === 2
                                  ? 'bg-brand/14 text-brand'
                                  : 'text-muted'
                              }`}
                            >
                              {idx + 1}
                            </span>
                          </td>
                          <td className="px-3 py-3">
                            <div className="flex items-center gap-2.5">
                              <OverlapAvatar src={member.photo} name={member.name} size={32} />
                              <span className="truncate font-display text-sm font-bold text-ink">
                                {member.name}
                              </span>
                            </div>
                          </td>
                          <td className="px-3 py-3 text-xs text-muted">{member.hub}</td>
                          <td className="px-3 py-3 text-right font-mono text-xs text-ink tabular-nums">
                            {member.shipped}
                          </td>
                          <td className="py-3 pl-3 pr-5">
                            <div className="ml-auto flex w-28 flex-col items-end gap-1">
                              <span className="font-mono text-sm font-bold text-ink tabular-nums">
                                <AnimatedNumber value={member.weeklyImpact} />
                              </span>
                              <div className="w-full">
                                <AnimatedBar
                                  pct={(member.weeklyImpact / topScore) * 100}
                                  colorClass={member.isViewer ? 'bg-brand' : 'bg-mint'}
                                  heightClass="h-1"
                                  delay={idx * 0.04}
                                />
                              </div>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}

export default ProfileView;
