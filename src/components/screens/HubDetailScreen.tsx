import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Compass,
  Copy,
  Globe,
  Hash,
  Lock,
  LogOut,
  MapPin,
  MessageSquare,
  Plus,
  Rocket,
  Send,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { computeOpenSlots, formatRelativeDate } from '../../lib/engine';
import { hubPath, profilePath, projectPath, type HubRouteTab } from '../../lib/router';
import type { CampusEvent, CampusHub, Person, Post, Thread } from '../../types';
import { ActionButton, OverlapAvatar } from '../LiquidUI';

const TABS: Array<{ id: HubRouteTab; label: string; icon: typeof Hash }> = [
  { id: 'overview', label: 'Overview', icon: Compass },
  { id: 'channel', label: 'Channel', icon: MessageSquare },
  { id: 'projects', label: 'Projects', icon: Rocket },
  { id: 'events', label: 'Events', icon: Calendar },
  { id: 'members', label: 'Members', icon: Users },
];

const QUICK_INTROS = [
  'Hey everyone! Just joined — looking to team up on a build this week.',
  'Sharing my stack & availability: open evenings IST for collabs.',
  'Drop your current repo or sprint if you need a teammate!',
];

interface HubDetailScreenProps {
  hub: CampusHub;
  activeTab: HubRouteTab;
  joined: boolean;
  justJoined?: boolean;
  isGuest?: boolean;
  posts: Post[];
  events: CampusEvent[];
  people: Person[];
  followedIds: string[];
  thread?: Thread;
  onTabChange: (tab: HubRouteTab) => void;
  onDismissWelcome: () => void;
  onToggleJoin: (hubId: string) => void;
  onPostMessage: (hub: CampusHub, text: string) => void;
  onOpenInboxThread: (hub: CampusHub) => void;
  onToggleFollow: (personId: string) => void;
  onOpenCreate: () => void;
  onNavigate: (path: string) => void;
}

export default function HubDetailScreen({
  hub,
  activeTab,
  joined,
  justJoined = false,
  isGuest = false,
  posts,
  events,
  people,
  followedIds,
  thread,
  onTabChange,
  onDismissWelcome,
  onToggleJoin,
  onPostMessage,
  onOpenInboxThread,
  onToggleFollow,
  onOpenCreate,
  onNavigate,
}: HubDetailScreenProps) {
  const [draft, setDraft] = useState('');
  const [copied, setCopied] = useState(false);

  const hubPosts = useMemo(
    () => posts.filter((p) => p.topic === hub.domain),
    [posts, hub.domain]
  );

  const hubEvents = useMemo(
    () => events.filter((e) => e.domain === hub.domain),
    [events, hub.domain]
  );

  const hubPeople = useMemo(() => {
    const keyword = hub.domain.toLowerCase().split('/')[0];
    return people.filter(
      (p) =>
        p.domain === hub.domain ||
        p.interests.includes(hub.domain) ||
        p.skills.some((s) => s.toLowerCase().includes(keyword))
    );
  }, [people, hub.domain]);

  const memberCount = hub.members + (joined ? 1 : 0);
  const messages = thread?.messages ?? [];

  const handleSend = (e: FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    onPostMessage(hub, draft.trim());
    setDraft('');
  };

  const handleCopyLink = async () => {
    const url = `${window.location.origin}${hubPath(hub.id, activeTab)}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // ignore clipboard fallback
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="animate-arrive mx-auto max-w-[1040px] space-y-6 pb-10">
      {/* Top Back & Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onNavigate('/explore')}
          className="inline-flex min-h-10 items-center gap-2 rounded-xl px-2.5 text-sm font-medium text-muted transition-colors hover:bg-subtle hover:text-ink"
        >
          <ArrowLeft className="size-4" />
          <span>Explore Hubs</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <ActionButton variant="secondary" size="sm" onClick={() => void handleCopyLink()}>
            {copied ? <Check className="size-3.5 text-mint" /> : <Copy className="size-3.5" />}
            {copied ? 'Link copied' : 'Copy link'}
          </ActionButton>
          {joined && !isGuest && (
            <ActionButton
              variant="secondary"
              size="sm"
              onClick={() => onOpenInboxThread(hub)}
            >
              <MessageSquare className="size-3.5" /> Open in Inbox
            </ActionButton>
          )}
        </div>
      </div>

      {/* Inline Just-Joined Welcome Banner (replaces popup) */}
      {justJoined && joined && !isGuest && (
        <div
          role="status"
          className="flex flex-col gap-3 rounded-2xl border border-mint/35 bg-mint/10 p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl bg-mint/20 text-mint">
              <Sparkles className="size-4" />
            </span>
            <div className="min-w-0">
              <p className="font-display text-sm font-bold text-ink">
                Welcome to {hub.name} — you&apos;re in.
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-muted">
                This is your dedicated hub page on both PC and Android. Your channel is also synced inside{' '}
                <strong className="text-ink">Inbox → Chats</strong>.
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2 pl-12 sm:pl-0">
            <ActionButton size="sm" variant="primary" onClick={() => onTabChange('channel')}>
              Say hi <ArrowRight className="size-3.5" />
            </ActionButton>
            <button
              type="button"
              aria-label="Dismiss welcome banner"
              onClick={onDismissWelcome}
              className="grid size-8 place-items-center rounded-lg text-muted hover:bg-subtle hover:text-ink"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>
      )}

      {/* Hub Hero Header */}
      <section className="rounded-2xl border border-line bg-panel p-5 sm:p-7">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 flex-1 space-y-2.5">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted">
              <span className="font-semibold text-brand">{hub.domain}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                {hub.campusScope === 'Global' ? <Globe className="size-3" /> : <MapPin className="size-3" />}
                {hub.campusScope} Hub
              </span>
              {hub.anchor && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-ink">Anchor community</span>
                </>
              )}
            </div>

            <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              {hub.name}
            </h1>
            <p className="max-w-[65ch] text-sm leading-relaxed text-muted">{hub.tagline}</p>
            <p className="text-xs font-medium text-mint">{hub.highlight}</p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2 lg:pt-1">
            {joined && !isGuest ? (
              <>
                <ActionButton
                  variant="primary"
                  size="sm"
                  onClick={onOpenCreate}
                >
                  <Plus className="size-4" /> Post build
                </ActionButton>
                <button
                  type="button"
                  onClick={() => onToggleJoin(hub.id)}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-line bg-canvas px-3.5 text-xs font-semibold text-muted transition-colors hover:border-danger/45 hover:text-danger"
                >
                  <LogOut className="size-3.5" /> Leave hub
                </button>
              </>
            ) : (
              <ActionButton
                variant={isGuest ? 'secondary' : 'primary'}
                size="md"
                onClick={() => onToggleJoin(hub.id)}
              >
                {isGuest ? <Lock className="size-4 text-muted" /> : <Compass className="size-4" />}
                Join Hub
              </ActionButton>
            )}
          </div>
        </div>

        {/* Clean Aligned Stat Strip */}
        <dl className="mt-6 grid grid-cols-2 gap-4 border-t border-line pt-5 sm:grid-cols-4">
          <div>
            <dt className="text-xs text-muted">Builders</dt>
            <dd className="mt-0.5 font-display text-xl font-bold text-ink tabular-nums">
              {memberCount.toLocaleString()}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted">Open requests</dt>
            <dd className="mt-0.5 font-display text-xl font-bold text-ink tabular-nums">
              {hub.activeRequests}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted">Active projects</dt>
            <dd className="mt-0.5 font-display text-xl font-bold text-ink tabular-nums">
              {hubPosts.length}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted">Events this month</dt>
            <dd className="mt-0.5 font-display text-xl font-bold text-ink tabular-nums">
              {hubEvents.length || hub.eventsThisMonth}
            </dd>
          </div>
        </dl>
      </section>

      {/* URL-Synced Section Tabs */}
      <div
        role="tablist"
        aria-label={`${hub.name} sections`}
        className="no-scrollbar flex gap-1 overflow-x-auto border-b border-line pb-px"
      >
        {TABS.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          const count =
            id === 'projects'
              ? hubPosts.length
              : id === 'events'
              ? hubEvents.length
              : id === 'members'
              ? hubPeople.length
              : undefined;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onTabChange(id)}
              className={`relative flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap px-3.5 text-sm font-semibold transition-colors ${
                active ? 'text-brand' : 'text-muted hover:text-ink'
              }`}
            >
              <Icon className="size-4 shrink-0" />
              <span>{label}</span>
              {typeof count === 'number' && (
                <span className="font-mono text-[11px] text-muted tabular-nums">{count}</span>
              )}
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-2 bottom-0 h-[2px] rounded-full bg-brand"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* OVERVIEW TAB */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_316px]">
          <div className="space-y-6">
            {/* Latest Channel Activity */}
            <section className="rounded-2xl border border-line bg-panel p-5 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-bold text-ink">Hub channel</h2>
                  <p className="text-xs text-muted">
                    Intros, quick critiques, and squad calls from {hub.name}.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onTabChange('channel')}
                  className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-brand hover:underline"
                >
                  Open channel <ArrowRight className="size-3.5" />
                </button>
              </div>

              <div className="space-y-2.5">
                {messages.length > 0 ? (
                  messages.slice(-3).map((msg) => (
                    <div
                      key={msg.id}
                      className="rounded-xl border border-line bg-canvas/55 px-3.5 py-2.5 text-xs leading-relaxed"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-ink">
                          {msg.mine ? 'You' : hub.name}
                        </span>
                        <span className="text-[10.5px] text-muted tabular-nums">
                          {formatRelativeDate(msg.stamp)}
                        </span>
                      </div>
                      <p className="mt-1 text-muted">{msg.text}</p>
                    </div>
                  ))
                ) : (
                  <p className="rounded-xl border border-dashed border-line p-5 text-center text-xs text-muted">
                    {joined && !isGuest
                      ? 'No messages yet — jump into the channel and say hi!'
                      : `Join ${hub.name} to unlock the channel and introduce yourself.`}
                  </p>
                )}
              </div>
            </section>

            {/* Open Projects Preview */}
            <section className="rounded-2xl border border-line bg-panel p-5 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-bold text-ink">Open builds in {hub.domain}</h2>
                  <p className="text-xs text-muted">Teams actively recruiting collaborators.</p>
                </div>
                <button
                  type="button"
                  onClick={() => onTabChange('projects')}
                  className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-brand hover:underline"
                >
                  See all ({hubPosts.length}) <ArrowRight className="size-3.5" />
                </button>
              </div>

              {hubPosts.length === 0 ? (
                <div className="rounded-xl border border-dashed border-line p-6 text-center text-xs text-muted">
                  No open builds in {hub.domain} yet. Start one to recruit from this hub.
                </div>
              ) : (
                <div className="divide-y divide-line">
                  {hubPosts.slice(0, 3).map((post) => (
                    <button
                      key={post.id}
                      type="button"
                      onClick={() => onNavigate(projectPath(post.projectPid))}
                      className="flex w-full items-start justify-between gap-4 py-3.5 text-left transition-colors first:pt-0 last:pb-0 hover:text-brand"
                    >
                      <div className="min-w-0">
                        <p className="font-mono text-[11px] text-brand tabular-nums">
                          {post.projectPid} · {post.mode} · {post.commitment}
                        </p>
                        <p className="mt-0.5 font-display text-sm font-bold text-ink">
                          {post.title}
                        </p>
                        <p className="mt-0.5 line-clamp-1 text-xs text-muted">{post.description}</p>
                      </div>
                      <span className="shrink-0 font-mono text-xs font-semibold text-mint tabular-nums">
                        {computeOpenSlots(post.roles)} open
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Right Context Rail */}
          <aside className="space-y-5">
            <section className="rounded-2xl border border-line bg-panel p-5 space-y-3">
              <h2 className="font-display text-sm font-bold text-ink">Upcoming sprint</h2>
              {hubEvents.length > 0 ? (
                <div className="space-y-3">
                  {hubEvents.slice(0, 2).map((ev) => (
                    <div key={ev.id} className="space-y-1 border-b border-line pb-3 last:border-b-0 last:pb-0">
                      <p className="text-xs font-semibold text-ink">{ev.title}</p>
                      <p className="flex flex-wrap items-center gap-2 text-[11px] text-muted">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="size-3" /> {ev.dateLabel}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="size-3" /> {ev.mode}
                        </span>
                      </p>
                      <p className="font-mono text-[11px] text-mint tabular-nums">
                        {ev.teamsForming} squads forming
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted">{hub.highlight}</p>
              )}
            </section>

            <section className="rounded-2xl border border-line bg-panel p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-bold text-ink">Active builders</h2>
                <button
                  type="button"
                  onClick={() => onTabChange('members')}
                  className="text-xs font-semibold text-brand hover:underline"
                >
                  All ({hubPeople.length})
                </button>
              </div>
              <div className="space-y-2.5">
                {hubPeople.slice(0, 4).map((person) => (
                  <button
                    key={person.id}
                    type="button"
                    onClick={() => onNavigate(profilePath(person.username))}
                    className="flex w-full items-center gap-2.5 rounded-xl p-1.5 text-left transition-colors hover:bg-subtle"
                  >
                    <OverlapAvatar
                      src={person.photo}
                      name={person.name}
                      size={36}
                      overlapScore={person.overlapScore}
                      showRing
                    />
                    <div className="min-w-0 flex-1">
                      <p className="flex items-center gap-1 truncate font-display text-xs font-bold text-ink">
                        {person.name}
                        {person.verified && (
                          <CheckCircle2 className="size-3 shrink-0 text-accent-cyan" />
                        )}
                      </p>
                      <p className="truncate text-[11px] text-muted">{person.role}</p>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          </aside>
        </div>
      )}

      {/* CHANNEL TAB */}
      {activeTab === 'channel' && (
        <section className="flex min-h-[460px] flex-col overflow-hidden rounded-2xl border border-line bg-panel">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3.5">
            <div>
              <h2 className="font-display text-sm font-bold text-ink">#{hub.id.replace(/^hub-/, '')} channel</h2>
              <p className="text-xs text-muted">
                {memberCount.toLocaleString()} builders · Synced with Inbox → Chats
              </p>
            </div>
            {joined && !isGuest && (
              <button
                type="button"
                onClick={() => onOpenInboxThread(hub)}
                className="text-xs font-semibold text-brand hover:underline"
              >
                Open in Inbox →
              </button>
            )}
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto bg-canvas/35 p-5">
            {messages.length > 0 ? (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.mine ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[82%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                      msg.mine
                        ? 'rounded-br-md bg-action text-on-action'
                        : 'rounded-bl-md border border-line bg-panel text-ink'
                    }`}
                  >
                    {msg.text}
                  </div>
                  <span className="mt-1 px-1 text-[10.5px] text-muted tabular-nums">
                    {msg.mine ? 'You' : hub.name} · {formatRelativeDate(msg.stamp)}
                  </span>
                </div>
              ))
            ) : (
              <div className="flex h-full min-h-[240px] flex-col items-center justify-center gap-2 text-center text-muted">
                <MessageSquare className="size-7 opacity-40" />
                <p className="text-sm font-medium text-ink">Start the conversation</p>
                <p className="max-w-sm text-xs">
                  {joined && !isGuest
                    ? `Introduce what you're building or drop a project link for ${hub.name}.`
                    : `Join ${hub.name} to post messages and connect with active builders.`}
                </p>
              </div>
            )}
          </div>

          <div className="border-t border-line bg-panel p-4 space-y-3">
            {joined && !isGuest ? (
              <>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_INTROS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => setDraft(prompt)}
                      className="rounded-lg border border-line bg-canvas/60 px-2.5 py-1 text-[11px] text-muted transition-colors hover:border-line-strong hover:text-ink"
                    >
                      {prompt.length > 48 ? `${prompt.slice(0, 48)}…` : prompt}
                    </button>
                  ))}
                </div>
                <form onSubmit={handleSend} className="flex items-center gap-2">
                  <label htmlFor="hub-channel-input" className="sr-only">
                    Message {hub.name}
                  </label>
                  <input
                    id="hub-channel-input"
                    type="text"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder={`Message ${hub.name}…`}
                    className="h-11 min-w-0 flex-1 rounded-xl border border-line bg-canvas px-4 text-sm text-ink placeholder:text-muted focus:border-brand focus:outline-none"
                  />
                  <ActionButton type="submit" variant="primary" size="md" disabled={!draft.trim()}>
                    <Send className="size-4" /> Send
                  </ActionButton>
                </form>
              </>
            ) : (
              <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
                <p className="text-xs text-muted">
                  Join {hub.name} to send messages and see live replies in your Inbox.
                </p>
                <ActionButton variant="primary" size="sm" onClick={() => onToggleJoin(hub.id)}>
                  {isGuest ? <Lock className="size-3.5" /> : <Compass className="size-3.5" />}
                  Join Hub to chat
                </ActionButton>
              </div>
            )}
          </div>
        </section>
      )}

      {/* PROJECTS TAB */}
      {activeTab === 'projects' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-ink">
                Projects in {hub.domain}
              </h2>
              <p className="text-xs text-muted">Click any build to view open roles and apply.</p>
            </div>
            {joined && !isGuest && (
              <ActionButton variant="primary" size="sm" onClick={onOpenCreate}>
                <Plus className="size-4" /> New build
              </ActionButton>
            )}
          </div>

          {hubPosts.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line bg-panel p-10 text-center">
              <Rocket className="mx-auto size-6 text-muted/60" />
              <p className="mt-2 font-display text-sm font-bold text-ink">No builds yet</p>
              <p className="mt-1 text-xs text-muted">
                Be the first builder to recruit teammates inside {hub.name}.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {hubPosts.map((post) => (
                <article
                  key={post.id}
                  className="flex flex-col justify-between gap-4 rounded-2xl border border-line bg-panel p-5 transition-colors hover:border-line-strong"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs text-muted">
                      <span className="font-mono text-brand tabular-nums">{post.projectPid}</span>
                      <span>
                        {post.mode} · {post.commitment}
                      </span>
                    </div>
                    <h3 className="mt-2 font-display text-base font-bold text-ink">{post.title}</h3>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted">
                      {post.description}
                    </p>
                    <p className="mt-3 text-[11px] text-muted">
                      By <strong className="text-ink">{post.author.name}</strong> · {post.timeAgo}
                    </p>
                  </div>
                  <div className="flex items-center justify-between border-t border-line pt-3">
                    <span className="font-mono text-xs font-semibold text-mint tabular-nums">
                      {computeOpenSlots(post.roles)} slots open
                    </span>
                    <ActionButton
                      size="sm"
                      variant="secondary"
                      onClick={() => onNavigate(projectPath(post.projectPid))}
                    >
                      Inspect build
                    </ActionButton>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* EVENTS TAB */}
      {activeTab === 'events' && (
        <section className="space-y-4">
          <div>
            <h2 className="font-display text-lg font-bold text-ink">Events &amp; Sprints</h2>
            <p className="text-xs text-muted">Scheduled sessions and competitions tied to {hub.name}.</p>
          </div>
          {hubEvents.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line bg-panel p-10 text-center text-xs text-muted">
              No scheduled sprints for {hub.domain} yet. Current rhythm: <strong className="text-ink">{hub.highlight}</strong>.
            </div>
          ) : (
            <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-panel">
              {hubEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="flex flex-wrap items-center justify-between gap-4 p-5"
                >
                  <div className="min-w-0 space-y-1">
                    <p className="text-xs text-muted">
                      <span className="font-semibold text-ink">{ev.kind}</span> · {ev.dateLabel} · {ev.mode}
                    </p>
                    <h3 className="font-display text-base font-bold text-ink">{ev.title}</h3>
                    <p className="text-xs text-muted">{ev.prizeOrNote}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono text-xs font-semibold text-mint tabular-nums">
                      {ev.teamsForming} squads forming
                    </span>
                    {ev.relatedProjectPid && (
                      <ActionButton
                        size="sm"
                        variant="secondary"
                        onClick={() => onNavigate(projectPath(ev.relatedProjectPid!))}
                      >
                        View squad
                      </ActionButton>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* MEMBERS TAB */}
      {activeTab === 'members' && (
        <section className="space-y-4">
          <div>
            <h2 className="font-display text-lg font-bold text-ink">
              Builders in {hub.name}
            </h2>
            <p className="text-xs text-muted">
              Showing {hubPeople.length} matched members out of {memberCount.toLocaleString()} total.
            </p>
          </div>
          {hubPeople.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line bg-panel p-10 text-center text-xs text-muted">
              Invite builders from Explore to populate this hub.
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {hubPeople.map((person) => {
                const following = !isGuest && followedIds.includes(person.id);
                return (
                  <div
                    key={person.id}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-line bg-panel p-4"
                  >
                    <button
                      type="button"
                      onClick={() => onNavigate(profilePath(person.username))}
                      className="flex items-center gap-3 text-left"
                    >
                      <OverlapAvatar
                        src={person.photo}
                        name={person.name}
                        size={42}
                        overlapScore={person.overlapScore}
                        showRing
                      />
                      <div className="min-w-0">
                        <p className="flex items-center gap-1 truncate font-display text-sm font-bold text-ink">
                          {person.name}
                          {person.verified && (
                            <CheckCircle2 className="size-3.5 shrink-0 text-accent-cyan" />
                          )}
                        </p>
                        <p className="truncate text-xs text-muted">{person.role}</p>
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
          )}
        </section>
      )}
    </div>
  );
}
