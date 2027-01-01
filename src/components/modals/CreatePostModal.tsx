import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { AnimatePresence, m } from 'motion/react';
import {
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  Globe,
  Image as ImageIcon,
  Link2,
  MapPin,
  Minus,
  PenLine,
  Play,
  Plus,
  Rocket,
  Sparkles,
  Trash2,
  Upload,
  Users,
  Video,
  X,
} from 'lucide-react';
import { ALL_DOMAINS, ASSETS } from '../../data/seed';
import { generateProjectPid } from '../../lib/engine';
import {
  compressImageToDataUrl,
  extractYouTubeId,
  getYouTubeThumbnailUrl,
  isValidImageSrc,
} from '../../lib/media';
import type { DomainTopic, Person, Post, UserPreferences } from '../../types';
import { ActionButton, OverlapAvatar } from '../LiquidUI';
import { SMOOTH_EASE } from '../MotionPrimitives';

const POST_TYPES: Array<{
  id: Post['category'];
  label: string;
  hint: string;
  icon: typeof Users;
}> = [
  { id: 'Looking for Teammate', label: 'Teammates', hint: 'Recruit builders', icon: Users },
  { id: 'Project Showcase', label: 'Showcase', hint: 'Shipped build', icon: Rocket },
  { id: 'Update', label: 'Update', hint: 'Sprint log', icon: PenLine },
  { id: 'Event', label: 'Event', hint: 'Jam or meetup', icon: Calendar },
];

const MODES: Array<{ id: Post['mode']; label: string; icon: typeof Globe }> = [
  { id: 'Hybrid', label: 'Hybrid', icon: Sparkles },
  { id: 'Remote', label: 'Remote', icon: Globe },
  { id: 'Campus', label: 'Campus', icon: MapPin },
];

const COMMITMENTS = ['3–5 hrs/wk', '6–8 hrs/wk', '8–12 hrs/wk', '12+ hrs/wk'];

const SKILL_SUGGESTIONS = [
  'React',
  'TypeScript',
  'Python',
  'PyTorch',
  'Rust',
  'Figma',
  'FastAPI',
  'PostgreSQL',
  'Kotlin',
  'Security',
  'Motion UI',
  'LLM / RAG',
];

export function CreatePostModal({
  author,
  prefs,
  onClose,
  onPublish,
}: {
  author: Person;
  prefs: UserPreferences;
  onClose: () => void;
  onPublish: (post: Post) => void;
}) {
  const [category, setCategory] = useState<Post['category']>('Looking for Teammate');
  const [topic, setTopic] = useState<DomainTopic>('AI/ML');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [skills, setSkills] = useState<string[]>(['React', 'TypeScript']);
  const [skillInput, setSkillInput] = useState('');
  const [roles, setRoles] = useState<Array<{ name: string; capacity: number }>>([
    { name: 'Frontend Engineer', capacity: 1 },
  ]);
  const [mode, setMode] = useState<Post['mode']>('Hybrid');
  const [commitment, setCommitment] = useState('6–8 hrs/wk');
  const [images, setImages] = useState<string[]>([]);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [imageBusy, setImageBusy] = useState(false);
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [attachCover, setAttachCover] = useState(false);
  const [demoUrl, setDemoUrl] = useState('');
  const [isSgi, setIsSgi] = useState(false);
  const [mobileTab, setMobileTab] = useState<'compose' | 'preview'>('compose');
  const [error, setError] = useState<string | null>(null);
  const [publishedPid, setPublishedPid] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const previewPid = useMemo(() => generateProjectPid(), []);
  const youtubeId = useMemo(() => extractYouTubeId(youtubeUrl), [youtubeUrl]);
  const youtubeError = youtubeUrl.trim().length > 0 && !youtubeId;

  // Lock body scroll & support Escape close
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const addSkill = (raw?: string) => {
    const val = (raw ?? skillInput).trim();
    if (!val) return;
    if (skills.some((s) => s.toLowerCase() === val.toLowerCase())) {
      setSkillInput('');
      return;
    }
    if (skills.length >= 6) return;
    setSkills((prev) => [...prev, val]);
    setSkillInput('');
  };

  const toggleSkill = (s: string) => {
    setSkills((prev) =>
      prev.includes(s) ? prev.filter((x) => x !== s) : prev.length < 6 ? [...prev, s] : prev
    );
  };

  const updateRole = (idx: number, patch: Partial<{ name: string; capacity: number }>) => {
    setRoles((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  };

  const addRole = () => {
    if (roles.length >= 4) return;
    setRoles((prev) => [...prev, { name: '', capacity: 1 }]);
  };

  const removeRole = (idx: number) => {
    setRoles((prev) => prev.filter((_, i) => i !== idx));
  };

  const totalOpenSlots =
    category === 'Looking for Teammate'
      ? roles.reduce((sum, r) => sum + Math.max(1, r.capacity), 0)
      : 0;

  const handlePickFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const slotsLeft = Math.max(0, 4 - images.length);
    if (slotsLeft === 0) {
      setMediaNotice('Maximum of 4 project images per post.');
      return;
    }
    setImageBusy(true);
    setMediaNotice(null);
    const chosen = Array.from(fileList).slice(0, slotsLeft);
    const next: string[] = [];
    for (const file of chosen) {
      try {
        const dataUrl = await compressImageToDataUrl(file);
        next.push(dataUrl);
      } catch (err) {
        setMediaNotice(err instanceof Error ? err.message : 'Failed to process image.');
      }
    }
    if (next.length > 0) {
      setImages((prev) => [...prev, ...next].slice(0, 4));
      setAttachCover(false);
    }
    setImageBusy(false);
  };

  const addImageUrl = () => {
    const raw = imageUrlInput.trim();
    if (!raw) return;
    if (images.length >= 4) {
      setMediaNotice('Maximum of 4 project images per post.');
      return;
    }
    if (!isValidImageSrc(raw)) {
      setMediaNotice('Enter a valid https:// image URL.');
      return;
    }
    setImages((prev) => [...prev, raw]);
    setImageUrlInput('');
    setAttachCover(false);
    setMediaNotice(null);
  };

  const moveImage = (idx: number, dir: -1 | 1) => {
    setImages((prev) => {
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      [copy[idx], copy[target]] = [copy[target], copy[idx]];
      return copy;
    });
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Add a short, sharp title so builders understand your post instantly.');
      setMobileTab('compose');
      return;
    }
    if (!description.trim()) {
      setError('Add a quick summary explaining what you are building and who fits.');
      setMobileTab('compose');
      return;
    }
    if (youtubeError) {
      setError('Paste a valid YouTube or Shorts link, or clear the video field.');
      setMobileTab('compose');
      return;
    }
    setError(null);

    const roleSlots: Post['roles'] =
      category === 'Looking for Teammate'
        ? roles
            .filter((r) => r.name.trim() || roles.length === 1)
            .map((r) => ({
              name: r.name.trim() || 'Collaborator',
              capacity: Math.max(1, Math.min(6, r.capacity)),
              filled: 0,
            }))
        : [];

    const hasUploadedImages = images.length > 0;
    const post: Post = {
      id: `post-${Date.now()}`,
      projectPid: previewPid,
      author,
      category,
      topic,
      title: title.trim(),
      description: description.trim(),
      tags: skills.length ? skills : [topic],
      status: category === 'Looking for Teammate' ? 'Recruiting' : 'Open',
      mode,
      commitment,
      coverImage: !hasUploadedImages && attachCover ? ASSETS.sentinel : undefined,
      coverTitle: !hasUploadedImages && attachCover ? title.trim() : undefined,
      coverSubtitle: !hasUploadedImages && attachCover ? `${topic} · ${mode} · ${commitment}` : undefined,
      images: hasUploadedImages ? images : undefined,
      youtubeUrl: youtubeId ? youtubeUrl.trim() : undefined,
      youtubeId: youtubeId ?? undefined,
      links: demoUrl.trim() ? [{ label: 'Live Demo', url: demoUrl.trim() }] : undefined,
      isSgiLabelled: isSgi,
      roles: roleSlots,
      likes: 0,
      commentCount: 0,
      timeAgo: 'Just now',
      createdAt: Date.now(),
    };

    setPublishedPid(previewPid);
    window.setTimeout(() => {
      onPublish(post);
    }, 520);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-studio-title"
      style={{ zIndex: 'var(--z-modal)' as unknown as number }}
      className="fixed inset-0 flex items-end justify-center bg-black/72 p-0 backdrop-blur-md sm:items-center sm:p-5"
      onClick={onClose}
    >
      <m.div
        initial={{ opacity: 0, y: 24, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 18, scale: 0.98 }}
        transition={{ duration: 0.24, ease: SMOOTH_EASE }}
        onClick={(e) => e.stopPropagation()}
        className={`relative flex max-h-[94dvh] w-full flex-col overflow-hidden rounded-t-[26px] border border-line-strong/75 shadow-[0_32px_90px_-18px_rgba(0,0,0,0.85)] sm:max-h-[88dvh] sm:max-w-[960px] sm:rounded-[26px] ${
          prefs.reducedTransparency ? 'bg-panel' : 'bg-panel/96 backdrop-blur-2xl'
        }`}
      >
        {/* Subtle ambient top gradient line */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-brand via-accent-cyan to-mint opacity-80"
        />

        {/* Top Modal Header */}
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="create-studio-title"
                className="font-display text-lg font-bold tracking-tight text-ink sm:text-xl"
              >
                Create on XYERO
              </h2>
              <span className="font-mono text-[11px] font-semibold text-brand tabular-nums">
                {previewPid}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-muted">
              Draft with live feed preview · high-signal posts reach matching builders first.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close create studio"
            onClick={onClose}
            className="grid size-10 shrink-0 place-items-center rounded-xl border border-transparent text-muted transition-colors hover:border-line hover:bg-subtle hover:text-ink"
          >
            <X className="size-5" />
          </button>
        </header>

        {/* Mobile Compose / Preview Switcher */}
        <div className="flex shrink-0 items-center gap-1 border-b border-line bg-canvas/50 p-1.5 lg:hidden">
          {(['compose', 'preview'] as const).map((t) => {
            const active = mobileTab === t;
            return (
              <button
                key={t}
                type="button"
                onClick={() => setMobileTab(t)}
                className={`relative flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl text-xs font-semibold capitalize transition-colors ${
                  active ? 'bg-panel text-brand ring-1 ring-line-strong/70' : 'text-muted hover:text-ink'
                }`}
              >
                {t === 'compose' ? <PenLine className="size-3.5" /> : <Eye className="size-3.5" />}
                {t === 'compose' ? 'Composer' : 'Live preview'}
              </button>
            );
          })}
        </div>

        {/* Success Confirmation Overlay */}
        <AnimatePresence>
          {publishedPid && (
            <m.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22, ease: SMOOTH_EASE }}
              className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-panel/95 p-6 text-center backdrop-blur-xl"
            >
              <m.div
                initial={{ scale: 0.5, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: 'spring', stiffness: 360, damping: 20 }}
                className="grid size-16 place-items-center rounded-full bg-mint/15 text-mint ring-1 ring-mint/35"
              >
                <CheckCircle2 className="size-8" />
              </m.div>
              <h3 className="font-display text-2xl font-bold tracking-tight text-ink">
                Published to feed
              </h3>
              <p className="font-mono text-xs text-brand tabular-nums">
                Assigned permanent ID {publishedPid}
              </p>
            </m.div>
          )}
        </AnimatePresence>

        {/* Body: 2-column Studio on lg+, tabbed single-column on mobile */}
        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.85fr)]">
            {/* Left Column: Composer Controls */}
            <div
              className={`min-h-0 space-y-5 overflow-y-auto p-5 sm:p-6 ${
                mobileTab === 'preview' ? 'hidden lg:block' : 'block'
              }`}
            >
              {error && (
                <p
                  role="alert"
                  className="rounded-xl border border-danger/40 bg-danger/10 px-3.5 py-2.5 text-xs font-medium text-danger"
                >
                  {error}
                </p>
              )}

              {/* Post Type Selector Cards (Zero native select) */}
              <div className="space-y-2">
                <span className="text-xs font-bold text-ink">Post type</span>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {POST_TYPES.map(({ id, label, hint, icon: Icon }) => {
                    const active = category === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setCategory(id)}
                        className={`flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition-all ${
                          active
                            ? 'border-action/70 bg-action/14 text-brand shadow-[0_6px_18px_-10px_var(--xyero-accent-fill-btn)]'
                            : 'border-line bg-canvas/55 text-muted hover:border-line-strong hover:text-ink'
                        }`}
                      >
                        <Icon className="size-4" />
                        <span className={`text-xs font-bold ${active ? 'text-brand' : 'text-ink'}`}>
                          {label}
                        </span>
                        <span className="text-[10.5px] leading-tight text-muted">{hint}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Domain Hub Chip Selector */}
              <div className="space-y-2">
                <span className="text-xs font-bold text-ink">Domain hub</span>
                <div className="flex flex-wrap gap-1.5">
                  {ALL_DOMAINS.map((d) => {
                    const active = topic === d;
                    return (
                      <button
                        key={d}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setTopic(d)}
                        className={`min-h-9 rounded-lg border px-3 text-xs font-semibold transition-colors ${
                          active
                            ? 'border-action/60 bg-action/15 text-brand'
                            : 'border-line bg-canvas/50 text-muted hover:border-line-strong hover:text-ink'
                        }`}
                      >
                        {d}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Title + Summary */}
              <div className="space-y-4">
                <label className="block space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-ink">Title</span>
                    <span className="font-mono text-[11px] text-muted tabular-nums">
                      {title.length}/90
                    </span>
                  </div>
                  <input
                    type="text"
                    maxLength={90}
                    value={title}
                    onChange={(e) => {
                      setTitle(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="e.g. Offline-first exam revision workspace for campus"
                    className="h-11 w-full rounded-xl border border-line bg-canvas/80 px-3.5 text-sm font-medium text-ink placeholder:text-muted/75 transition-colors focus:border-brand focus:outline-none"
                  />
                </label>

                <label className="block space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-ink">Summary</span>
                    <span className="font-mono text-[11px] text-muted tabular-nums">
                      {description.length}/280
                    </span>
                  </div>
                  <textarea
                    rows={3}
                    maxLength={280}
                    value={description}
                    onChange={(e) => {
                      setDescription(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="What are you shipping, what stack are you using, and who would click with this team?"
                    className="w-full resize-none rounded-xl border border-line bg-canvas/80 px-3.5 py-2.5 text-sm leading-relaxed text-ink placeholder:text-muted/75 transition-colors focus:border-brand focus:outline-none"
                  />
                </label>
              </div>

              {/* Multi-role Builder (when Recruiting) */}
              <AnimatePresence initial={false}>
                {category === 'Looking for Teammate' && (
                  <m.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.2, ease: SMOOTH_EASE }}
                    className="overflow-hidden"
                  >
                    <div className="space-y-2.5 rounded-2xl border border-line bg-canvas/45 p-3.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-ink">
                          Open roles{' '}
                          <span className="font-mono font-normal text-muted tabular-nums">
                            ({totalOpenSlots} total)
                          </span>
                        </span>
                        {roles.length < 4 && (
                          <button
                            type="button"
                            onClick={addRole}
                            className="inline-flex min-h-8 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-brand transition-colors hover:bg-action/12"
                          >
                            <Plus className="size-3.5" /> Add role
                          </button>
                        )}
                      </div>

                      <div className="space-y-2">
                        {roles.map((role, idx) => (
                          <div key={idx} className="flex items-center gap-2">
                            <input
                              type="text"
                              value={role.name}
                              onChange={(e) => updateRole(idx, { name: e.target.value })}
                              placeholder="e.g. Rust Systems Dev, UI Designer…"
                              className="h-10 min-w-0 flex-1 rounded-xl border border-line bg-panel px-3 text-xs font-medium text-ink placeholder:text-muted/70 focus:border-brand focus:outline-none"
                            />
                            <div className="flex h-10 shrink-0 items-center rounded-xl border border-line bg-panel">
                              <button
                                type="button"
                                aria-label="Decrease slots"
                                onClick={() =>
                                  updateRole(idx, { capacity: Math.max(1, role.capacity - 1) })
                                }
                                className="grid size-9 place-items-center text-muted hover:text-ink"
                              >
                                <Minus className="size-3.5" />
                              </button>
                              <span className="w-5 text-center font-mono text-xs font-bold text-ink tabular-nums">
                                {role.capacity}
                              </span>
                              <button
                                type="button"
                                aria-label="Increase slots"
                                onClick={() =>
                                  updateRole(idx, { capacity: Math.min(6, role.capacity + 1) })
                                }
                                className="grid size-9 place-items-center text-muted hover:text-ink"
                              >
                                <Plus className="size-3.5" />
                              </button>
                            </div>
                            {roles.length > 1 && (
                              <button
                                type="button"
                                aria-label="Remove role"
                                onClick={() => removeRole(idx)}
                                className="grid size-9 shrink-0 place-items-center rounded-xl text-muted hover:bg-danger/10 hover:text-danger"
                              >
                                <Trash2 className="size-3.5" />
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  </m.div>
                )}
              </AnimatePresence>

              {/* Mode + Commitment Controls */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <span className="text-xs font-bold text-ink">Work mode</span>
                  <div className="grid grid-cols-3 gap-1 rounded-xl border border-line bg-canvas/55 p-1">
                    {MODES.map(({ id, label, icon: Icon }) => {
                      const active = mode === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setMode(id)}
                          className={`flex min-h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-all ${
                            active
                              ? 'bg-panel text-brand ring-1 ring-line-strong/60'
                              : 'text-muted hover:text-ink'
                          }`}
                        >
                          <Icon className="size-3.5" />
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <span className="text-xs font-bold text-ink">Weekly pace</span>
                  <div className="grid grid-cols-2 gap-1 rounded-xl border border-line bg-canvas/55 p-1">
                    {COMMITMENTS.map((c) => {
                      const active = commitment === c;
                      return (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setCommitment(c)}
                          className={`min-h-8 rounded-lg font-mono text-[11px] font-semibold tabular-nums transition-all ${
                            active
                              ? 'bg-panel text-brand ring-1 ring-line-strong/60'
                              : 'text-muted hover:text-ink'
                          }`}
                        >
                          {c}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Interactive Skills Tag Editor */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-ink">Skills &amp; stack</span>
                  <span className="font-mono text-[11px] text-muted tabular-nums">
                    {skills.length}/6
                  </span>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={skillInput}
                    onChange={(e) => setSkillInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ',') {
                        e.preventDefault();
                        addSkill();
                      }
                    }}
                    placeholder="Type a skill and press Enter…"
                    className="h-10 min-w-0 flex-1 rounded-xl border border-line bg-canvas/80 px-3 text-xs text-ink placeholder:text-muted/75 focus:border-brand focus:outline-none"
                  />
                  <ActionButton variant="secondary" size="sm" onClick={() => addSkill()}>
                    Add
                  </ActionButton>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {SKILL_SUGGESTIONS.map((s) => {
                    const active = skills.includes(s);
                    return (
                      <button
                        key={s}
                        type="button"
                        onClick={() => toggleSkill(s)}
                        className={`inline-flex min-h-8 items-center gap-1 rounded-lg border px-2.5 text-[11px] font-medium transition-colors ${
                          active
                            ? 'border-mint/45 bg-mint/14 text-mint'
                            : 'border-line bg-canvas/45 text-muted hover:text-ink'
                        }`}
                      >
                        {active ? <Check className="size-3" /> : <Plus className="size-3" />}
                        {s}
                      </button>
                    );
                  })}
                  {skills
                    .filter((s) => !SKILL_SUGGESTIONS.includes(s))
                    .map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => toggleSkill(s)}
                        className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-action/45 bg-action/14 px-2.5 text-[11px] font-medium text-brand"
                      >
                        {s}
                        <X className="size-3" />
                      </button>
                    ))}
                </div>
              </div>

              {/* Project Images & YouTube Video Studio */}
              <div className="space-y-4 border-t border-line pt-4">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 font-bold text-ink">
                      <ImageIcon className="size-4 text-brand" /> Project images
                    </span>
                    <span className="font-mono text-[11px] text-muted tabular-nums">
                      {images.length}/4
                    </span>
                  </div>

                  {/* Upload drop zone + Image URL input */}
                  <div className="rounded-2xl border border-dashed border-line-strong/70 bg-canvas/55 p-3.5 space-y-2.5">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={(e) => {
                        void handlePickFiles(e.target.files);
                        e.target.value = '';
                      }}
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={imageBusy || images.length >= 4}
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-action/45 bg-action/14 px-3 text-xs font-semibold text-brand transition-colors hover:bg-action/22 disabled:opacity-45"
                      >
                        <Upload className="size-3.5" />
                        {imageBusy ? 'Optimizing…' : 'Upload images'}
                      </button>
                      <span className="text-[11px] text-muted">
                        PNG, JPG, WebP · first photo becomes cover
                      </span>
                    </div>

                    <div className="flex gap-2">
                      <input
                        type="url"
                        value={imageUrlInput}
                        onChange={(e) => setImageUrlInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            addImageUrl();
                          }
                        }}
                        placeholder="…or paste an image URL (https://...)"
                        className="h-9 min-w-0 flex-1 rounded-xl border border-line bg-panel px-3 text-xs text-ink placeholder:text-muted/70 focus:border-brand focus:outline-none"
                      />
                      <ActionButton variant="secondary" size="sm" onClick={addImageUrl}>
                        Add
                      </ActionButton>
                    </div>

                    {mediaNotice && (
                      <p className="text-[11px] font-medium text-warning">{mediaNotice}</p>
                    )}

                    {/* Uploaded Images Thumbnail Strip */}
                    {images.length > 0 && (
                      <div className="grid grid-cols-2 gap-2 pt-1 sm:grid-cols-4">
                        {images.map((src, idx) => (
                          <div
                            key={`${idx}-${src.slice(0, 24)}`}
                            className="group relative aspect-[4/3] overflow-hidden rounded-xl border border-line bg-panel"
                          >
                            <img
                              src={src}
                              alt={`Project upload ${idx + 1}`}
                              className="size-full object-cover"
                            />
                            {idx === 0 && (
                              <span className="absolute left-1.5 top-1.5 rounded bg-black/75 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-mint">
                                Cover
                              </span>
                            )}
                            <div className="absolute inset-x-1 bottom-1 flex items-center justify-between gap-1 opacity-100 sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100">
                              <div className="flex gap-0.5">
                                {idx > 0 && (
                                  <button
                                    type="button"
                                    aria-label="Move image left"
                                    onClick={() => moveImage(idx, -1)}
                                    className="grid size-6 place-items-center rounded-md bg-black/75 text-white hover:bg-black"
                                  >
                                    <ChevronLeft className="size-3.5" />
                                  </button>
                                )}
                                {idx < images.length - 1 && (
                                  <button
                                    type="button"
                                    aria-label="Move image right"
                                    onClick={() => moveImage(idx, 1)}
                                    className="grid size-6 place-items-center rounded-md bg-black/75 text-white hover:bg-black"
                                  >
                                    <ChevronRight className="size-3.5" />
                                  </button>
                                )}
                              </div>
                              <button
                                type="button"
                                aria-label="Remove image"
                                onClick={() => setImages((prev) => prev.filter((_, i) => i !== idx))}
                                className="grid size-6 place-items-center rounded-md bg-black/75 text-danger hover:bg-black"
                              >
                                <Trash2 className="size-3" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* YouTube Video Embed Input */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 font-bold text-ink">
                      <Video className="size-4 text-danger" /> YouTube video link
                    </span>
                    {youtubeId && (
                      <span className="font-mono text-[10.5px] font-semibold text-mint">
                        Embed ready
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 rounded-xl border border-line bg-canvas/80 px-3">
                    <Link2 className="size-4 shrink-0 text-muted" />
                    <input
                      type="url"
                      value={youtubeUrl}
                      onChange={(e) => {
                        setYoutubeUrl(e.target.value);
                        if (error) setError(null);
                      }}
                      placeholder="https://youtu.be/... or youtube.com/watch?v=... or Shorts"
                      className="h-10 w-full bg-transparent text-xs text-ink placeholder:text-muted/70 focus:outline-none"
                    />
                    {youtubeUrl && (
                      <button
                        type="button"
                        aria-label="Clear YouTube link"
                        onClick={() => setYoutubeUrl('')}
                        className="text-muted hover:text-ink"
                      >
                        <X className="size-3.5" />
                      </button>
                    )}
                  </div>
                  {youtubeError && (
                    <p className="text-[11px] font-medium text-warning">
                      Paste a valid YouTube, youtu.be, or YouTube Shorts URL.
                    </p>
                  )}
                  <p className="text-[11px] leading-relaxed text-muted">
                    Embedded right inside your feed card with click-to-play. Direct server uploads to YouTube require YouTube OAuth backend credentials.
                  </p>
                </div>

                {/* Live Demo / Repo Link */}
                <label className="flex items-center gap-2 rounded-xl border border-line bg-canvas/80 px-3">
                  <Globe className="size-4 shrink-0 text-muted" />
                  <input
                    type="url"
                    value={demoUrl}
                    onChange={(e) => setDemoUrl(e.target.value)}
                    placeholder="Optional GitHub repo or live demo URL"
                    className="h-10 w-full bg-transparent text-xs text-ink placeholder:text-muted/70 focus:outline-none"
                  />
                </label>

                {images.length === 0 && (
                  <label className="flex min-h-10 cursor-pointer items-center justify-between gap-3 rounded-xl border border-line bg-canvas/50 px-3.5 text-xs text-muted">
                    <span>Use ambient studio cover card (when no photo uploaded)</span>
                    <input
                      type="checkbox"
                      checked={attachCover}
                      onChange={(e) => setAttachCover(e.target.checked)}
                      className="size-4 accent-[var(--xyero-accent-fill-btn)]"
                    />
                  </label>
                )}

                <label className="flex min-h-10 cursor-pointer items-center gap-3 rounded-xl border border-line bg-canvas/50 px-3.5 text-xs text-muted">
                  <input
                    type="checkbox"
                    checked={isSgi}
                    onChange={(e) => setIsSgi(e.target.checked)}
                    className="size-4 accent-[var(--xyero-accent-fill-btn)]"
                  />
                  <span>Label attached media as AI-generated (IT Rules 2026 SGI disclosure)</span>
                </label>
              </div>
            </div>

            {/* Right Column: Live Feed Card Preview */}
            <div
              className={`min-h-0 flex-col justify-between gap-4 overflow-y-auto border-t border-line bg-canvas/55 p-5 lg:flex lg:border-l lg:border-t-0 sm:p-6 ${
                mobileTab === 'preview' ? 'flex' : 'hidden'
              }`}
            >
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <p className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">
                    <Eye className="size-3.5 text-brand" /> Live feed preview
                  </p>
                  <span className="font-mono text-[10.5px] text-mint">Updates live</span>
                </div>

                {/* Mirrors real HomeFeed card surface */}
                <article className="surface-card space-y-3.5 rounded-[20px] p-4 shadow-[0_14px_38px_-20px_rgba(0,0,0,0.75)]">
                  <div className="flex items-center justify-between gap-2.5">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <OverlapAvatar
                        src={author.photo}
                        name={author.name}
                        size={36}
                        overlapScore={100}
                        showRing
                      />
                      <div className="min-w-0">
                        <p className="truncate font-display text-sm font-bold text-ink">
                          {author.name}
                        </p>
                        <p className="truncate text-[11px] text-muted">
                          @{author.username} · Just now
                        </p>
                      </div>
                    </div>
                    {category === 'Looking for Teammate' && (
                      <span className="shrink-0 font-mono text-[11px] font-semibold text-mint tabular-nums">
                        {totalOpenSlots} open
                      </span>
                    )}
                  </div>

                  <p className="text-[11px] text-muted">
                    <span className="font-semibold text-brand">{category}</span>
                    {' · '}
                    {topic}
                    {' · '}
                    {mode}
                    {' · '}
                    {commitment}
                  </p>

                  <h3 className="font-display text-base font-bold leading-snug text-ink">
                    {title.trim() || 'Your project headline appears here'}
                  </h3>

                  <p className="line-clamp-3 text-xs leading-relaxed text-muted">
                    {description.trim() ||
                      'Write a sharp 1–3 line summary so matching teammates immediately know what you are building.'}
                  </p>

                  {images.length > 0 ? (
                    <div
                      className={`grid gap-1.5 overflow-hidden rounded-xl ${
                        images.length === 1 ? 'grid-cols-1' : 'grid-cols-2'
                      }`}
                    >
                      {images.slice(0, 4).map((src, i) => (
                        <div
                          key={i}
                          className={`relative overflow-hidden rounded-lg border border-line bg-[#080d18] ${
                            images.length === 1
                              ? 'aspect-[16/9]'
                              : images.length === 3 && i === 0
                              ? 'col-span-2 aspect-[16/9]'
                              : 'aspect-[4/3]'
                          }`}
                        >
                          <img src={src} alt="" className="size-full object-cover" />
                        </div>
                      ))}
                    </div>
                  ) : attachCover ? (
                    <div className="relative h-32 overflow-hidden rounded-xl border border-line bg-[#080d18]">
                      <img
                        src={ASSETS.sentinel}
                        alt=""
                        className="absolute inset-0 size-full object-cover opacity-55"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                      <div className="absolute inset-x-3 bottom-2.5">
                        <p className="font-mono text-[10px] text-brand tabular-nums">
                          {previewPid} · {topic}
                        </p>
                        <p className="truncate font-display text-sm font-bold text-white">
                          {title.trim() || 'Studio Cover Preview'}
                        </p>
                      </div>
                    </div>
                  ) : null}

                  {youtubeId && (
                    <div className="relative aspect-[16/9] overflow-hidden rounded-xl border border-line bg-black">
                      <img
                        src={getYouTubeThumbnailUrl(youtubeId)}
                        alt="YouTube video preview"
                        referrerPolicy="no-referrer"
                        className="size-full object-cover opacity-85"
                      />
                      <div className="absolute inset-0 flex items-center justify-center bg-black/25">
                        <span className="grid size-11 place-items-center rounded-full bg-danger text-white shadow-lg">
                          <Play className="ml-0.5 size-5 fill-current" />
                        </span>
                      </div>
                      <span className="absolute bottom-2 left-2 rounded-md bg-black/80 px-2 py-0.5 font-mono text-[10px] font-semibold text-white">
                        YouTube embed
                      </span>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                    <div className="min-w-0">
                      <p className="truncate font-mono text-[10.5px] text-muted">
                        {(skills.length ? skills : [topic]).slice(0, 4).join(' · ')}
                      </p>
                      {category === 'Looking for Teammate' && (
                        <p className="mt-0.5 truncate text-[11px] font-medium text-ink">
                          {roles.map((r) => `${r.name.trim() || 'Collaborator'} (${r.capacity})`).join(', ')}
                        </p>
                      )}
                    </div>
                    <span className="shrink-0 rounded-lg bg-action px-3 py-1.5 text-[11px] font-semibold text-on-action">
                      {category === 'Looking for Teammate' ? 'Apply / Brief' : 'Open'}
                    </span>
                  </div>
                </article>
              </div>

              <div className="rounded-xl border border-line bg-panel/60 p-3 text-[11px] leading-relaxed text-muted">
                Tip: Posts with clear role names and 2–4 stack tags rank higher in Mind Match hybrid search.
              </div>
            </div>
          </div>

          {/* Sticky Bottom Action Footer */}
          <footer className="flex shrink-0 items-center justify-between gap-3 border-t border-line bg-panel/95 px-5 py-3.5 pb-[max(14px,env(safe-area-inset-bottom))] sm:px-6">
            <span className="hidden text-xs text-muted sm:inline">
              Visible on <strong className="text-ink">{topic}</strong> hub ·{' '}
              <span className="font-mono text-[11px] tabular-nums">{previewPid}</span>
            </span>
            <div className="ml-auto flex w-full items-center justify-end gap-2 sm:w-auto">
              <ActionButton variant="ghost" onClick={onClose}>
                Cancel
              </ActionButton>
              <ActionButton type="submit" variant="primary" className="min-w-[148px]">
                <Rocket className="size-4" /> Publish to feed
              </ActionButton>
            </div>
          </footer>
        </form>
      </m.div>
    </div>
  );
}

export default CreatePostModal;
