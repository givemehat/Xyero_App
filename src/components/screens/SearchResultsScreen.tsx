import { useMemo, useState, type FormEvent } from 'react';
import { Clock, Search, Trash2, X } from 'lucide-react';
import { SEED_EVENTS, SEED_HUBS } from '../../data/seed';
import type { DomainTopic, NormalizedCommentsState, Person, Post } from '../../types';
import { profilePath, projectPath } from '../../lib/router';
import { OverlapAvatar } from '../LiquidUI';

interface SearchResultsScreenProps {
  initialQuery: string;
  people: Person[];
  posts: Post[];
  commentsState: NormalizedCommentsState;
  recentSearches: string[];
  onCommitSearch: (query: string) => void;
  onClearRecent: () => void;
  onNavigate: (path: string) => void;
}

type SearchTab = 'Projects' | 'People' | 'Hubs' | 'Events' | 'Comments';
const TABS: SearchTab[] = ['Projects', 'People', 'Hubs', 'Events', 'Comments'];
const DOMAINS: Array<'All' | DomainTopic> = [
  'All',
  'AI/ML',
  'Web Dev',
  'Cybersecurity',
  'Hackathons',
  'Esports',
  'Sports',
  'Research',
  'Design',
];

export default function SearchResultsScreen({
  initialQuery,
  people,
  posts,
  commentsState,
  recentSearches,
  onCommitSearch,
  onClearRecent,
  onNavigate,
}: SearchResultsScreenProps) {
  const [draft, setDraft] = useState(initialQuery);
  const [activeQuery, setActiveQuery] = useState(initialQuery);
  const [tab, setTab] = useState<SearchTab>('Projects');
  const [domain, setDomain] = useState<'All' | DomainTopic>('All');
  const [mode, setMode] = useState<'All' | 'Remote' | 'Hybrid' | 'Campus'>('All');
  const [sort, setSort] = useState<'Top' | 'Newest'>('Top');

  const q = activeQuery.trim().toLowerCase();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = draft.trim();
    setActiveQuery(trimmed);
    if (trimmed) onCommitSearch(trimmed);
    onNavigate(trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : '/search');
  };

  const applyRecent = (term: string) => {
    setDraft(term);
    setActiveQuery(term);
    onNavigate(`/search?q=${encodeURIComponent(term)}`);
  };

  const matchedPosts = useMemo(() => {
    const out = posts.filter((p) => {
      if (domain !== 'All' && p.topic !== domain) return false;
      if (mode !== 'All' && p.mode !== mode) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.projectPid.toLowerCase().includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
    return sort === 'Newest'
      ? [...out].sort((a, b) => b.createdAt - a.createdAt)
      : [...out].sort((a, b) => b.likes - a.likes);
  }, [posts, domain, mode, q, sort]);

  const matchedPeople = useMemo(() => {
    return people.filter((p) => {
      if (domain !== 'All' && p.domain !== domain) return false;
      if (mode !== 'All' && p.mode !== mode) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.username.toLowerCase().includes(q) ||
        p.role.toLowerCase().includes(q) ||
        p.skills.some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [people, domain, mode, q]);

  const matchedHubs = useMemo(
    () =>
      SEED_HUBS.filter((h) => {
        if (domain !== 'All' && h.domain !== domain) return false;
        if (!q) return true;
        return h.name.toLowerCase().includes(q) || h.tagline.toLowerCase().includes(q);
      }),
    [domain, q]
  );

  const matchedEvents = useMemo(
    () =>
      SEED_EVENTS.filter((ev) => {
        if (domain !== 'All' && ev.domain !== domain) return false;
        if (mode !== 'All' && ev.mode !== mode) return false;
        if (!q) return true;
        return ev.title.toLowerCase().includes(q) || ev.kind.toLowerCase().includes(q);
      }),
    [domain, mode, q]
  );

  const matchedComments = useMemo(() => {
    const all = Object.values(commentsState.byId).filter((c) => !c.deleted && !c.hidden);
    return all.filter((c) => {
      if (!q) return true;
      return c.text.toLowerCase().includes(q) || c.author.name.toLowerCase().includes(q);
    });
  }, [commentsState, q]);

  const counts: Record<SearchTab, number> = {
    Projects: matchedPosts.length,
    People: matchedPeople.length,
    Hubs: matchedHubs.length,
    Events: matchedEvents.length,
    Comments: matchedComments.length,
  };

  return (
    <div className="mx-auto max-w-[900px] space-y-6 pb-10">
      <div className="space-y-1">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-brand">
          Global Search
        </p>
        <h1 className="font-display text-2xl font-bold tracking-tight text-ink">
          {activeQuery ? `Results for “${activeQuery}”` : 'Search XYERO'}
        </h1>
      </div>

      {/* Search Form */}
      <form onSubmit={submit} className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Search projects, #XY PIDs, skills, hubs, or comments…"
            className="h-11 w-full rounded-xl border border-line bg-panel pl-10 pr-9 text-sm text-ink placeholder:text-muted/60 focus:border-brand focus:outline-none"
          />
          {draft && (
            <button
              type="button"
              aria-label="Clear search query"
              onClick={() => {
                setDraft('');
                setActiveQuery('');
                onNavigate('/search');
              }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted hover:text-ink"
            >
              <X className="size-4" />
            </button>
          )}
        </div>
        <button
          type="submit"
          className="min-h-11 rounded-xl bg-action px-4 text-sm font-semibold text-white transition-opacity hover:opacity-90"
        >
          Search
        </button>
      </form>

      {/* Recent Searches */}
      {recentSearches.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1 text-muted">
            <Clock className="size-3.5" /> Recent:
          </span>
          {recentSearches.map((term) => (
            <button
              key={term}
              type="button"
              onClick={() => applyRecent(term)}
              className="min-h-7 rounded-lg border border-line bg-subtle px-2.5 text-ink hover:border-line-strong"
            >
              {term}
            </button>
          ))}
          <button
            type="button"
            onClick={onClearRecent}
            className="ml-auto inline-flex items-center gap-1 text-muted hover:text-danger"
          >
            <Trash2 className="size-3" /> Clear
          </button>
        </div>
      )}

      {/* Tabs + Filters */}
      <div className="space-y-3 border-b border-line pb-3">
        <div className="flex gap-1 overflow-x-auto pb-1">
          {TABS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`min-h-9 shrink-0 rounded-lg px-3 text-xs font-medium transition-colors ${
                tab === t
                  ? 'bg-action/15 text-brand'
                  : 'text-muted hover:bg-subtle hover:text-ink'
              }`}
            >
              {t}{' '}
              <span className="ml-1 font-mono text-[11px] tabular-nums opacity-75">
                {counts[t]}
              </span>
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            value={domain}
            onChange={(e) => setDomain(e.target.value as 'All' | DomainTopic)}
            aria-label="Filter by domain"
            className="h-9 rounded-lg border border-line bg-panel px-2.5 text-ink"
          >
            {DOMAINS.map((d) => (
              <option key={d} value={d}>
                Domain: {d}
              </option>
            ))}
          </select>
          <select
            value={mode}
            onChange={(e) => setMode(e.target.value as 'All' | 'Remote' | 'Hybrid' | 'Campus')}
            aria-label="Filter by collaboration mode"
            className="h-9 rounded-lg border border-line bg-panel px-2.5 text-ink"
          >
            {['All', 'Remote', 'Hybrid', 'Campus'].map((m) => (
              <option key={m} value={m}>
                Mode: {m}
              </option>
            ))}
          </select>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as 'Top' | 'Newest')}
            aria-label="Sort results"
            className="h-9 rounded-lg border border-line bg-panel px-2.5 text-ink"
          >
            <option value="Top">Sort: Top</option>
            <option value="Newest">Sort: Newest</option>
          </select>
        </div>
      </div>

      {/* Results List */}
      <div className="divide-y divide-line rounded-2xl border border-line bg-panel">
        {tab === 'Projects' &&
          (matchedPosts.length === 0 ? (
            <EmptySearch text="No matching projects found." />
          ) : (
            matchedPosts.map((post) => (
              <button
                key={post.id}
                type="button"
                onClick={() => onNavigate(projectPath(post.projectPid))}
                className="flex w-full flex-col gap-1.5 p-4 text-left transition-colors hover:bg-subtle/60"
              >
                <p className="font-mono text-[11px] text-muted">
                  {post.projectPid} · {post.topic} · {post.mode} · {post.status}
                </p>
                <h2 className="font-display text-base font-bold text-ink">{post.title}</h2>
                <p className="line-clamp-2 text-xs text-muted">{post.description}</p>
              </button>
            ))
          ))}

        {tab === 'People' &&
          (matchedPeople.length === 0 ? (
            <EmptySearch text="No matching builders found." />
          ) : (
            matchedPeople.map((person) => (
              <button
                key={person.id}
                type="button"
                onClick={() => onNavigate(profilePath(person.username))}
                className="flex w-full items-center gap-3.5 p-4 text-left transition-colors hover:bg-subtle/60"
              >
                <OverlapAvatar
                  src={person.photo}
                  name={person.name}
                  size={40}
                  overlapScore={person.overlapScore}
                  showRing
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-display text-sm font-bold text-ink">{person.name}</p>
                  <p className="truncate text-xs text-muted">
                    @{person.username} · {person.role} · {person.domain}
                  </p>
                </div>
                <span className="font-mono text-xs text-mint tabular-nums">{person.overlapScore}% overlap</span>
              </button>
            ))
          ))}

        {tab === 'Hubs' &&
          (matchedHubs.length === 0 ? (
            <EmptySearch text="No matching hubs found." />
          ) : (
            matchedHubs.map((hub) => (
              <button
                key={hub.id}
                type="button"
                onClick={() => onNavigate(`/hub/${encodeURIComponent(hub.id)}`)}
                className="flex w-full items-center justify-between gap-4 p-4 text-left transition-colors hover:bg-subtle/60"
              >
                <div>
                  <p className="font-display text-sm font-bold text-ink">{hub.name}</p>
                  <p className="mt-0.5 text-xs text-muted">{hub.tagline}</p>
                </div>
                <span className="shrink-0 font-mono text-xs text-muted tabular-nums">
                  {hub.activeRequests} open
                </span>
              </button>
            ))
          ))}

        {tab === 'Events' &&
          (matchedEvents.length === 0 ? (
            <EmptySearch text="No matching events found." />
          ) : (
            matchedEvents.map((ev) => (
              <button
                key={ev.id}
                type="button"
                onClick={() =>
                  onNavigate(ev.relatedProjectPid ? projectPath(ev.relatedProjectPid) : '/explore')
                }
                className="flex w-full items-center justify-between gap-4 p-4 text-left transition-colors hover:bg-subtle/60"
              >
                <div>
                  <p className="font-mono text-[11px] text-muted">
                    {ev.kind} · {ev.dateLabel} · {ev.mode}
                  </p>
                  <p className="font-display text-sm font-bold text-ink">{ev.title}</p>
                </div>
                <span className="shrink-0 font-mono text-xs text-brand tabular-nums">
                  {ev.teamsForming} teams
                </span>
              </button>
            ))
          ))}

        {tab === 'Comments' &&
          (matchedComments.length === 0 ? (
            <EmptySearch text="No matching comments found." />
          ) : (
            matchedComments.map((c) => {
              const post = posts.find((p) => p.id === c.postId);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onNavigate(post ? projectPath(post.projectPid) : '/')}
                  className="flex w-full flex-col gap-1 p-4 text-left transition-colors hover:bg-subtle/60"
                >
                  <p className="text-xs font-semibold text-ink">
                    {c.author.name}{' '}
                    <span className="font-normal text-muted">
                      on {post ? post.projectPid : c.postId}
                    </span>
                  </p>
                  <p className="text-xs text-muted">{c.text}</p>
                </button>
              );
            })
          ))}
      </div>
    </div>
  );
}

function EmptySearch({ text }: { text: string }) {
  return <p className="p-8 text-center text-sm text-muted">{text}</p>;
}
