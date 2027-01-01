import { useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Check,
  Copy,
  ExternalLink,
  Flag,
  MessageSquare,
  Pencil,
  Settings2,
  Trash2,
  Users,
} from 'lucide-react';
import type { ApplicationStatus, Person, Post, ProjectApplication } from '../../types';
import { profilePath, projectPath } from '../../lib/router';
import { ActionButton, OverlapAvatar } from '../LiquidUI';
import { AnimatedBar } from '../MotionPrimitives';

interface ProjectDetailScreenProps {
  post: Post;
  viewerId: string;
  isSaved: boolean;
  alreadyApplied: boolean;
  commentCount: number;
  applications: ProjectApplication[];
  onToggleSave: (post: Post) => void;
  onApply: (post: Post, role: string, pitch: string) => void;
  onUpdateApplication: (id: string, status: ApplicationStatus) => void;
  onUpdatePost: (postId: string, patch: Partial<Post>) => void;
  onDeletePost: (postId: string) => void;
  onOpenComments: (post: Post) => void;
  onOpenReport: (post: Post) => void;
  onNavigate: (path: string) => void;
  onOpenPerson?: (person: Person) => void;
}

function safeHref(url: string): string {
  try {
    const u = new URL(url);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : '#';
  } catch {
    return '#';
  }
}

const STATUS_OPTIONS: Post['status'][] = ['Recruiting', 'Open', 'In Progress', 'Team Filled'];

export default function ProjectDetailScreen({
  post,
  viewerId,
  isSaved,
  alreadyApplied,
  commentCount,
  applications,
  onToggleSave,
  onApply,
  onUpdateApplication,
  onUpdatePost,
  onDeletePost,
  onOpenComments,
  onOpenReport,
  onNavigate,
}: ProjectDetailScreenProps) {
  const isOwner = post.author.id === viewerId;
  const openRoles = post.roles.filter((r) => r.filled < r.capacity);
  const projectApps = applications.filter((a) => a.projectId === post.id);

  const [copied, setCopied] = useState(false);
  const [selectedRole, setSelectedRole] = useState(openRoles[0]?.name ?? post.roles[0]?.name ?? 'Collaborator');
  const [pitch, setPitch] = useState('');
  const [applyConsent, setApplyConsent] = useState(false);

  // Owner Manage mode
  const [manageMode, setManageMode] = useState(false);
  const [editTitle, setEditTitle] = useState(post.title);
  const [editDesc, setEditDesc] = useState(post.description);
  const [editStatus, setEditStatus] = useState<Post['status']>(post.status);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const copyCanonicalLink = async () => {
    const url = `${window.location.origin}${projectPath(post.projectPid)}`;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // clipboard fallback ignored
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const saveOwnerEdits = () => {
    if (!editTitle.trim()) return;
    onUpdatePost(post.id, {
      title: editTitle.trim(),
      description: editDesc.trim(),
      status: editStatus,
    });
    setManageMode(false);
  };

  return (
    <article className="mx-auto max-w-[880px] space-y-6 pb-10">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-muted transition-colors hover:text-ink"
        >
          <ArrowLeft className="size-4" /> Back to feed
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void copyCanonicalLink()}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-line bg-subtle px-3 font-mono text-xs text-ink transition-colors hover:border-line-strong"
          >
            {copied ? <Check className="size-3.5 text-mint" /> : <Copy className="size-3.5 text-muted" />}
            {copied ? 'Link copied' : post.projectPid}
          </button>
          <button
            type="button"
            aria-label={isSaved ? 'Remove bookmark' : 'Save project'}
            onClick={() => onToggleSave(post)}
            className={`grid size-9 place-items-center rounded-xl border border-line transition-colors ${
              isSaved ? 'bg-action/15 text-brand border-action/40' : 'bg-subtle text-muted hover:text-ink'
            }`}
          >
            <Bookmark className="size-4" fill={isSaved ? 'currentColor' : 'none'} />
          </button>
          {isOwner ? (
            <ActionButton
              variant={manageMode ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => setManageMode((v) => !v)}
            >
              <Settings2 className="size-4" />
              {manageMode ? 'Exit Manage' : 'Manage'}
            </ActionButton>
          ) : (
            <button
              type="button"
              aria-label="Report project"
              onClick={() => onOpenReport(post)}
              className="grid size-9 place-items-center rounded-xl border border-line bg-subtle text-muted transition-colors hover:border-danger/40 hover:text-danger"
            >
              <Flag className="size-4" />
            </button>
          )}
        </div>
      </div>

      {/* Hero Cover + Header */}
      <div className="overflow-hidden rounded-2xl border border-line bg-panel">
        <div className="relative aspect-[21/9] w-full overflow-hidden bg-gradient-to-br from-[#0F172A] via-[#1E1B4B] to-[#0B1120]">
          {post.coverImage && (
            <img
              src={post.coverImage}
              alt={post.title}
              className="size-full object-cover opacity-85"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-panel via-panel/35 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-5 sm:p-7">
            <p className="font-mono text-[11px] font-medium text-brand">
              {post.projectPid} · {post.topic} · {post.status} · {post.mode}
            </p>
            <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              {post.title}
            </h1>
          </div>
        </div>

        <div className="space-y-6 p-5 sm:p-7">
          {/* Metadata row — clean unboxed editorial text */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-5">
            <button
              type="button"
              onClick={() => onNavigate(profilePath(post.author.username))}
              className="flex items-center gap-3 text-left group"
            >
              <OverlapAvatar
                src={post.author.photo}
                name={post.author.name}
                size={40}
                overlapScore={post.author.overlapScore}
                showRing
              />
              <div>
                <p className="font-display text-sm font-bold text-ink group-hover:text-brand">
                  {post.author.name}
                </p>
                <p className="text-xs text-muted">
                  @{post.author.username} · {post.author.role} · {post.timeAgo}
                </p>
              </div>
            </button>

            <div className="flex items-center gap-4 text-xs text-muted font-mono tabular-nums">
              <span>{post.commitment}</span>
              {post.isSgiLabelled && <span className="text-warning">SGI / AI labelled</span>}
              <button
                type="button"
                onClick={() => onOpenComments(post)}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-line bg-subtle px-3 font-sans text-xs font-medium text-ink transition-colors hover:border-line-strong"
              >
                <MessageSquare className="size-3.5 text-brand" />
                {commentCount} comments
              </button>
            </div>
          </div>

          {/* Owner Manage Mode Panel */}
          {isOwner && manageMode && (
            <section className="space-y-4 rounded-xl border border-action/35 bg-action/5 p-5">
              <div className="flex items-center gap-2 text-brand">
                <Pencil className="size-4" />
                <h2 className="font-display text-sm font-bold">Owner Manage Mode</h2>
              </div>
              <div className="space-y-3">
                <input
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  aria-label="Edit project title"
                  className="h-10 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink"
                />
                <textarea
                  rows={3}
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  aria-label="Edit project description"
                  className="w-full rounded-xl border border-line bg-canvas p-3 text-sm text-ink"
                />
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as Post['status'])}
                    aria-label="Project status"
                    className="h-10 rounded-xl border border-line bg-canvas px-3 text-xs font-medium text-ink"
                  >
                    {STATUS_OPTIONS.map((s) => (
                      <option key={s} value={s}>
                        Status: {s}
                      </option>
                    ))}
                  </select>
                  <div className="flex items-center gap-2">
                    <ActionButton variant="secondary" size="sm" onClick={() => setManageMode(false)}>
                      Cancel
                    </ActionButton>
                    <ActionButton variant="primary" size="sm" onClick={saveOwnerEdits}>
                      Save changes
                    </ActionButton>
                  </div>
                </div>
              </div>

              {/* Applicants */}
              <div className="border-t border-line pt-4 space-y-2.5">
                <h3 className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                  <Users className="size-3.5 text-brand" /> Applicants ({projectApps.length})
                </h3>
                {projectApps.length === 0 ? (
                  <p className="text-xs text-muted">No applications yet for {post.projectPid}.</p>
                ) : (
                  <div className="divide-y divide-line rounded-xl border border-line bg-panel">
                    {projectApps.map((app) => (
                      <div key={app.id} className="flex flex-wrap items-center justify-between gap-3 p-3">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-ink">
                            {app.applicant.name} <span className="font-normal text-muted">for {app.role}</span>
                          </p>
                          <p className="mt-0.5 text-xs text-muted">{app.message}</p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span className="mr-1 font-mono text-[10px] text-muted">{app.status}</span>
                          {(['Shortlisted', 'Accepted', 'Declined'] as ApplicationStatus[]).map((st) => (
                            <button
                              key={st}
                              type="button"
                              onClick={() => onUpdateApplication(app.id, st)}
                              className={`min-h-8 rounded-lg border px-2 text-[11px] font-medium transition-colors ${
                                app.status === st
                                  ? 'border-action/50 bg-action/15 text-brand'
                                  : 'border-line bg-canvas text-muted hover:text-ink'
                              }`}
                            >
                              {st}
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Danger Zone */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                <span className="text-xs text-muted">Close recruiting or delete this canonical page.</span>
                {confirmDelete ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="text-xs text-muted hover:text-ink"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onDeletePost(post.id);
                        onNavigate('/');
                      }}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-danger px-3 text-xs font-semibold text-white"
                    >
                      <Trash2 className="size-3.5" /> Confirm delete
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-danger/35 px-3 text-xs font-medium text-danger hover:bg-danger/10"
                  >
                    <Trash2 className="size-3.5" /> Delete project
                  </button>
                )}
              </div>
            </section>
          )}

          {/* Description */}
          <div className="space-y-2">
            <h2 className="font-display text-sm font-bold text-ink">Overview</h2>
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-muted">{post.description}</p>
            {post.tags.length > 0 && (
              <p className="pt-1 font-mono text-xs text-muted">
                {post.tags.map((t) => `#${t.replace(/^#/, '')}`).join(' · ')}
              </p>
            )}
          </div>

          {/* Roles with Fill Bars */}
          {post.roles.length > 0 && (
            <div className="space-y-3 border-t border-line pt-5">
              <h2 className="font-display text-sm font-bold text-ink">Open &amp; filled roles</h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {post.roles.map((r) => {
                  const pct = r.capacity > 0 ? Math.min(100, (r.filled / r.capacity) * 100) : 0;
                  return (
                    <div key={r.name} className="space-y-2 rounded-xl border border-line bg-canvas/50 p-3.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-ink">{r.name}</span>
                        <span className="font-mono text-muted tabular-nums">
                          {r.filled}/{r.capacity} filled
                        </span>
                      </div>
                      <AnimatedBar
                        pct={pct}
                        colorClass={r.filled >= r.capacity ? 'bg-mint' : 'bg-action'}
                        heightClass="h-1.5"
                        label={`${r.name} capacity`}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Objectives & Links */}
          {((post.objectives && post.objectives.length > 0) || (post.links && post.links.length > 0)) && (
            <div className="grid grid-cols-1 gap-6 border-t border-line pt-5 sm:grid-cols-2">
              {post.objectives && post.objectives.length > 0 && (
                <div className="space-y-2">
                  <h2 className="font-display text-sm font-bold text-ink">Sprint objectives</h2>
                  <ul className="space-y-1.5 text-sm text-muted">
                    {post.objectives.map((obj) => (
                      <li key={obj} className="flex gap-2">
                        <span className="text-mint">•</span>
                        <span>{obj}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {post.links && post.links.length > 0 && (
                <div className="space-y-2">
                  <h2 className="font-display text-sm font-bold text-ink">Verified links</h2>
                  <div className="space-y-1.5">
                    {post.links.map((lnk) => (
                      <a
                        key={lnk.url}
                        href={safeHref(lnk.url)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between rounded-xl border border-line bg-canvas/50 px-3 py-2 text-xs font-medium text-brand hover:border-line-strong"
                      >
                        <span>{lnk.label}</span>
                        <ExternalLink className="size-3.5" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Apply CTA (Non-Owner) */}
          {!isOwner && (
            <section className="space-y-3 border-t border-line pt-5">
              <h2 className="font-display text-sm font-bold text-ink">Apply to collaborate</h2>
              {alreadyApplied ? (
                <div className="flex items-center gap-2 rounded-xl border border-mint/35 bg-mint/10 px-4 py-3 text-xs font-medium text-mint">
                  <Check className="size-4" /> Application submitted — track status in Inbox → Requests.
                </div>
              ) : openRoles.length === 0 ? (
                <p className="text-xs text-muted">All role slots are currently filled for this project.</p>
              ) : (
                <div className="space-y-3 rounded-xl border border-line bg-canvas/50 p-4">
                  <select
                    value={selectedRole}
                    onChange={(e) => setSelectedRole(e.target.value)}
                    aria-label="Choose role to apply for"
                    className="h-10 w-full rounded-xl border border-line bg-panel px-3 text-sm text-ink sm:max-w-xs"
                  >
                    {openRoles.map((r) => (
                      <option key={r.name} value={r.name}>
                        {r.name}
                      </option>
                    ))}
                  </select>
                  <textarea
                    rows={3}
                    value={pitch}
                    onChange={(e) => setPitch(e.target.value)}
                    placeholder="Share a short note with relevant proof or availability…"
                    className="w-full rounded-xl border border-line bg-panel p-3 text-sm text-ink placeholder:text-muted/60 focus:border-brand focus:outline-none"
                  />
                  <label className="flex cursor-pointer items-center gap-2 text-xs text-muted">
                    <input
                      type="checkbox"
                      checked={applyConsent}
                      onChange={(e) => setApplyConsent(e.target.checked)}
                      className="size-4 accent-[var(--color-action)]"
                    />
                    Share my Daily Rhythm overlap window &amp; proof links with {post.author.name}.
                  </label>
                  <ActionButton
                    variant="primary"
                    size="sm"
                    disabled={!applyConsent || pitch.trim().length < 8}
                    onClick={() => onApply(post, selectedRole, pitch.trim())}
                  >
                    Send application
                  </ActionButton>
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </article>
  );
}
