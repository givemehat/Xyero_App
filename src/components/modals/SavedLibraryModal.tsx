import { useState } from 'react';
import { Bookmark, Search } from 'lucide-react';
import type { Person, Post, UserPreferences } from '../../types';
import { ActionButton, GlassSheet, OverlapAvatar, inputCls } from '../LiquidUI';

export function SavedLibraryModal({
  savedPosts,
  savedPeople,
  prefs,
  onClose,
  onOpenProject,
  onUnsavePost,
  onUnsavePerson,
}: {
  savedPosts: Post[];
  savedPeople: Person[];
  prefs: UserPreferences;
  onClose: () => void;
  onOpenProject: (p: Post) => void;
  onUnsavePost: (id: string) => void;
  onUnsavePerson: (id: string) => void;
}) {
  const [query, setQuery] = useState('');
  const q = query.toLowerCase().trim();
  const posts = savedPosts.filter(
    (p) =>
      !q ||
      p.title.toLowerCase().includes(q) ||
      p.tags.some((t) => t.toLowerCase().includes(q)) ||
      p.projectPid.toLowerCase().includes(q)
  );
  const people = savedPeople.filter(
    (p) =>
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.skills.some((s) => s.toLowerCase().includes(q))
  );

  return (
    <GlassSheet
      title="Saved Library"
      subtitle="Instantly searchable bookmarks — never lose a great project or builder."
      onClose={onClose}
      glassStyle={prefs.glassStyle}
      reducedTransparency={prefs.reducedTransparency}
      sheet
    >
      <div className="space-y-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter saved posts, tags, or #XY- IDs…"
            className={`${inputCls} pl-10`}
          />
        </div>

        {posts.length === 0 && people.length === 0 ? (
          <div className="rounded-xl border border-line bg-canvas/50 p-6 text-center text-sm text-muted">
            <Bookmark className="mx-auto mb-2 size-5 text-muted" />
            No saved items match your filter.
          </div>
        ) : (
          <div className="space-y-3">
            {posts.map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-canvas/50 p-3.5">
                <button type="button" onClick={() => { onClose(); onOpenProject(p); }} className="min-w-0 text-left">
                  <p className="font-mono text-[11px] text-brand tabular-nums">{p.projectPid} · {p.topic}</p>
                  <p className="truncate font-display text-sm font-bold text-ink">{p.title}</p>
                </button>
                <ActionButton variant="ghost" size="sm" onClick={() => onUnsavePost(p.id)}>
                  Remove
                </ActionButton>
              </div>
            ))}
            {people.map((person) => (
              <div key={person.id} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-canvas/50 p-3.5">
                <div className="flex min-w-0 items-center gap-3">
                  <OverlapAvatar src={person.photo} name={person.name} size={36} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold text-ink">{person.name}</p>
                    <p className="truncate text-xs text-muted">{person.role}</p>
                  </div>
                </div>
                <ActionButton variant="ghost" size="sm" onClick={() => onUnsavePerson(person.id)}>
                  Remove
                </ActionButton>
              </div>
            ))}
          </div>
        )}
      </div>
    </GlassSheet>
  );
}

export default SavedLibraryModal;
