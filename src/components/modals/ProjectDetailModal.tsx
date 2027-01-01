import { useState } from 'react';
import { ExternalLink, Play } from 'lucide-react';
import { computeOpenSlots, safeUrl } from '../../lib/engine';
import { getYouTubeEmbedUrl, getYouTubeThumbnailUrl } from '../../lib/media';
import type { Post, UserPreferences } from '../../types';
import { ActionButton, GlassSheet, inputCls } from '../LiquidUI';

export function ProjectDetailModal({
  post,
  viewerId,
  alreadyApplied,
  prefs,
  onClose,
  onApply,
}: {
  post: Post;
  viewerId: string;
  alreadyApplied: boolean;
  prefs: UserPreferences;
  onClose: () => void;
  onApply: (post: Post, role: string, pitch: string) => void;
}) {
  const openRoles = post.roles.filter((r) => r.filled < r.capacity);
  const [role, setRole] = useState(openRoles[0]?.name ?? 'Collaborator');
  const [pitch, setPitch] = useState('');
  const [playVideo, setPlayVideo] = useState(false);
  const isMine = post.author.id === viewerId;

  return (
    <GlassSheet
      title={post.title}
      subtitle={`${post.projectPid} · ${post.topic} · ${post.mode} · ${post.commitment}`}
      onClose={onClose}
      glassStyle={prefs.glassStyle}
      reducedTransparency={prefs.reducedTransparency}
      sheet
    >
      <div className="space-y-4">
        {post.images && post.images.length > 0 ? (
          <div
            className={`grid gap-2 ${post.images.length === 1 ? 'grid-cols-1' : 'grid-cols-2'}`}
          >
            {post.images.slice(0, 4).map((src, i) => (
              <div
                key={i}
                className={`overflow-hidden rounded-xl border border-line bg-[#0B0E14] ${
                  post.images!.length === 1
                    ? 'aspect-[16/9]'
                    : post.images!.length === 3 && i === 0
                    ? 'col-span-2 aspect-[16/9]'
                    : 'aspect-[4/3]'
                }`}
              >
                <img src={src} alt={`${post.title} ${i + 1}`} className="size-full object-cover" />
              </div>
            ))}
          </div>
        ) : post.coverImage ? (
          <div className="relative h-40 overflow-hidden rounded-xl border border-line">
            <img
              src={post.coverImage}
              alt={post.title}
              width={640}
              height={160}
              referrerPolicy="no-referrer"
              className="size-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
          </div>
        ) : null}

        {post.youtubeId && (
          <div className="relative aspect-[16/9] overflow-hidden rounded-xl border border-line bg-black">
            {playVideo ? (
              <iframe
                src={getYouTubeEmbedUrl(post.youtubeId)}
                title={`YouTube video for ${post.title}`}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="size-full border-0"
              />
            ) : (
              <button
                type="button"
                aria-label="Play embedded YouTube video"
                onClick={() => setPlayVideo(true)}
                className="group relative size-full"
              >
                <img
                  src={getYouTubeThumbnailUrl(post.youtubeId)}
                  alt="YouTube preview"
                  referrerPolicy="no-referrer"
                  className="size-full object-cover opacity-85"
                />
                <div className="absolute inset-0 flex items-center justify-center bg-black/25">
                  <span className="grid size-12 place-items-center rounded-full bg-danger text-white shadow-lg transition-transform group-hover:scale-110">
                    <Play className="ml-0.5 size-5 fill-current" />
                  </span>
                </div>
              </button>
            )}
          </div>
        )}

        <p className="text-sm leading-relaxed text-muted">{post.description}</p>

        {post.objectives && post.objectives.length > 0 && (
          <div>
            <h3 className="text-xs font-bold text-ink">Objectives</h3>
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs text-muted">
              {post.objectives.map((o) => (
                <li key={o}>{o}</li>
              ))}
            </ul>
          </div>
        )}

        {post.roles.length > 0 && (
          <div className="space-y-2 rounded-xl border border-line bg-canvas/60 p-3.5">
            <p className="text-xs font-bold text-ink tabular-nums">
              Open roles ({computeOpenSlots(post.roles)} remaining)
            </p>
            {post.roles.map((r) => (
              <div key={r.name} className="flex items-center justify-between text-xs">
                <span className="text-ink">{r.name}</span>
                <span className={`font-mono tabular-nums ${r.filled < r.capacity ? 'text-mint' : 'text-muted'}`}>
                  {r.filled}/{r.capacity} {r.filled < r.capacity ? 'open' : 'filled'}
                </span>
              </div>
            ))}
          </div>
        )}

        {post.links && post.links.some((l) => safeUrl(l.url)) && (
          <div className="flex flex-wrap gap-2">
            {post.links.filter((l) => safeUrl(l.url)).map((l) => (
              <a
                key={l.url}
                href={safeUrl(l.url)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-line bg-subtle px-3 text-xs font-semibold text-brand hover:bg-raised"
              >
                {l.label} <ExternalLink className="size-3.5" />
              </a>
            ))}
          </div>
        )}

        {!isMine && openRoles.length > 0 && !alreadyApplied && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!pitch.trim()) return;
              onApply(post, role, pitch.trim());
            }}
            className="space-y-3 border-t border-line pt-4"
          >
            <label className="grid gap-1.5 text-xs font-semibold text-ink">
              Select role
              <select value={role} onChange={(e) => setRole(e.target.value)} className={inputCls}>
                {openRoles.map((r) => (
                  <option key={r.name}>{r.name}</option>
                ))}
              </select>
            </label>
            <label className="grid gap-1.5 text-xs font-semibold text-ink">
              Short pitch (consent-first)
              <textarea
                rows={2}
                required
                value={pitch}
                onChange={(e) => setPitch(e.target.value)}
                placeholder="Share a relevant repo, skill, or evening overlap…"
                className={inputCls}
              />
            </label>
            <ActionButton type="submit" variant="primary" className="w-full">
              Send Request to Join
            </ActionButton>
          </form>
        )}

        {alreadyApplied && (
          <p className="rounded-xl border border-mint/25 bg-mint/10 px-3.5 py-2.5 text-xs font-semibold text-mint">
            Application already submitted — track it inside Inbox › Requests.
          </p>
        )}
      </div>
    </GlassSheet>
  );
}

export default ProjectDetailModal;
