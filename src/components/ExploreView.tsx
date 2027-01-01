import { useId, useMemo, useState, type KeyboardEvent } from 'react';
import { AnimatePresence, m } from 'motion/react';
import { ArrowUpRight, Calendar, CheckCircle2, Lock, MapPin, Search, Users, X } from 'lucide-react';
import { SEED_EVENTS, SEED_HUBS } from '../data/seed';
import { computeOpenSlots } from '../lib/engine';
import type { CampusEvent, CampusHub, Person, Post } from '../types';
import { ActionButton, OverlapAvatar, SegmentedTabs, Skeleton, inputCls } from './LiquidUI';
import { EmptyStateMark, TACTILE_SPRING } from './MotionPrimitives';
import { KineticHeading, SpotlightCard } from './InteractivePrimitives';

type Suggestion =
  | { kind: 'People'; id: string; label: string; sub: string; person: Person }
  | { kind: 'Projects'; id: string; label: string; sub: string; post: Post }
  | { kind: 'Skills'; id: string; label: string; sub: string; skill: string };

export function ExploreSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true" aria-label="Loading Explore">
      <Skeleton className="h-10 w-48" />
      <Skeleton className="h-11 w-full rounded-xl" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Skeleton className="h-44 sm:col-span-2 rounded-[20px]" />
        <Skeleton className="h-44 rounded-[20px]" />
      </div>
    </div>
  );
}

export function ExploreView({
  campusScope,
  onCampusScopeChange,
  posts,
  people,
  joinedHubIds,
  followedIds,
  onToggleHub,
  onOpenHub,
  onToggleFollow,
  onOpenProject,
  onOpenPerson,
  hubs: hubsProp = SEED_HUBS,
  events: eventsProp = SEED_EVENTS,
  isGuest = false,
}: {
  campusScope: 'Local' | 'Global';
  onCampusScopeChange: (scope: 'Local' | 'Global') => void;
  posts: Post[];
  people: Person[];
  joinedHubIds: string[];
  followedIds: string[];
  onToggleHub: (id: string) => void;
  onOpenHub?: (hub: CampusHub) => void;
  onToggleFollow: (id: string) => void;
  onOpenProject: (post: Post) => void;
  onOpenPerson: (person: Person) => void;
  hubs?: CampusHub[];
  events?: CampusEvent[];
  isGuest?: boolean;
}) {
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const listId = useId();
  const q = query.trim().toLowerCase();

  const suggestions = useMemo<Suggestion[]>(() => {
    if (!q) return [];
    const out: Suggestion[] = [];
    for (const p of people) {
      if (p.name.toLowerCase().includes(q) || p.username.toLowerCase().includes(q)) {
        out.push({ kind: 'People', id: `p-${p.id}`, label: p.name, sub: p.role, person: p });
        if (out.filter((x) => x.kind === 'People').length >= 3) break;
      }
    }
    for (const post of posts) {
      if (post.title.toLowerCase().includes(q) || post.projectPid.toLowerCase().includes(q)) {
        out.push({ kind: 'Projects', id: `post-${post.id}`, label: post.title, sub: post.projectPid, post });
        if (out.filter((x) => x.kind === 'Projects').length >= 3) break;
      }
    }
    const skills = new Set<string>();
    for (const p of people) {
      for (const s of p.skills) {
        if (s.toLowerCase().includes(q)) skills.add(s);
      }
    }
    for (const s of Array.from(skills).slice(0, 3)) {
      out.push({ kind: 'Skills', id: `s-${s}`, label: s, sub: 'Filter by skill', skill: s });
    }
    return out;
  }, [q, people, posts]);

  const applySuggestion = (s: Suggestion) => {
    setFocused(false);
    setActiveIdx(-1);
    if (s.kind === 'People') onOpenPerson(s.person);
    else if (s.kind === 'Projects') onOpenProject(s.post);
    else setQuery(s.skill);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (!focused || suggestions.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((i) => (i + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) => (i - 1 + suggestions.length) % suggestions.length);
    } else if (e.key === 'Enter' && activeIdx >= 0) {
      e.preventDefault();
      applySuggestion(suggestions[activeIdx]);
    } else if (e.key === 'Escape') {
      setFocused(false);
      setActiveIdx(-1);
    }
  };

  const hubs = hubsProp.filter((h) => {
    if (campusScope === 'Local' && h.campusScope === 'Global' && !h.anchor) return false;
    return !q || h.name.toLowerCase().includes(q) || h.tagline.toLowerCase().includes(q);
  });

  const events = eventsProp.filter((e) => {
    if (campusScope === 'Local' && e.campusScope !== 'Local') return false;
    return !q || e.title.toLowerCase().includes(q) || e.domain.toLowerCase().includes(q);
  });

  const openProjects = posts.filter((p) => {
    const slots = computeOpenSlots(p.roles);
    if (slots === 0) return false;
    return !q || p.title.toLowerCase().includes(q) || p.projectPid.toLowerCase().includes(q) || p.tags.some((t) => t.toLowerCase().includes(q));
  });

  const filteredPeople = people.filter(
    (p) =>
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.role.toLowerCase().includes(q) ||
      p.skills.some((s) => s.toLowerCase().includes(q))
  );

  const zeroResults = hubs.length === 0 && events.length === 0 && openProjects.length === 0 && filteredPeople.length === 0;

  return (
    <div className="animate-arrive space-y-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <KineticHeading className="font-display text-fluid-h1 font-bold text-ink">
            Explore Hubs
          </KineticHeading>
          <p className="mt-1 text-sm text-muted">
            Modular Bento discovery across focused anchor communities, open builds, and active squads.
          </p>
        </div>
        <SegmentedTabs
          label="Network scope"
          items={['Local', 'Global'] as const}
          value={campusScope}
          onChange={onCampusScopeChange}
          compact
        />
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
        <label htmlFor="explore-search" className="sr-only">
          Search hubs, events, projects, or builders
        </label>
        <input
          id="explore-search"
          type="search"
          role="combobox"
          aria-expanded={focused && suggestions.length > 0}
          aria-controls={listId}
          aria-activedescendant={activeIdx >= 0 ? `${listId}-${activeIdx}` : undefined}
          value={query}
          onFocus={() => setFocused(true)}
          onBlur={() => window.setTimeout(() => setFocused(false), 120)}
          onKeyDown={handleKeyDown}
          onChange={(e) => {
            setQuery(e.target.value);
            setActiveIdx(-1);
          }}
          placeholder="Search People, Projects (#XY- IDs), or Skills…"
          className={`${inputCls} pl-10 pr-10`}
        />
        <AnimatePresence>
          {query && (
            <m.button
              type="button"
              aria-label="Clear search"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              transition={{ duration: 0.14 }}
              onClick={() => {
                setQuery('');
                setActiveIdx(-1);
              }}
              className="absolute right-2.5 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-lg text-muted transition-colors hover:bg-subtle hover:text-ink"
            >
              <X className="size-4" />
            </m.button>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {focused && suggestions.length > 0 && (
            <m.ul
              id={listId}
              role="listbox"
              aria-label="Search suggestions"
              initial={{ opacity: 0, y: -6, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4, scale: 0.985 }}
              transition={TACTILE_SPRING}
              className="absolute inset-x-0 top-12 z-30 max-h-72 overflow-y-auto rounded-2xl border border-line-strong bg-subtle p-1.5 shadow-2xl"
            >
              {suggestions.map((s, idx) => (
                <li
                  key={s.id}
                  id={`${listId}-${idx}`}
                  role="option"
                  aria-selected={idx === activeIdx}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    applySuggestion(s);
                  }}
                  className={`flex min-h-10 cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs transition-colors ${
                    idx === activeIdx ? 'bg-action/18 text-ink' : 'text-text-secondary hover:bg-raised'
                  }`}
                >
                  <span className="truncate">
                    <strong className="text-ink">{s.label}</strong>
                    <span className="ml-2 text-muted">{s.sub}</span>
                  </span>
                  <span className="rounded-md border border-line bg-canvas px-1.5 py-0.5 font-mono text-[10px] font-semibold text-brand shrink-0">
                    {s.kind}
                  </span>
                </li>
              ))}
            </m.ul>
          )}
        </AnimatePresence>
      </div>

      {zeroResults && (
        <div className="surface-card rounded-[20px] p-8 text-center">
          <EmptyStateMark variant="search" />
          <p className="font-display text-base font-bold text-ink">No results for &ldquo;{query}&rdquo;</p>
          <p className="mt-1 text-sm text-muted">
            Try switching to Global scope or searching broader terms like Python, React, or AI/ML.
          </p>
          <div className="mt-4 flex justify-center gap-2">
            <ActionButton size="sm" onClick={() => setQuery('')}>Clear search</ActionButton>
            {campusScope === 'Local' && (
              <ActionButton variant="primary" size="sm" onClick={() => onCampusScopeChange('Global')}>
                Try Global scope
              </ActionButton>
            )}
          </div>
        </div>
      )}

      {hubs.length > 0 && (
        <section aria-labelledby="anchor-hubs-heading" className="space-y-3.5">
          <h2 id="anchor-hubs-heading" className="font-display text-fluid-h2 font-bold text-ink">
            Anchor Hubs
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {hubs.map((hub, idx) => {
              const joined = !isGuest && joinedHubIds.includes(hub.id);
              const isHero = idx === 0 && hubs.length >= 3;
              return (
                <SpotlightCard
                  key={hub.id}
                  className={`surface-card surface-card-interactive flex flex-col justify-between gap-4 rounded-[20px] p-5 ${
                    isHero
                      ? 'sm:col-span-2 bg-[radial-gradient(ellipse_at_top_right,rgba(129,140,248,0.16),transparent_60%),var(--xyero-bg-surface-1)] border-line-strong'
                      : ''
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-muted">
                      <span className="font-semibold text-brand">{hub.domain}</span>
                      <span className="font-mono text-[11px] tabular-nums">
                        {hub.members + (joined ? 1 : 0)} builders
                      </span>
                    </div>
                    <h3 className={`mt-2 font-display font-bold text-ink ${isHero ? 'text-xl' : 'text-lg'}`}>
                      {onOpenHub ? (
                        <button
                          type="button"
                          onClick={() => onOpenHub(hub)}
                          className="text-left transition-colors hover:text-brand"
                        >
                          {hub.name}
                        </button>
                      ) : (
                        hub.name
                      )}
                    </h3>
                    <p className="mt-1.5 max-w-[60ch] text-sm leading-relaxed text-muted">{hub.tagline}</p>
                    <p className="mt-3 text-xs font-medium text-mint">{hub.highlight}</p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                    <span className="font-mono text-xs text-muted tabular-nums">
                      {hub.activeRequests} open requests
                    </span>
                    <div className="flex items-center gap-2">
                      {joined ? (
                        <>
                          {onOpenHub && (
                            <ActionButton
                              variant="primary"
                              size="sm"
                              onClick={() => onOpenHub(hub)}
                            >
                              Open hub <ArrowUpRight className="size-3.5" />
                            </ActionButton>
                          )}
                          <ActionButton
                            variant="ghost"
                            size="sm"
                            onClick={() => onToggleHub(hub.id)}
                          >
                            Joined
                          </ActionButton>
                        </>
                      ) : (
                        <>
                          {onOpenHub && (
                            <ActionButton
                              variant="ghost"
                              size="sm"
                              onClick={() => onOpenHub(hub)}
                            >
                              Preview
                            </ActionButton>
                          )}
                          <ActionButton
                            variant={isGuest ? 'secondary' : 'primary'}
                            size="sm"
                            onClick={() => onToggleHub(hub.id)}
                          >
                            {isGuest && <Lock className="size-3.5 text-muted" />}
                            Join Hub
                          </ActionButton>
                        </>
                      )}
                    </div>
                  </div>
                </SpotlightCard>
              );
            })}
          </div>
        </section>
      )}

      {events.length > 0 && (
        <section aria-labelledby="events-heading" className="bento-lazy space-y-3.5">
          <h2 id="events-heading" className="font-display text-fluid-h2 font-bold text-ink">
            Upcoming Events &amp; Sprints
          </h2>
          <div className="divide-y divide-line overflow-hidden rounded-[20px] border border-line bg-panel">
            {events.map((ev) => (
              <div
                key={ev.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 transition-colors hover:bg-subtle/60 sm:px-5"
              >
                <div className="min-w-0">
                  <p className="text-xs font-medium text-muted">
                    <span className="font-semibold text-ink">{ev.kind}</span>
                    <span aria-hidden="true"> · </span>
                    {ev.domain}
                    <span aria-hidden="true"> · </span>
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="size-3" /> {ev.dateLabel}
                    </span>
                    <span aria-hidden="true"> · </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="size-3" /> {ev.mode}
                    </span>
                  </p>
                  <h3 className="mt-1 font-display text-base font-bold text-ink">{ev.title}</h3>
                  <p className="mt-0.5 text-xs text-muted">{ev.prizeOrNote}</p>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <span className="font-mono text-xs text-mint tabular-nums">
                    {ev.teamsForming} squads forming
                  </span>
                  {ev.relatedProjectPid && (
                    <button
                      type="button"
                      onClick={() => {
                        const match = posts.find((p) => p.projectPid === ev.relatedProjectPid);
                        if (match) onOpenProject(match);
                      }}
                      className="min-h-9 rounded-lg border border-line bg-subtle px-3 py-1.5 text-xs font-semibold text-ink hover:bg-raised"
                    >
                      View squad
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {openProjects.length > 0 && (
        <section aria-labelledby="market-heading" className="bento-lazy space-y-3.5">
          <h2 id="market-heading" className="font-display text-fluid-h2 font-bold text-ink">
            Open Project Marketplace
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {openProjects.map((post) => (
              <article key={post.id} className="surface-card flex flex-col justify-between gap-3 rounded-[20px] p-5">
                <div>
                  <div className="flex items-center justify-between text-xs text-muted">
                    <span className="font-mono text-brand tabular-nums">{post.projectPid}</span>
                    <span>{post.mode} · {post.commitment}</span>
                  </div>
                  <h3 className="mt-1.5 font-display text-base font-bold text-ink">{post.title}</h3>
                  <p className="mt-1 text-sm text-muted line-clamp-2">{post.description}</p>
                </div>
                <div className="flex items-center justify-between border-t border-line pt-3">
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink tabular-nums">
                    <Users className="size-3.5 text-brand" /> {computeOpenSlots(post.roles)} slots open
                  </span>
                  <ActionButton size="sm" onClick={() => onOpenProject(post)}>
                    Inspect
                  </ActionButton>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {filteredPeople.length > 0 && (
        <section aria-labelledby="builders-heading" className="bento-lazy space-y-3.5">
          <h2 id="builders-heading" className="font-display text-fluid-h2 font-bold text-ink">
            Active Builders
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filteredPeople.map((person) => {
              const following = followedIds.includes(person.id);
              return (
                <div key={person.id} className="surface-card flex flex-col justify-between gap-3 rounded-[20px] p-4">
                  <button
                    type="button"
                    onClick={() => onOpenPerson(person)}
                    className="flex min-w-0 items-center gap-3 text-left"
                  >
                    <OverlapAvatar
                      src={person.photo}
                      name={person.name}
                      size={42}
                      overlapScore={person.overlapScore}
                      showRing
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1">
                        <span className="truncate font-display text-sm font-bold text-ink">{person.name}</span>
                        {person.verified && <CheckCircle2 className="size-3.5 shrink-0 text-accent-cyan" />}
                      </div>
                      <p className="truncate text-xs text-muted">{person.campus}</p>
                    </div>
                  </button>
                  <p className="text-xs text-muted">{person.skills.slice(0, 3).join(' · ')}</p>
                  <ActionButton
                    variant={following ? 'secondary' : 'ghost'}
                    size="sm"
                    onClick={() => onToggleFollow(person.id)}
                    className="w-full"
                  >
                    {following ? 'Following' : 'Follow'}
                  </ActionButton>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}

export default ExploreView;
