import { useMemo, useState } from 'react';
import { Bookmark, Search, Trash2 } from 'lucide-react';
import type { Person, Post } from '../../types';
import { profilePath, projectPath } from '../../lib/router';
import { OverlapAvatar } from '../LiquidUI';

interface SavedLibraryScreenProps {
  savedPosts: Post[];
  savedPeople: Person[];
  onUnsavePost: (id: string) => void;
  onUnsavePerson: (id: string) => void;
  onNavigate: (path: string) => void;
}

type SavedTab = 'All' | 'Posts' | 'Builders';

export default function SavedLibraryScreen({
  savedPosts,
  savedPeople,
  onUnsavePost,
  onUnsavePerson,
  onNavigate,
}: SavedLibraryScreenProps) {
  const [tab, setTab] = useState<SavedTab>('All');
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();

  const posts = useMemo(
    () =>
      savedPosts.filter(
        (p) =>
          !q ||
          p.title.toLowerCase().includes(q) ||
          p.projectPid.toLowerCase().includes(q) ||
          p.topic.toLowerCase().includes(q)
      ),
    [savedPosts, q]
  );

  const people = useMemo(
    () =>
      savedPeople.filter(
        (p) =>
          !q ||
          p.name.toLowerCase().includes(q) ||
          p.role.toLowerCase().includes(q) ||
          p.username.toLowerCase().includes(q)
      ),
    [savedPeople, q]
  );

  const showPosts = tab === 'All' || tab === 'Posts';
  const showPeople = tab === 'All' || tab === 'Builders';
  const totalVisible = (showPosts ? posts.length : 0) + (showPeople ? people.length : 0);

  return (
    <div className="mx-auto max-w-[860px] space-y-6 pb-10">
      <div>
        <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-brand">
          Personal Bookmarks
        </p>
        <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-ink">
          Saved Library
        </h1>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
        <div className="flex gap-1">
          {(['All', 'Posts', 'Builders'] as SavedTab[]).map((t) => {
            const count =
              t === 'All'
                ? savedPosts.length + savedPeople.length
                : t === 'Posts'
                ? savedPosts.length
                : savedPeople.length;
            return (
              <button
                key={t}
                type="button"
                onClick={() => setTab(t)}
                className={`min-h-9 rounded-lg px-3.5 text-xs font-medium transition-colors ${
                  tab === t
                    ? 'bg-action/15 text-brand font-semibold'
                    : 'text-muted hover:bg-subtle hover:text-ink'
                }`}
              >
                {t} <span className="ml-1 font-mono tabular-nums">{count}</span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter saved items…"
            className="h-9 w-full rounded-xl border border-line bg-panel pl-9 pr-3 text-xs text-ink focus:border-brand focus:outline-none"
          />
        </div>
      </div>

      {totalVisible === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-line bg-panel p-12 text-center text-muted">
          <Bookmark className="size-7 opacity-40" />
          <p className="text-sm font-medium text-ink">No saved items yet</p>
          <p className="text-xs">Bookmark projects or builders across the feed and Mind Match.</p>
        </div>
      ) : (
        <div className="divide-y divide-line rounded-2xl border border-line bg-panel">
          {showPosts &&
            posts.map((post) => (
              <div key={post.id} className="flex items-start justify-between gap-4 p-4">
                <button
                  type="button"
                  onClick={() => onNavigate(projectPath(post.projectPid))}
                  className="min-w-0 flex-1 text-left group"
                >
                  <p className="font-mono text-[11px] text-muted">
                    {post.projectPid} · {post.topic} · {post.status}
                  </p>
                  <p className="mt-0.5 font-display text-sm font-bold text-ink group-hover:text-brand">
                    {post.title}
                  </p>
                  <p className="mt-0.5 line-clamp-1 text-xs text-muted">{post.description}</p>
                </button>
                <button
                  type="button"
                  aria-label={`Remove ${post.title} from saved`}
                  onClick={() => onUnsavePost(post.id)}
                  className="grid size-9 shrink-0 place-items-center rounded-lg text-muted hover:bg-subtle hover:text-danger"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            ))}

          {showPeople &&
            people.map((person) => (
              <div key={person.id} className="flex items-center justify-between gap-4 p-4">
                <button
                  type="button"
                  onClick={() => onNavigate(profilePath(person.username))}
                  className="flex min-w-0 flex-1 items-center gap-3 text-left group"
                >
                  <OverlapAvatar
                    src={person.photo}
                    name={person.name}
                    size={38}
                    overlapScore={person.overlapScore}
                    showRing
                  />
                  <div className="min-w-0">
                    <p className="truncate font-display text-sm font-bold text-ink group-hover:text-brand">
                      {person.name}
                    </p>
                    <p className="truncate text-xs text-muted">
                      @{person.username} · {person.role} · {person.domain}
                    </p>
                  </div>
                </button>
                <button
                  type="button"
                  aria-label={`Remove ${person.name} from saved`}
                  onClick={() => onUnsavePerson(person.id)}
                  className="grid size-9 shrink-0 place-items-center rounded-lg text-muted hover:bg-subtle hover:text-danger"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            ))}
        </div>
      )}
    </div>
  );
}
