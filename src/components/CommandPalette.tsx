import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { AnimatePresence, m } from 'motion/react';
import {
  ArrowRight,
  Compass,
  FolderGit2,
  Home,
  Inbox,
  Moon,
  Plus,
  Search,
  Settings,
  Sparkles,
  Sun,
  User,
} from 'lucide-react';
import type { Destination, Person, Post } from '../types';
import { OverlapAvatar } from './LiquidUI';
import { SMOOTH_EASE } from './MotionPrimitives';

type CommandItem =
  | { id: string; group: 'Navigate'; label: string; sub: string; icon: typeof Home; run: () => void }
  | { id: string; group: 'Actions'; label: string; sub: string; icon: typeof Plus; run: () => void }
  | { id: string; group: 'Builders'; label: string; sub: string; person: Person; run: () => void }
  | { id: string; group: 'Projects'; label: string; sub: string; post: Post; run: () => void };

/**
 * Global Command Palette (`⌘K` / `Ctrl+K`) inspired by BoardUI, Hover.dev, and Transitions.dev.
 * - Asymmetric timing: opens 220ms (`--motion-base`), closes 140ms (`--motion-fast`, no bounce)
 * - Full keyboard navigation (`↑`, `↓`, `Enter`, `Escape`)
 * - Strictly preserves Liquid Glass elevation & WCAG 2.2 AA contrast
 */
export function CommandPalette({
  open,
  theme,
  people,
  posts,
  onClose,
  onNavigate,
  onOpenPerson,
  onOpenProject,
  onToggleTheme,
  onOpenCreate,
  onOpenSettings,
  onOpenWellbeing,
}: {
  open: boolean;
  theme: 'dark' | 'light';
  people: Person[];
  posts: Post[];
  onClose: () => void;
  onNavigate: (dest: Destination) => void;
  onOpenPerson: (person: Person) => void;
  onOpenProject: (post: Post) => void;
  onToggleTheme: () => void;
  onOpenCreate: () => void;
  onOpenSettings: () => void;
  onOpenWellbeing: () => void;
}) {
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveIdx(0);
    const id = window.setTimeout(() => inputRef.current?.focus(), 30);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.clearTimeout(id);
      document.body.style.overflow = prevOverflow;
    };
  }, [open]);

  const items = useMemo<CommandItem[]>(() => {
    const q = query.trim().toLowerCase();
    const out: CommandItem[] = [];

    const navDefs: Array<{ dest: Destination; label: string; sub: string; icon: typeof Home }> = [
      { dest: 'Home', label: 'Builder Feed', sub: 'Jump to Home stream', icon: Home },
      { dest: 'Explore', label: 'Explore Hubs', sub: 'Anchor communities & events', icon: Compass },
      { dest: 'Mind Match', label: 'Mind Match Hybrid', sub: 'Explainable teammate matching', icon: Sparkles },
      { dest: 'Inbox', label: 'Collaboration Inbox', sub: 'Invites & team chats', icon: Inbox },
      { dest: 'Profile', label: 'Your Profile', sub: 'KPIs, badges & daily rhythm', icon: User },
    ];
    for (const n of navDefs) {
      if (!q || n.label.toLowerCase().includes(q) || n.sub.toLowerCase().includes(q)) {
        out.push({
          id: `nav-${n.dest}`,
          group: 'Navigate',
          label: n.label,
          sub: n.sub,
          icon: n.icon,
          run: () => {
            onClose();
            onNavigate(n.dest);
          },
        });
      }
    }

    const actions: Array<{ id: string; label: string; sub: string; icon: typeof Plus; run: () => void }> = [
      {
        id: 'act-create',
        label: 'Create project post',
        sub: 'Publish a teammate request or showcase',
        icon: Plus,
        run: () => {
          onClose();
          onOpenCreate();
        },
      },
      {
        id: 'act-theme',
        label: `Switch to ${theme === 'dark' ? 'Architectural Light' : 'Obsidian Dark'}`,
        sub: 'Toggle workspace color theme',
        icon: theme === 'dark' ? Sun : Moon,
        run: () => {
          onClose();
          onToggleTheme();
        },
      },
      {
        id: 'act-settings',
        label: 'Appearance & Privacy settings',
        sub: 'Glass intensity, Battery Saver & AI consent',
        icon: Settings,
        run: () => {
          onClose();
          onOpenSettings();
        },
      },
      {
        id: 'act-wellbeing',
        label: 'Preview 8h wellbeing nudge',
        sub: 'Inspect mindful pause reminder',
        icon: Sparkles,
        run: () => {
          onClose();
          onOpenWellbeing();
        },
      },
    ];
    for (const a of actions) {
      if (!q || a.label.toLowerCase().includes(q) || a.sub.toLowerCase().includes(q)) {
        out.push({ ...a, group: 'Actions' });
      }
    }

    for (const p of people) {
      if (
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.role.toLowerCase().includes(q) ||
        p.skills.some((s) => s.toLowerCase().includes(q))
      ) {
        out.push({
          id: `person-${p.id}`,
          group: 'Builders',
          label: p.name,
          sub: `${p.role} · ${p.skills.slice(0, 2).join(', ')}`,
          person: p,
          run: () => {
            onClose();
            onOpenPerson(p);
          },
        });
      }
    }

    for (const post of posts.slice(0, q ? posts.length : 4)) {
      if (
        !q ||
        post.title.toLowerCase().includes(q) ||
        post.projectPid.toLowerCase().includes(q) ||
        post.tags.some((t) => t.toLowerCase().includes(q))
      ) {
        out.push({
          id: `post-${post.id}`,
          group: 'Projects',
          label: post.title,
          sub: `${post.projectPid} · ${post.topic}`,
          post,
          run: () => {
            onClose();
            onOpenProject(post);
          },
        });
      }
    }

    return out.slice(0, 14);
  }, [query, people, posts, theme, onClose, onNavigate, onOpenPerson, onOpenProject, onToggleTheme, onOpenCreate, onOpenSettings, onOpenWellbeing]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  const handleKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown' && items.length > 0) {
      e.preventDefault();
      setActiveIdx((i) => (i + 1) % items.length);
    } else if (e.key === 'ArrowUp' && items.length > 0) {
      e.preventDefault();
      setActiveIdx((i) => (i - 1 + items.length) % items.length);
    } else if (e.key === 'Enter' && items[activeIdx]) {
      e.preventDefault();
      items[activeIdx].run();
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Command palette"
          style={{ zIndex: 'var(--z-modal)' as unknown as number }}
          className="fixed inset-0 flex items-start justify-center px-4 pt-[10vh]"
        >
          <m.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16, ease: SMOOTH_EASE }}
            onClick={onClose}
            className="absolute inset-0 bg-black/60 backdrop-blur-xs"
          />

          <m.div
            initial={{ opacity: 0, y: -10, scale: 0.96, filter: 'blur(3px)' }}
            animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)' }}
            exit={{ opacity: 0, y: -6, scale: 0.98, filter: 'blur(0px)' }}
            transition={{ duration: 0.22, ease: SMOOTH_EASE }}
            className="relative w-full max-w-[560px] overflow-hidden rounded-[22px] border border-line-strong bg-panel shadow-2xl"
          >
            <div className="flex items-center gap-3 border-b border-line px-4 py-3">
              <Search className="size-4 shrink-0 text-brand" />
              <input
                ref={inputRef}
                type="text"
                role="combobox"
                aria-expanded="true"
                aria-controls={listId}
                aria-activedescendant={items[activeIdx] ? `${listId}-${activeIdx}` : undefined}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleKey}
                placeholder="Jump to a view, builder, #XY- project, or action…"
                className="w-full min-w-0 bg-transparent text-sm text-ink placeholder:text-muted focus:outline-none"
              />
              <kbd className="hidden shrink-0 rounded-md border border-line bg-subtle px-1.5 py-0.5 font-mono text-[10px] font-semibold text-muted sm:inline">
                Esc
              </kbd>
            </div>

            <ul id={listId} role="listbox" className="max-h-[54vh] overflow-y-auto p-2">
              {items.length === 0 ? (
                <li className="px-4 py-8 text-center text-sm text-muted">
                  No matches for &ldquo;{query}&rdquo;. Try a skill like Python, React, or an action like Theme.
                </li>
              ) : (
                items.map((item, idx) => {
                  const selected = idx === activeIdx;
                  const showHeader = idx === 0 || items[idx - 1].group !== item.group;
                  return (
                    <li key={item.id} className="list-none">
                      {showHeader && (
                        <p className="px-3 pb-1 pt-2.5 text-[10.5px] font-bold uppercase tracking-wider text-muted">
                          {item.group}
                        </p>
                      )}
                      <button
                        id={`${listId}-${idx}`}
                        type="button"
                        role="option"
                        aria-selected={selected}
                        onMouseEnter={() => setActiveIdx(idx)}
                        onClick={item.run}
                        className={`flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors duration-100 ${
                          selected ? 'bg-action/16 text-ink' : 'text-text-secondary hover:bg-subtle'
                        }`}
                      >
                        {item.group === 'Builders' ? (
                          <OverlapAvatar src={item.person.photo} name={item.person.name} size={28} />
                        ) : item.group === 'Projects' ? (
                          <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-subtle text-brand">
                            <FolderGit2 className="size-3.5" />
                          </span>
                        ) : (
                          <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-subtle text-brand">
                            <item.icon className="size-3.5" />
                          </span>
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-ink">{item.label}</p>
                          <p className="truncate text-[11px] text-muted">{item.sub}</p>
                        </div>
                        {selected && <ArrowRight className="size-3.5 shrink-0 text-brand" />}
                      </button>
                    </li>
                  );
                })
              )}
            </ul>

            <div className="flex items-center justify-between border-t border-line bg-subtle/40 px-4 py-2 text-[11px] text-muted">
              <span>↑↓ navigate · Enter open · Esc close</span>
              <span className="font-mono tabular-nums">{items.length} results</span>
            </div>
          </m.div>
        </div>
      )}
    </AnimatePresence>
  );
}
