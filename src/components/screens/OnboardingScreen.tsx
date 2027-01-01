import { useState, type ChangeEvent } from 'react';
import { AnimatePresence, m } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  ImagePlus,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { ASSETS, SEED_HUBS } from '../../data/seed';
import type {
  ConsentRecord,
  DailyRhythmBlock,
  DomainTopic,
  Person,
  ProfileState,
} from '../../types';
import { ActionButton, XyeroLogo } from '../LiquidUI';
import { ShaderBackdrop } from '../ShaderBackdrop';
import { SMOOTH_EASE } from '../MotionPrimitives';

interface OnboardingScreenProps {
  profile: ProfileState;
  consent: ConsentRecord;
  people: Person[];
  followedIds: string[];
  joinedHubIds: string[];
  onComplete: (payload: {
    profile: ProfileState;
    consent: ConsentRecord;
    followedIds: string[];
    joinedHubIds: string[];
    avatarUrl?: string;
  }) => void;
  onNavigate: (path: string) => void;
  initialStep?: number;
}

const STEPS = [
  { id: 1, label: 'Consent', icon: ShieldCheck, title: 'Privacy & eligibility' },
  { id: 2, label: 'Identity', icon: UserCheck, title: 'Your builder identity' },
  { id: 3, label: 'Skills', icon: Sparkles, title: 'Domain & core stack' },
  { id: 4, label: 'Rhythm', icon: Clock, title: 'Daily availability' },
  { id: 5, label: 'Avatar', icon: ImagePlus, title: 'Choose your look' },
  { id: 6, label: 'Network', icon: Users, title: 'Follow builders & hubs' },
];

const DOMAINS: DomainTopic[] = [
  'AI/ML',
  'Web Dev',
  'Cybersecurity',
  'Hackathons',
  'Esports',
  'Sports',
  'Research',
  'Design',
];

const SKILL_SUGGESTIONS = [
  'TypeScript',
  'React',
  'Python',
  'PyTorch',
  'Rust',
  'Go',
  'UI/UX',
  'Figma',
  'Android Compose',
  'Security',
  'RAG / Vector DB',
  'Motion Design',
];

const STEP_VARIANTS = {
  enter: (dir: number) => ({
    opacity: 0,
    x: dir >= 0 ? 34 : -34,
    scale: 0.985,
  }),
  center: {
    opacity: 1,
    x: 0,
    scale: 1,
  },
  exit: (dir: number) => ({
    opacity: 0,
    x: dir >= 0 ? -34 : 34,
    scale: 0.985,
  }),
};

export default function OnboardingScreen({
  profile,
  consent,
  people,
  followedIds,
  joinedHubIds,
  onComplete,
  onNavigate,
  initialStep = 1,
}: OnboardingScreenProps) {
  const [step, setStep] = useState(Math.max(1, Math.min(6, initialStep)));
  const [direction, setDirection] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [finishing, setFinishing] = useState(false);

  // Step 1 — Consent
  const [age18Plus, setAge18Plus] = useState(consent.age18Plus);
  const [privacyPolicy, setPrivacyPolicy] = useState(consent.privacyPolicy);
  const [itemizedMatching, setItemizedMatching] = useState(consent.itemizedMatching);
  const [itemizedAnalytics, setItemizedAnalytics] = useState(consent.itemizedAnalytics);

  // Step 2 — Identity
  const [name, setName] = useState(profile.name);
  const [username, setUsername] = useState(profile.username);
  const [role, setRole] = useState(profile.role);
  const [campus, setCampus] = useState(profile.campus);
  const [education, setEducation] = useState(profile.education);

  // Step 3 — Domain & Skills
  const [domain, setDomain] = useState<DomainTopic>('Web Dev');
  const [skills, setSkills] = useState<string[]>(profile.skills);
  const [customSkill, setCustomSkill] = useState('');
  const [interests, setInterests] = useState<string[]>(profile.interests);

  // Step 4 — Daily Rhythm
  const [rhythm, setRhythm] = useState<DailyRhythmBlock[]>(profile.rhythm);
  const [availStart, setAvailStart] = useState(profile.availabilityWindow[0]);
  const [availEnd, setAvailEnd] = useState(profile.availabilityWindow[1]);
  const [newBlockTitle, setNewBlockTitle] = useState('');
  const [newBlockStart, setNewBlockStart] = useState(19);
  const [newBlockEnd, setNewBlockEnd] = useState(22);

  // Step 5 — Avatar
  const [selectedAvatar, setSelectedAvatar] = useState<string>(ASSETS.avatars[4]);

  // Step 6 — Suggested Follows & Hubs
  const [nextFollowed, setNextFollowed] = useState<string[]>(followedIds);
  const [nextHubs, setNextHubs] = useState<string[]>(joinedHubIds);

  const toggleItem = (list: string[], id: string) =>
    list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

  const handleFileAvatar = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setSelectedAvatar(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const addSkill = () => {
    const val = customSkill.trim();
    if (!val || skills.includes(val)) return;
    setSkills([...skills, val]);
    setCustomSkill('');
  };

  const addRhythmBlock = () => {
    if (!newBlockTitle.trim()) return;
    const s = Math.max(0, Math.min(23, Number(newBlockStart)));
    const en = Math.max(s + 1, Math.min(24, Number(newBlockEnd)));
    setRhythm([
      ...rhythm,
      {
        id: `rb-${Date.now()}`,
        role: domain,
        title: newBlockTitle.trim(),
        description: 'Added during onboarding setup.',
        startHour: s,
        endHour: en,
        accent: 'brand',
        tags: [domain],
        visibility: 'Public',
      },
    ]);
    setNewBlockTitle('');
  };

  const goToStep = (target: number) => {
    setDirection(target >= step ? 1 : -1);
    setError(null);
    setStep(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleNext = () => {
    setError(null);
    if (step === 1 && (!age18Plus || !privacyPolicy)) {
      setError('Confirm you are 18+ and accept the Privacy Policy to continue.');
      return;
    }
    if (step === 2 && (!name.trim() || !username.trim())) {
      setError('Name and username are required.');
      return;
    }
    if (step < 6) {
      goToStep(step + 1);
      return;
    }

    setFinishing(true);
    const payload = {
      profile: {
        ...profile,
        name: name.trim(),
        username: username.replace(/^@/, '').trim().toLowerCase(),
        role: role.trim() || 'Builder',
        campus: campus.trim(),
        education: education.trim(),
        skills,
        interests: interests.length ? interests : [domain],
        rhythm,
        availabilityWindow: [
          Math.max(0, Math.min(22, Number(availStart))),
          Math.max(Math.min(23, Number(availStart)) + 1, Math.min(24, Number(availEnd))),
        ] as [number, number],
      },
      consent: {
        age18Plus,
        privacyPolicy,
        itemizedMatching,
        itemizedAnalytics,
        updatedAt: Date.now(),
      },
      followedIds: nextFollowed,
      joinedHubIds: nextHubs,
      avatarUrl: selectedAvatar,
    };

    window.setTimeout(() => onComplete(payload), 780);
  };

  const progressPct = (step / STEPS.length) * 100;
  const currentMeta = STEPS[step - 1];

  return (
    <div className="relative min-h-dvh w-full overflow-x-clip bg-canvas text-ink">
      {/* Full-Screen Atmospheric Visual Backdrop — tuned for both phone portrait and desktop widescreen */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#060913] dark:bg-[#060913]">
        <ShaderBackdrop
          colors={['#060913', '#121836', '#4338CA', '#0891B2']}
          speed={0.18}
          distortion={0.55}
          swirl={0.38}
          opacity={0.82}
        />
        {/* Sculpted radial aurora blooms framing mobile portrait & desktop cards */}
        <div
          aria-hidden="true"
          className="absolute -right-24 -top-24 size-[340px] rounded-full blur-3xl sm:-right-28 sm:-top-28 sm:size-[560px]"
          style={{
            background:
              'radial-gradient(circle, rgba(99, 102, 241, 0.42) 0%, rgba(79, 70, 229, 0.14) 48%, transparent 74%)',
          }}
        />
        <div
          aria-hidden="true"
          className="absolute -bottom-28 -left-24 size-[340px] rounded-full blur-3xl sm:-bottom-32 sm:-left-28 sm:size-[580px]"
          style={{
            background:
              'radial-gradient(circle, rgba(14, 165, 233, 0.34) 0%, rgba(16, 185, 129, 0.14) 46%, transparent 74%)',
          }}
        />
        <div
          aria-hidden="true"
          className="absolute left-1/2 top-[38%] size-[280px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl sm:size-[520px]"
          style={{
            background:
              'radial-gradient(circle, rgba(139, 92, 246, 0.22) 0%, transparent 70%)',
          }}
        />
        {/* Architectural dot matrix with radial mask so center card breathes cleanly */}
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            backgroundImage: 'radial-gradient(rgba(255, 255, 255, 0.11) 1px, transparent 1px)',
            backgroundSize: '26px 26px',
            maskImage: 'radial-gradient(ellipse 78% 72% at 50% 48%, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.18) 100%)',
            WebkitMaskImage:
              'radial-gradient(ellipse 78% 72% at 50% 48%, rgba(0,0,0,0.85) 0%, rgba(0,0,0,0.18) 100%)',
          }}
        />
        {/* Measured top/bottom vignette for edge legibility on phone and desktop */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-b from-[#060913]/55 via-transparent to-[#060913]/72"
        />
      </div>

      {/* Minimal Floating Top Bar — no Skip Setup button */}
      <header className="relative z-10 mx-auto flex h-16 max-w-[1160px] items-center justify-between gap-4 px-5 pt-[env(safe-area-inset-top)] sm:px-8">
        <div className="flex min-h-11 select-none items-center" aria-label="XYERO setup">
          <XyeroLogo tone="light" />
        </div>

        {/* Step Indicator Dots — visible on BOTH mobile and desktop */}
        <div aria-label={`Step ${step} of ${STEPS.length}`} className="flex items-center gap-1.5">
          {STEPS.map((s) => (
            <button
              key={s.id}
              type="button"
              disabled={s.id > step}
              aria-label={`Go to step ${s.id}: ${s.label}`}
              onClick={() => s.id <= step && goToStep(s.id)}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                s.id === step
                  ? 'w-7 bg-[#818CF8] shadow-[0_0_12px_rgba(129,140,248,0.65)] sm:w-8'
                  : s.id < step
                  ? 'w-3.5 bg-[#4ADE80]/85 hover:bg-[#4ADE80] sm:w-4'
                  : 'w-2 bg-white/25'
              }`}
            />
          ))}
        </div>
      </header>

      {/* Main Centered Stage */}
      <main className="relative z-10 mx-auto flex min-h-[calc(100dvh-64px)] max-w-[820px] flex-col justify-center px-4 py-6 pb-[max(32px,env(safe-area-inset-bottom))] sm:px-6 sm:py-10">
        <AnimatePresence mode="wait">
          {finishing ? (
            <m.div
              key="celebrate"
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.32, ease: SMOOTH_EASE }}
              className="flex flex-col items-center justify-center rounded-[28px] border border-line-strong/65 bg-panel/80 px-6 py-20 text-center shadow-[0_30px_90px_-24px_rgba(0,0,0,0.75)] backdrop-blur-2xl"
            >
              <m.div
                initial={{ scale: 0.4, rotate: -20 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{ type: 'spring', stiffness: 320, damping: 18 }}
                className="grid size-20 place-items-center rounded-full bg-mint/15 text-mint ring-1 ring-mint/40"
              >
                <CheckCircle2 className="size-10" />
              </m.div>
              <h1 className="mt-6 font-display text-3xl font-bold tracking-tight text-ink">
                Welcome to XYERO, {name.trim().split(' ')[0] || 'Builder'}!
              </h1>
              <p className="mt-2 max-w-[380px] text-sm text-muted">
                Calibrating your Mind Match score, schedule overlap, and builder feed…
              </p>
            </m.div>
          ) : (
            <m.div
              key="wizard"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: SMOOTH_EASE }}
              className="space-y-6"
            >
              {/* Stage Hero Title — always crisp high-contrast on atmospheric backdrop */}
              <div className="space-y-2 text-center">
                <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-[#A5B4FC] tabular-nums">
                  Step {step} of {STEPS.length} · {currentMeta.label}
                </p>
                <m.h1
                  key={currentMeta.title}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.24, ease: SMOOTH_EASE }}
                  className="font-display text-3xl font-bold tracking-tight text-white sm:text-4xl"
                >
                  {currentMeta.title}
                </m.h1>
              </div>

              {/* Glassmorphic Wizard Card */}
              <div className="relative overflow-hidden rounded-[26px] border border-line-strong/65 bg-panel/82 shadow-[0_28px_80px_-24px_rgba(0,0,0,0.72)] backdrop-blur-2xl">
                {/* Animated Top Progress Hairline */}
                <div className="h-[3px] w-full bg-subtle/80">
                  <m.div
                    className="h-full bg-gradient-to-r from-brand via-accent-cyan to-mint"
                    initial={false}
                    animate={{ width: `${progressPct}%` }}
                    transition={{ type: 'spring', stiffness: 260, damping: 30 }}
                  />
                </div>

                {/* Compact Step Pills inside Card Top */}
                <ol className="no-scrollbar flex gap-1 overflow-x-auto border-b border-line/70 px-4 py-2.5 sm:px-6">
                  {STEPS.map(({ id, label, icon: Icon }) => {
                    const done = step > id;
                    const current = step === id;
                    return (
                      <li key={id} className="shrink-0">
                        <button
                          type="button"
                          onClick={() => id <= step && goToStep(id)}
                          disabled={id > step}
                          className={`flex min-h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold transition-colors ${
                            current
                              ? 'bg-action/16 text-brand'
                              : done
                              ? 'text-ink hover:bg-subtle'
                              : 'cursor-not-allowed text-muted/55'
                          }`}
                        >
                          {done ? <Check className="size-3.5 text-mint" /> : <Icon className="size-3.5" />}
                          {label}
                        </button>
                      </li>
                    );
                  })}
                </ol>

                <div className="p-5 sm:p-8">
                  {error && (
                    <p
                      role="alert"
                      className="mb-5 rounded-xl border border-danger/40 bg-danger/10 px-3.5 py-2.5 text-xs font-medium text-danger"
                    >
                      {error}
                    </p>
                  )}

                  <AnimatePresence mode="wait" custom={direction}>
                    <m.div
                      key={step}
                      custom={direction}
                      variants={STEP_VARIANTS}
                      initial="enter"
                      animate="center"
                      exit="exit"
                      transition={{ duration: 0.24, ease: SMOOTH_EASE }}
                      className="space-y-5"
                    >
                      {step === 1 && (
                        <div className="space-y-4">
                          <p className="text-sm leading-relaxed text-muted">
                            Review how XYERO handles your profile fields. Optional consents can be changed anytime in Settings.
                          </p>
                          <div className="divide-y divide-line/80 overflow-hidden rounded-2xl border border-line bg-canvas/55">
                            <label className="flex cursor-pointer items-start gap-3.5 p-4 text-sm text-ink transition-colors hover:bg-subtle/40">
                              <input
                                type="checkbox"
                                checked={age18Plus}
                                onChange={(e) => setAge18Plus(e.target.checked)}
                                className="mt-1 size-4 accent-[var(--xyero-accent-fill-btn)]"
                              />
                              <span>
                                <strong>I am 18 years or older</strong>
                                <span className="mt-0.5 block text-xs text-muted">
                                  Required for peer collaboration and direct messaging under DPDP Rules 2025.
                                </span>
                              </span>
                            </label>
                            <label className="flex cursor-pointer items-start gap-3.5 p-4 text-sm text-ink transition-colors hover:bg-subtle/40">
                              <input
                                type="checkbox"
                                checked={privacyPolicy}
                                onChange={(e) => setPrivacyPolicy(e.target.checked)}
                                className="mt-1 size-4 accent-[var(--xyero-accent-fill-btn)]"
                              />
                              <span>
                                <strong>Privacy Policy &amp; Terms</strong>
                                <span className="mt-0.5 block text-xs text-muted">
                                  I accept XYERO&apos;s{' '}
                                  <button
                                    type="button"
                                    onClick={() => onNavigate('/legal/privacy')}
                                    className="text-brand hover:underline"
                                  >
                                    Privacy Policy
                                  </button>{' '}
                                  and{' '}
                                  <button
                                    type="button"
                                    onClick={() => onNavigate('/legal/guidelines')}
                                    className="text-brand hover:underline"
                                  >
                                    Community Guidelines
                                  </button>
                                  .
                                </span>
                              </span>
                            </label>
                            <label className="flex cursor-pointer items-start gap-3.5 p-4 text-sm text-ink transition-colors hover:bg-subtle/40">
                              <input
                                type="checkbox"
                                checked={itemizedMatching}
                                onChange={(e) => setItemizedMatching(e.target.checked)}
                                className="mt-1 size-4 accent-[var(--xyero-accent-fill-btn)]"
                              />
                              <span>
                                <strong>Mind Match ranking consent (optional)</strong>
                                <span className="mt-0.5 block text-xs text-muted">
                                  Use my skills, domains, and availability window to compute explainable teammate scores.
                                </span>
                              </span>
                            </label>
                            <label className="flex cursor-pointer items-start gap-3.5 p-4 text-sm text-ink transition-colors hover:bg-subtle/40">
                              <input
                                type="checkbox"
                                checked={itemizedAnalytics}
                                onChange={(e) => setItemizedAnalytics(e.target.checked)}
                                className="mt-1 size-4 accent-[var(--xyero-accent-fill-btn)]"
                              />
                              <span>
                                <strong>Personal wellbeing metrics (optional)</strong>
                                <span className="mt-0.5 block text-xs text-muted">
                                  Track active building vs. scrolling balance and streak heatmap locally.
                                </span>
                              </span>
                            </label>
                          </div>
                        </div>
                      )}

                      {step === 2 && (
                        <div className="space-y-4">
                          <p className="text-sm text-muted">
                            Shown on project posts, `#XY` detail pages, and match cards.
                          </p>
                          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <label className="space-y-1.5 text-xs font-medium text-muted">
                              <span>Full name *</span>
                              <input
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                className="h-11 w-full rounded-xl border border-line bg-canvas/80 px-3.5 text-sm text-ink focus:border-brand focus:outline-none"
                              />
                            </label>
                            <label className="space-y-1.5 text-xs font-medium text-muted">
                              <span>Username *</span>
                              <input
                                value={username}
                                onChange={(e) => setUsername(e.target.value)}
                                className="h-11 w-full rounded-xl border border-line bg-canvas/80 px-3.5 font-mono text-sm text-ink focus:border-brand focus:outline-none"
                              />
                            </label>
                            <label className="space-y-1.5 text-xs font-medium text-muted sm:col-span-2">
                              <span>Headline / Role</span>
                              <input
                                value={role}
                                onChange={(e) => setRole(e.target.value)}
                                placeholder="Full-Stack Builder · ML Researcher · UI Designer"
                                className="h-11 w-full rounded-xl border border-line bg-canvas/80 px-3.5 text-sm text-ink focus:border-brand focus:outline-none"
                              />
                            </label>
                            <label className="space-y-1.5 text-xs font-medium text-muted">
                              <span>Campus / City</span>
                              <input
                                value={campus}
                                onChange={(e) => setCampus(e.target.value)}
                                className="h-11 w-full rounded-xl border border-line bg-canvas/80 px-3.5 text-sm text-ink focus:border-brand focus:outline-none"
                              />
                            </label>
                            <label className="space-y-1.5 text-xs font-medium text-muted">
                              <span>Education / Track</span>
                              <input
                                value={education}
                                onChange={(e) => setEducation(e.target.value)}
                                className="h-11 w-full rounded-xl border border-line bg-canvas/80 px-3.5 text-sm text-ink focus:border-brand focus:outline-none"
                              />
                            </label>
                          </div>
                        </div>
                      )}

                      {step === 3 && (
                        <div className="space-y-5">
                          <p className="text-sm text-muted">
                            Mind Match weights skills heavily when ranking teammates and open hubs.
                          </p>
                          <div className="space-y-2">
                            <span className="text-xs font-semibold text-ink">Primary domain</span>
                            <div className="flex flex-wrap gap-2">
                              {DOMAINS.map((d) => (
                                <button
                                  key={d}
                                  type="button"
                                  onClick={() => {
                                    setDomain(d);
                                    if (!interests.includes(d)) setInterests([...interests, d]);
                                  }}
                                  className={`min-h-9 rounded-lg border px-3 text-xs font-semibold transition-colors ${
                                    domain === d
                                      ? 'border-action/55 bg-action/16 text-brand'
                                      : 'border-line bg-canvas/65 text-muted hover:text-ink'
                                  }`}
                                >
                                  {d}
                                </button>
                              ))}
                            </div>
                          </div>
                          <div className="space-y-2">
                            <span className="text-xs font-semibold text-ink">Skills ({skills.length})</span>
                            <div className="flex gap-2">
                              <input
                                value={customSkill}
                                onChange={(e) => setCustomSkill(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    addSkill();
                                  }
                                }}
                                placeholder="Add a skill (e.g. FastAPI, Blender)…"
                                className="h-10 flex-1 rounded-xl border border-line bg-canvas/80 px-3 text-sm text-ink focus:border-brand focus:outline-none"
                              />
                              <ActionButton variant="secondary" size="sm" onClick={addSkill}>
                                <Plus className="size-4" /> Add
                              </ActionButton>
                            </div>
                            <div className="flex flex-wrap gap-1.5 pt-1">
                              {SKILL_SUGGESTIONS.map((s) => {
                                const active = skills.includes(s);
                                return (
                                  <button
                                    key={s}
                                    type="button"
                                    onClick={() => setSkills(toggleItem(skills, s))}
                                    className={`min-h-8 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                                      active
                                        ? 'border-mint/45 bg-mint/14 text-mint'
                                        : 'border-line bg-canvas/55 text-muted hover:text-ink'
                                    }`}
                                  >
                                    {active ? '✓ ' : '+ '}
                                    {s}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      )}

                      {step === 4 && (
                        <div className="space-y-5">
                          <p className="text-sm text-muted">
                            Teammates see shared overlap hours instead of your raw location.
                          </p>
                          <div className="grid grid-cols-2 gap-4">
                            <label className="space-y-1.5 text-xs font-medium text-muted">
                              <span>Active from (24h)</span>
                              <input
                                type="number"
                                min={0}
                                max={22}
                                value={availStart}
                                onChange={(e) => setAvailStart(Number(e.target.value))}
                                className="h-11 w-full rounded-xl border border-line bg-canvas/80 px-3 font-mono text-sm text-ink tabular-nums"
                              />
                            </label>
                            <label className="space-y-1.5 text-xs font-medium text-muted">
                              <span>Active until (24h)</span>
                              <input
                                type="number"
                                min={1}
                                max={24}
                                value={availEnd}
                                onChange={(e) => setAvailEnd(Number(e.target.value))}
                                className="h-11 w-full rounded-xl border border-line bg-canvas/80 px-3 font-mono text-sm text-ink tabular-nums"
                              />
                            </label>
                          </div>

                          <div className="divide-y divide-line/80 overflow-hidden rounded-2xl border border-line bg-canvas/55">
                            {rhythm.map((block) => (
                              <div key={block.id} className="flex items-center justify-between gap-3 px-4 py-3">
                                <div className="min-w-0">
                                  <p className="truncate text-sm font-medium text-ink">{block.title}</p>
                                  <p className="font-mono text-xs text-muted tabular-nums">
                                    {String(block.startHour).padStart(2, '0')}:00–{String(block.endHour).padStart(2, '0')}:00 · {block.role}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  aria-label={`Remove ${block.title}`}
                                  onClick={() => setRhythm(rhythm.filter((r) => r.id !== block.id))}
                                  className="grid size-9 place-items-center rounded-lg text-muted hover:bg-subtle hover:text-danger"
                                >
                                  <Trash2 className="size-4" />
                                </button>
                              </div>
                            ))}
                          </div>

                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_76px_76px_auto]">
                            <input
                              value={newBlockTitle}
                              onChange={(e) => setNewBlockTitle(e.target.value)}
                              placeholder="Add focus block (e.g. Evening Coding)"
                              className="h-10 rounded-xl border border-line bg-canvas/80 px-3 text-sm text-ink"
                            />
                            <input
                              type="number"
                              min={0}
                              max={23}
                              value={newBlockStart}
                              onChange={(e) => setNewBlockStart(Number(e.target.value))}
                              aria-label="Start hour"
                              className="h-10 rounded-xl border border-line bg-canvas/80 px-2 font-mono text-sm text-ink tabular-nums"
                            />
                            <input
                              type="number"
                              min={1}
                              max={24}
                              value={newBlockEnd}
                              onChange={(e) => setNewBlockEnd(Number(e.target.value))}
                              aria-label="End hour"
                              className="h-10 rounded-xl border border-line bg-canvas/80 px-2 font-mono text-sm text-ink tabular-nums"
                            />
                            <ActionButton variant="secondary" size="sm" onClick={addRhythmBlock}>
                              Add block
                            </ActionButton>
                          </div>
                        </div>
                      )}

                      {step === 5 && (
                        <div className="space-y-5">
                          <p className="text-sm text-muted">
                            Pick a studio preset or preview an image from your device.
                          </p>
                          <div className="flex flex-col items-center gap-6 rounded-2xl border border-line bg-canvas/45 p-6 sm:flex-row">
                            <m.img
                              key={selectedAvatar}
                              initial={{ scale: 0.9, opacity: 0.6 }}
                              animate={{ scale: 1, opacity: 1 }}
                              transition={{ duration: 0.2 }}
                              src={selectedAvatar}
                              alt="Selected avatar preview"
                              className="size-28 rounded-full border-2 border-brand/70 object-cover shadow-[0_12px_36px_-10px_var(--xyero-accent-fill-btn)]"
                            />
                            <div className="space-y-4 text-center sm:text-left">
                              <div className="flex flex-wrap justify-center gap-2.5 sm:justify-start">
                                {ASSETS.avatars.map((src, i) => (
                                  <button
                                    key={src}
                                    type="button"
                                    onClick={() => setSelectedAvatar(src)}
                                    aria-label={`Select preset avatar ${i + 1}`}
                                    className={`overflow-hidden rounded-full border-2 transition-transform hover:scale-105 ${
                                      selectedAvatar === src ? 'border-brand ring-2 ring-brand/30' : 'border-transparent opacity-80 hover:opacity-100'
                                    }`}
                                  >
                                    <img src={src} alt="" className="size-12 object-cover" />
                                  </button>
                                ))}
                              </div>
                              <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-line bg-subtle px-3.5 text-xs font-semibold text-ink transition-colors hover:border-line-strong">
                                <ImagePlus className="size-4 text-brand" />
                                Upload local image preview
                                <input type="file" accept="image/*" onChange={handleFileAvatar} className="hidden" />
                              </label>
                            </div>
                          </div>
                        </div>
                      )}

                      {step === 6 && (
                        <div className="space-y-5">
                          <p className="text-sm text-muted">
                            Seed your Following feed and active hub alerts so day one feels alive.
                          </p>
                          <div className="space-y-2">
                            <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-muted">
                              Suggested builders
                            </p>
                            <div className="divide-y divide-line/80 overflow-hidden rounded-2xl border border-line bg-canvas/55">
                              {people.slice(0, 4).map((p) => {
                                const active = nextFollowed.includes(p.id);
                                return (
                                  <div key={p.id} className="flex items-center gap-3 px-4 py-3">
                                    <img src={p.photo} alt={p.name} className="size-10 rounded-full object-cover" />
                                    <div className="min-w-0 flex-1">
                                      <p className="truncate text-sm font-semibold text-ink">{p.name}</p>
                                      <p className="truncate text-xs text-muted">
                                        {p.role} · {p.domain}
                                      </p>
                                    </div>
                                    <ActionButton
                                      size="sm"
                                      variant={active ? 'secondary' : 'primary'}
                                      onClick={() => setNextFollowed(toggleItem(nextFollowed, p.id))}
                                    >
                                      {active ? 'Following' : 'Follow'}
                                    </ActionButton>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                          <div className="space-y-2">
                            <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-muted">
                              Anchor hubs
                            </p>
                            <div className="flex flex-wrap gap-2">
                              {SEED_HUBS.slice(0, 5).map((hub) => {
                                const active = nextHubs.includes(hub.id);
                                return (
                                  <button
                                    key={hub.id}
                                    type="button"
                                    onClick={() => setNextHubs(toggleItem(nextHubs, hub.id))}
                                    className={`min-h-9 rounded-lg border px-3 text-xs font-semibold transition-colors ${
                                      active
                                        ? 'border-action/55 bg-action/16 text-brand'
                                        : 'border-line bg-canvas/60 text-muted hover:text-ink'
                                    }`}
                                  >
                                    {active ? '✓ ' : '+ '}
                                    {hub.name}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      )}
                    </m.div>
                  </AnimatePresence>

                  {/* Footer Controls */}
                  <div className="mt-8 flex items-center justify-between gap-3 border-t border-line/80 pt-5">
                    <ActionButton
                      variant="secondary"
                      disabled={step === 1}
                      onClick={() => goToStep(Math.max(1, step - 1))}
                    >
                      <ArrowLeft className="size-4" /> Back
                    </ActionButton>
                    <ActionButton variant="primary" onClick={handleNext} className="min-w-[138px]">
                      {step === 6 ? 'Launch workspace' : 'Continue'}
                      {step === 6 ? <Check className="size-4" /> : <ArrowRight className="size-4" />}
                    </ActionButton>
                  </div>
                </div>
              </div>
            </m.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
