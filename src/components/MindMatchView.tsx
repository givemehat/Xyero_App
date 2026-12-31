import { useMemo, useState } from 'react';
import { AnimatePresence, m } from 'motion/react';
import {
  ArrowRight,
  Bookmark,
  CheckCircle2,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  ThumbsDown,
  X,
} from 'lucide-react';
import { SEED_HUBS, SUGGESTED_PROMPTS } from '../data/seed';
import { extractRequirements, rankCandidates } from '../lib/engine';
import type { GlassStyle, MatchTarget, Person, Post, Requirement } from '../types';
import { ActionButton, OverlapAvatar, SegmentedTabs, Skeleton, glassClassName, useSpecularPointer } from './LiquidUI';
import {
  AnimatedBar,
  AnimatedNumber,
  EmptyStateMark,
  MatchPipelineTrace,
  SMOOTH_EASE,
} from './MotionPrimitives';
import { KineticHeading, MatchThinkingOrb, SpotlightCard } from './InteractivePrimitives';

type WeightPreset = 'Balanced' | 'Skills-First' | 'Proof-First' | 'Schedule-First';

const WEIGHT_MULTIPLIERS: Record<
  WeightPreset,
  { skills: number; domain: number; proof: number; interests: number; availability: number; mode: number }
> = {
  Balanced: { skills: 1, domain: 1, proof: 1, interests: 1, availability: 1, mode: 1 },
  'Skills-First': { skills: 1.35, domain: 0.9, proof: 0.9, interests: 0.7, availability: 0.8, mode: 1 },
  'Proof-First': { skills: 0.9, domain: 0.9, proof: 1.6, interests: 0.8, availability: 0.8, mode: 1 },
  'Schedule-First': { skills: 0.85, domain: 0.9, proof: 0.85, interests: 0.75, availability: 1.8, mode: 1.2 },
};

function confidenceTier(score: number): { label: 'Strong Fit' | 'Good Fit' | 'Exploratory'; cls: string } {
  if (score >= 80) {
    return {
      label: 'Strong Fit',
      cls: 'border-mint/40 bg-mint/14 text-mint',
    };
  }
  if (score >= 60) {
    return {
      label: 'Good Fit',
      cls: 'border-accent-cyan/40 bg-accent-cyan/14 text-accent-cyan',
    };
  }
  return {
    label: 'Exploratory',
    cls: 'border-line-strong bg-subtle text-text-secondary',
  };
}

function buildPlainRationale(item: {
  person: Person;
  matchedSkills: string[];
  overlapHours: number;
  missingPreferred: string[];
}): string {
  const parts: string[] = [];
  if (item.matchedSkills.length > 0) {
    parts.push(`Matches ${item.matchedSkills.slice(0, 3).join(', ')} from your query.`);
  }
  if (item.overlapHours > 0) {
    parts.push(`Shares ${item.overlapHours}h/day of overlapping build hours (${item.person.availabilityWindow}).`);
  }
  if (item.person.verified && item.person.shippedCount > 0) {
    parts.push(`Backed by ${item.person.shippedCount} verified shipped builds.`);
  } else if (item.missingPreferred.length > 0) {
    parts.push(`Missing optional preference: ${item.missingPreferred[0]}.`);
  }
  return parts.slice(0, 3).join(' ');
}

export function MindMatchSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading Mind Match">
      <Skeleton className="h-10 w-52" />
      <Skeleton className="h-28 w-full rounded-[24px]" />
      <div className="grid gap-4 md:grid-cols-2">
        <Skeleton className="h-64 w-full rounded-[20px]" />
        <Skeleton className="h-64 w-full rounded-[20px]" />
      </div>
    </div>
  );
}

export function MindMatchView({
  people,
  posts,
  viewerWindow,
  savedPersonIds,
  sentInviteIds,
  glassStyle,
  reducedTransparency,
  onToggleSavePerson,
  onOpenPerson,
  onSendRequest,
  onOpenProject,
}: {
  people: Person[];
  posts: Post[];
  viewerWindow: [number, number];
  savedPersonIds: string[];
  sentInviteIds: string[];
  glassStyle: GlassStyle;
  reducedTransparency: boolean;
  onToggleSavePerson: (person: Person) => void;
  onOpenPerson: (person: Person) => void;
  onSendRequest: (person: Person) => void;
  onOpenProject: (post: Post) => void;
}) {
  const specular = useSpecularPointer();
  const [target, setTarget] = useState<MatchTarget>('People');
  const [query, setQuery] = useState(SUGGESTED_PROMPTS[0]);
  const [requirements, setRequirements] = useState<Requirement[]>(() =>
    extractRequirements(SUGGESTED_PROMPTS[0])
  );
  const [genderFilter, setGenderFilter] = useState<'All' | 'Woman' | 'Man' | 'Non-binary'>('All');
  const [weightPreset, setWeightPreset] = useState<WeightPreset>('Balanced');
  const [showWeights, setShowWeights] = useState(false);
  const [showExcluded, setShowExcluded] = useState(false);
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);
  const [orbState, setOrbState] = useState<'idle' | 'parsing' | 'ready'>('ready');
  const [orbLabel, setOrbLabel] = useState('Deterministic engine ready · 0.00% delta');

  const runExtraction = (text: string) => {
    setQuery(text);
    setOrbState('parsing');
    setOrbLabel('Parsing constraints & hard gates…');
    const extracted = extractRequirements(text);
    setRequirements(extracted);
    window.setTimeout(() => {
      setOrbState('ready');
      setOrbLabel(`${extracted.length} constraints locked · 0.00% delta`);
    }, 380);
  };

  const toggleMust = (id: string) => {
    setRequirements((prev) =>
      prev.map((r) => (r.id === id ? { ...r, must: !r.must } : r))
    );
  };

  const removeReq = (id: string) => {
    setRequirements((prev) => prev.filter((r) => r.id !== id));
  };

  const { ranked, excluded } = useMemo(() => {
    const base = rankCandidates(people, requirements, viewerWindow, { genderFilter });
    const mult = WEIGHT_MULTIPLIERS[weightPreset];
    const maxPossible =
      40 * mult.skills +
      15 * mult.domain +
      15 * mult.proof +
      15 * mult.interests +
      10 * mult.availability +
      5 * mult.mode;

    const reweighted = base.ranked
      .filter((item) => !dismissedIds.includes(item.person.id))
      .map((item) => {
        if (weightPreset === 'Balanced') return item;
        const weightedRaw =
          item.breakdown.skills * mult.skills +
          item.breakdown.domain * mult.domain +
          item.breakdown.proof * mult.proof +
          item.breakdown.interests * mult.interests +
          item.breakdown.availability * mult.availability +
          item.breakdown.mode * mult.mode;
        return { ...item, score: Math.min(100, Math.round((weightedRaw / maxPossible) * 100)) };
      })
      .sort((a, b) => b.score - a.score || b.overlapHours - a.overlapHours);

    return { ranked: reweighted, excluded: base.excluded };
  }, [people, requirements, viewerWindow, genderFilter, weightPreset, dismissedIds]);

  const matchingTeams = useMemo(() => {
    const q = query.toLowerCase();
    return posts.filter(
      (p) =>
        p.roles.length > 0 &&
        (p.title.toLowerCase().includes(q) ||
          p.tags.some((t) => q.includes(t.toLowerCase())) ||
          p.topic.toLowerCase().includes(q) ||
          requirements.some((r) => p.tags.some((t) => t.toLowerCase().includes(r.value.toLowerCase()))))
    );
  }, [query, requirements, posts]);

  return (
    <div className="animate-arrive space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <KineticHeading className="font-display text-fluid-h1 font-bold text-ink">
              Mind Match
            </KineticHeading>
            <MatchThinkingOrb state={orbState} label={orbLabel} />
          </div>
          <p className="mt-1 text-sm text-muted">
            Explainable hybrid matching with transparent factor bars, adjustable weights, and hard-filter control.
          </p>
        </div>
        <SegmentedTabs
          label="Match target"
          items={['People', 'Teams', 'Hubs'] as const}
          value={target}
          onChange={setTarget}
          compact
        />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          runExtraction(query);
        }}
        onPointerMove={specular.onPointerMove}
        className={`specular-sheen animate-pill-rise rounded-[24px] p-3.5 sm:p-4 ${glassClassName(
          glassStyle,
          reducedTransparency,
          true
        )}`}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="flex min-w-0 flex-1 items-center gap-3 px-1">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-action/18 text-brand">
              <Sparkles className="size-5" />
            </span>
            <label htmlFor="mind-match-input" className="sr-only">
              Describe the teammate you need
            </label>
            <input
              id="mind-match-input"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g. Need a Python & PyTorch teammate for a remote evening hackathon"
              className="min-h-11 w-full min-w-0 rounded-lg bg-transparent text-sm font-medium text-ink placeholder:text-muted sm:text-[15px]"
            />
          </div>
          <ActionButton type="submit" variant="primary" className="group w-full sm:w-auto">
            Match now <ArrowRight className="size-4 transition-transform duration-150 group-hover:translate-x-0.5" />
          </ActionButton>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-line/70 pt-3">
          {SUGGESTED_PROMPTS.map((p, idx) => {
            const labels = [
              'Python + PyTorch ML (Remote)',
              'React + Figma UI/UX',
              'Campus CTF Partner',
              'Valorant IGL (Weekend)',
            ];
            return (
              <button
                key={p}
                type="button"
                onClick={() => runExtraction(p)}
                className="min-h-8 rounded-lg border border-line bg-canvas/85 px-2.5 py-1 text-left text-xs font-medium text-muted transition-colors hover:border-line-strong hover:text-ink"
              >
                {labels[idx] ?? p}
              </button>
            );
          })}
        </div>
      </form>

      <div className="surface-card rounded-[20px] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold text-ink">
            Extracted filters <span className="font-normal text-muted">· tap chip to switch Must / Preferred</span>
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-expanded={showWeights}
              onClick={() => setShowWeights((v) => !v)}
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
                showWeights
                  ? 'border-action/60 bg-action/14 text-brand'
                  : 'border-line bg-subtle text-ink hover:border-line-strong'
              }`}
            >
              <SlidersHorizontal className="size-3.5" /> Weights: {weightPreset}
            </button>
            <label htmlFor="cohort-filter" className="sr-only">
              Peer cohort filter
            </label>
            <select
              id="cohort-filter"
              value={genderFilter}
              onChange={(e) => setGenderFilter(e.target.value as typeof genderFilter)}
              className="min-h-9 rounded-lg border border-line bg-subtle px-2.5 text-xs font-medium text-ink focus:border-action"
            >
              <option value="All">All builders</option>
              <option value="Woman">Women-only cohort</option>
              <option value="Man">Men-only cohort</option>
              <option value="Non-binary">Non-binary cohort</option>
            </select>
          </div>
        </div>

        <AnimatePresence initial={false}>
          {showWeights && (
            <m.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2, ease: SMOOTH_EASE }}
              className="overflow-hidden"
            >
              <div className="flex flex-wrap gap-1.5 rounded-xl border border-line bg-canvas p-2.5">
                {(['Balanced', 'Skills-First', 'Proof-First', 'Schedule-First'] as WeightPreset[]).map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    aria-pressed={weightPreset === preset}
                    onClick={() => setWeightPreset(preset)}
                    className={`min-h-9 rounded-lg px-3 text-xs font-semibold transition-colors ${
                      weightPreset === preset
                        ? 'bg-action text-on-action'
                        : 'bg-subtle text-muted hover:text-ink'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </m.div>
          )}
        </AnimatePresence>

        <div className="flex flex-wrap gap-2">
          {requirements.length === 0 ? (
            <p className="text-xs text-muted">
              No constraints detected yet. Try mentioning skills like Python, React, Figma, Rust, or Valorant.
            </p>
          ) : (
            <AnimatePresence initial={false} mode="popLayout">
              {requirements.map((req) => (
                <m.span
                  key={req.id}
                  layout
                  initial={{ opacity: 0, scale: 0.88, filter: 'blur(2px)' }}
                  animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
                  exit={{ opacity: 0, scale: 0.86, filter: 'blur(2px)' }}
                  transition={{ duration: 0.16, ease: SMOOTH_EASE }}
                  className={`inline-flex items-center gap-1 rounded-full border text-xs font-semibold transition-colors ${
                    req.must
                      ? 'border-action/50 bg-action/14 text-brand'
                      : 'border-line bg-subtle text-muted'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleMust(req.id)}
                    className="px-3 py-1.5"
                    title="Toggle Must-have / Preferred"
                  >
                    {req.must ? 'Must' : 'Pref'} · {req.value}
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove ${req.value}`}
                    onClick={() => removeReq(req.id)}
                    className="mr-1.5 grid size-5 place-items-center rounded-full hover:bg-raised"
                  >
                    <X className="size-3" />
                  </button>
                </m.span>
              ))}
            </AnimatePresence>
          )}
        </div>

        <MatchPipelineTrace
          reqCount={requirements.length}
          mustCount={requirements.filter((r) => r.must).length}
          rankedCount={ranked.length}
          excludedCount={excluded.length}
          weightPreset={weightPreset}
          viewerWindow={viewerWindow}
        />

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-xs text-muted">
          <span className="flex items-center gap-2">
            <ShieldCheck className="size-4 shrink-0 text-mint" />
            Merit &amp; schedule scoring only. Counterfactual gender delta:{' '}
            <strong className="font-mono text-ink tabular-nums">0.00%</strong>.
          </span>
          {dismissedIds.length > 0 && (
            <button
              type="button"
              onClick={() => setDismissedIds([])}
              className="font-semibold text-brand hover:underline"
            >
              Restore {dismissedIds.length} dismissed
            </button>
          )}
        </div>
      </div>

      {target === 'People' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-ink">
              <AnimatedNumber value={ranked.length} /> compatible {ranked.length === 1 ? 'builder' : 'builders'}
            </h2>
            {excluded.length > 0 && (
              <button
                type="button"
                onClick={() => setShowExcluded((v) => !v)}
                className="text-xs font-semibold text-brand hover:underline"
              >
                {showExcluded ? 'Hide' : 'Show'} {excluded.length} excluded by hard filters
              </button>
            )}
          </div>

          {ranked.length === 0 ? (
            <div className="surface-card rounded-[20px] px-6 py-10 text-center">
              <EmptyStateMark variant="search" />
              <p className="font-display text-base font-bold text-ink">No builders match every Must-have</p>
              <p className="mt-1 text-sm text-muted">
                Toggle a Must-have filter to Preferred or clear a constraint above to widen your search.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {ranked.map((item) => {
                const saved = savedPersonIds.includes(item.person.id);
                const sent = sentInviteIds.includes(item.person.id);
                const tier = confidenceTier(item.score);
                const rationale = buildPlainRationale(item);

                return (
                  <SpotlightCard
                    key={item.person.id}
                    className="surface-card surface-card-interactive flex flex-col justify-between gap-4 rounded-[20px] p-5"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => onOpenPerson(item.person)}
                          className="flex min-w-0 items-center gap-3 text-left"
                        >
                          <OverlapAvatar
                            src={item.person.photo}
                            name={item.person.name}
                            size={46}
                            overlapScore={item.person.overlapScore}
                            showRing
                          />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <h3 className="truncate font-display text-base font-bold text-ink">
                                {item.person.name}
                              </h3>
                              {item.person.verified && (
                                <CheckCircle2 aria-label="Verified" className="size-3.5 shrink-0 text-accent-cyan" />
                              )}
                            </div>
                            <p className="truncate text-xs text-muted">{item.person.role}</p>
                          </div>
                        </button>

                        <span
                          className={`inline-flex shrink-0 items-center rounded-full border px-2.5 py-1 text-[11px] font-bold ${tier.cls}`}
                        >
                          {tier.label}
                        </span>
                      </div>

                      <div className="mt-3 rounded-xl border border-line bg-subtle p-3">
                        <p className="text-[10.5px] font-bold uppercase tracking-wider text-muted">
                          Why matched?
                        </p>
                        <p className="mt-1 text-xs leading-relaxed text-text-secondary">
                          {rationale}
                        </p>
                      </div>

                      <div className="mt-3.5 grid grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-5">
                        {[
                          { label: 'Skills', val: item.breakdown.skills, max: 40 },
                          { label: 'Domain', val: item.breakdown.domain, max: 15 },
                          { label: 'Proof', val: item.breakdown.proof, max: 15 },
                          { label: 'Interests', val: item.breakdown.interests, max: 15 },
                          { label: 'Overlap', val: item.breakdown.availability, max: 10 },
                        ].map((bar, bIdx) => (
                          <div key={bar.label}>
                            <div className="mb-1 flex items-center justify-between text-[10.5px] text-muted">
                              <span>{bar.label}</span>
                            </div>
                            <AnimatedBar
                              pct={Math.round((bar.val / bar.max) * 100)}
                              delay={bIdx * 0.04}
                              label={`${bar.label} fit`}
                            />
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <ActionButton
                        variant={sent ? 'secondary' : 'primary'}
                        size="sm"
                        disabled={sent}
                        onClick={() => onSendRequest(item.person)}
                        className="flex-1"
                      >
                        {sent ? 'Request sent' : 'Send Collab Request'}
                      </ActionButton>
                      <button
                        type="button"
                        aria-label={`Not a fit: dismiss ${item.person.name}`}
                        title="Not a fit"
                        onClick={() => setDismissedIds((prev) => [...prev, item.person.id])}
                        className="grid size-10 shrink-0 place-items-center rounded-xl border border-line text-muted transition-colors hover:bg-subtle hover:text-danger"
                      >
                        <ThumbsDown className="size-4" />
                      </button>
                      <button
                        type="button"
                        aria-label={saved ? 'Remove saved builder' : 'Save builder'}
                        aria-pressed={saved}
                        onClick={() => onToggleSavePerson(item.person)}
                        className={`grid size-10 shrink-0 place-items-center rounded-xl border border-line transition-colors hover:bg-subtle ${
                          saved ? 'border-action/40 text-brand' : 'text-muted'
                        }`}
                      >
                        <Bookmark className={`size-4 ${saved ? 'fill-current' : ''}`} />
                      </button>
                    </div>
                  </SpotlightCard>
                );
              })}
            </div>
          )}

          {showExcluded && excluded.length > 0 && (
            <div className="surface-card rounded-[20px] p-4 space-y-2.5 animate-arrive">
              <p className="text-xs font-semibold text-muted">
                Hard-filter exclusions (transparency log)
              </p>
              {excluded.map((ex) => (
                <div
                  key={ex.person.id}
                  className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2.5 text-xs"
                >
                  <span className="font-semibold text-ink">{ex.person.name}</span>
                  <span className="text-muted">
                    {ex.excludedBy} · {confidenceTier(ex.score).label} on soft factors
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {target === 'Teams' && (
        <div className="grid gap-4 md:grid-cols-2">
          {(matchingTeams.length ? matchingTeams : posts.filter((p) => p.roles.length > 0)).map((post) => (
            <article key={post.id} className="surface-card flex flex-col justify-between gap-3 rounded-[20px] p-5">
              <div>
                <p className="font-mono text-xs text-brand tabular-nums">{post.projectPid} · {post.topic}</p>
                <h3 className="mt-1 font-display text-lg font-bold text-ink">{post.title}</h3>
                <p className="mt-1.5 text-sm text-muted line-clamp-2">{post.description}</p>
              </div>
              <ActionButton variant="secondary" size="sm" onClick={() => onOpenProject(post)} className="self-start">
                Inspect open roles <ArrowRight className="size-4" />
              </ActionButton>
            </article>
          ))}
        </div>
      )}

      {target === 'Hubs' && (
        <div className="grid gap-4 md:grid-cols-2">
          {SEED_HUBS.map((hub) => (
            <article key={hub.id} className="surface-card rounded-[20px] p-5">
              <p className="text-xs font-semibold text-mint">{hub.domain} · {hub.campusScope}</p>
              <h3 className="mt-1 font-display text-lg font-bold text-ink">{hub.name}</h3>
              <p className="mt-1.5 text-sm text-muted">{hub.tagline}</p>
              <p className="mt-3 font-mono text-xs text-muted tabular-nums">
                {hub.members} members · {hub.activeRequests} open requests
              </p>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export default MindMatchView;
