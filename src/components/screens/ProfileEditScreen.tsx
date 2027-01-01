import { useState, type ChangeEvent, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  ImagePlus,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { ASSETS } from '../../data/seed';
import type { DailyRhythmBlock, Person, ProfileState, Visibility } from '../../types';
import { ActionButton } from '../LiquidUI';

interface ProfileEditScreenProps {
  profile: ProfileState;
  currentAvatar: string;
  people: Person[];
  onSave: (nextProfile: ProfileState, nextAvatar?: string) => void;
  onNavigate: (path: string) => void;
}

const VISIBILITIES: Visibility[] = ['Public', 'Campus Only', 'Connections', 'Private'];
const ACCENTS: Array<DailyRhythmBlock['accent']> = ['brand', 'mint', 'warning', 'rose'];

function safeExternalUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export default function ProfileEditScreen({
  profile,
  currentAvatar,
  people,
  onSave,
  onNavigate,
}: ProfileEditScreenProps) {
  const [name, setName] = useState(profile.name);
  const [username, setUsername] = useState(profile.username);
  const [role, setRole] = useState(profile.role);
  const [bio, setBio] = useState(profile.bio);
  const [campus, setCampus] = useState(profile.campus);
  const [location, setLocation] = useState(profile.location);
  const [locationVisibility, setLocationVisibility] = useState<Visibility>(profile.locationVisibility);
  const [education, setEducation] = useState(profile.education);
  const [github, setGithub] = useState(profile.github);
  const [portfolio, setPortfolio] = useState(profile.portfolio);
  const [acceptingRequests, setAcceptingRequests] = useState(profile.acceptingRequests);
  const [avatar, setAvatar] = useState(currentAvatar);

  const [skills, setSkills] = useState<string[]>(profile.skills);
  const [skillDraft, setSkillDraft] = useState('');
  const [interests, setInterests] = useState<string[]>(profile.interests);
  const [interestDraft, setInterestDraft] = useState('');

  const [rhythm, setRhythm] = useState<DailyRhythmBlock[]>(profile.rhythm);
  const [editingBlockId, setEditingBlockId] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const cleanHandle = username.replace(/^@/, '').trim().toLowerCase();
  const handleTaken = people.some(
    (p) => p.username.toLowerCase() === cleanHandle && p.username.toLowerCase() !== profile.username.toLowerCase()
  );

  const handleAvatarFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setAvatar(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const addSkill = () => {
    const v = skillDraft.trim();
    if (!v || skills.includes(v)) return;
    setSkills([...skills, v]);
    setSkillDraft('');
  };

  const addInterest = () => {
    const v = interestDraft.trim();
    if (!v || interests.includes(v)) return;
    setInterests([...interests, v]);
    setInterestDraft('');
  };

  const updateBlock = (id: string, patch: Partial<DailyRhythmBlock>) => {
    setRhythm((prev) => prev.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  };

  const addBlock = () => {
    const id = `rb-${Date.now()}`;
    setRhythm((prev) => [
      ...prev,
      {
        id,
        role: 'Focus',
        title: 'New focus block',
        description: '',
        startHour: 19,
        endHour: 21,
        accent: 'brand',
        tags: [],
        visibility: 'Public',
      },
    ]);
    setEditingBlockId(id);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !cleanHandle || handleTaken) return;
    onSave(
      {
        ...profile,
        name: name.trim(),
        username: cleanHandle,
        role: role.trim(),
        bio: bio.trim(),
        campus: campus.trim(),
        location: location.trim(),
        locationVisibility,
        education: education.trim(),
        github: safeExternalUrl(github),
        portfolio: safeExternalUrl(portfolio),
        acceptingRequests,
        skills,
        interests,
        rhythm,
      },
      avatar
    );
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2600);
  };

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-[820px] space-y-6 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={() => onNavigate('/profile')}
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-medium text-muted hover:text-ink"
          >
            <ArrowLeft className="size-3.5" /> Back to profile
          </button>
          <h1 className="font-display text-2xl font-bold tracking-tight text-ink">Edit profile</h1>
          <p className="mt-0.5 text-sm text-muted">
            Updates persist immediately and power Mind Match compatibility and your Daily Rhythm card.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {savedNotice && (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-mint">
              <Check className="size-3.5" /> Saved
            </span>
          )}
          <ActionButton type="submit" variant="primary" disabled={!name.trim() || !cleanHandle || handleTaken}>
            Save changes
          </ActionButton>
        </div>
      </div>

      {/* Avatar Section */}
      <section className="space-y-4 rounded-2xl border border-line bg-panel p-5">
        <h2 className="font-display text-sm font-bold text-ink">Profile photo</h2>
        <div className="flex flex-wrap items-center gap-5">
          <img src={avatar} alt="Profile avatar" className="size-20 rounded-full border border-line-strong object-cover" />
          <div className="space-y-2.5">
            <div className="flex flex-wrap gap-2">
              {ASSETS.avatars.map((src, idx) => (
                <button
                  key={src}
                  type="button"
                  onClick={() => setAvatar(src)}
                  aria-label={`Use studio avatar ${idx + 1}`}
                  className={`overflow-hidden rounded-full border-2 transition-transform hover:scale-105 ${
                    avatar === src ? 'border-brand' : 'border-transparent opacity-80'
                  }`}
                >
                  <img src={src} alt="" className="size-10 object-cover" />
                </button>
              ))}
            </div>
            <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-xl border border-line bg-subtle px-3 text-xs font-medium text-ink hover:border-line-strong">
              <ImagePlus className="size-3.5 text-brand" /> Upload image
              <input type="file" accept="image/*" onChange={handleAvatarFile} className="hidden" />
            </label>
          </div>
        </div>
      </section>

      {/* Identity */}
      <section className="space-y-4 rounded-2xl border border-line bg-panel p-5">
        <h2 className="font-display text-sm font-bold text-ink">Identity &amp; bio</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="space-y-1.5 text-xs font-medium text-muted">
            <span>Display name</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-11 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:outline-none"
            />
          </label>
          <label className="space-y-1.5 text-xs font-medium text-muted">
            <span>Username</span>
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className={`h-11 w-full rounded-xl border bg-canvas px-3 font-mono text-sm text-ink focus:outline-none ${
                handleTaken ? 'border-danger focus:border-danger' : 'border-line focus:border-brand'
              }`}
            />
            {handleTaken && (
              <span className="flex items-center gap-1 text-[11px] text-danger">
                <AlertTriangle className="size-3" /> Handle is already used by another builder.
              </span>
            )}
          </label>
          <label className="space-y-1.5 text-xs font-medium text-muted sm:col-span-2">
            <span>Headline / role</span>
            <input
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="h-11 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:outline-none"
            />
          </label>
          <label className="space-y-1.5 text-xs font-medium text-muted sm:col-span-2">
            <span>Bio</span>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full resize-y rounded-xl border border-line bg-canvas p-3 text-sm text-ink focus:border-brand focus:outline-none"
            />
          </label>
          <label className="space-y-1.5 text-xs font-medium text-muted">
            <span>Campus / cohort</span>
            <input
              value={campus}
              onChange={(e) => setCampus(e.target.value)}
              className="h-11 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:outline-none"
            />
          </label>
          <label className="space-y-1.5 text-xs font-medium text-muted">
            <span>Education</span>
            <input
              value={education}
              onChange={(e) => setEducation(e.target.value)}
              className="h-11 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:outline-none"
            />
          </label>
        </div>
      </section>

      {/* Skills & Interests */}
      <section className="space-y-5 rounded-2xl border border-line bg-panel p-5">
        <h2 className="font-display text-sm font-bold text-ink">Skills &amp; interests</h2>
        <div className="space-y-2.5">
          <span className="text-xs font-medium text-muted">Skills</span>
          <div className="flex flex-wrap gap-1.5">
            {skills.map((s) => (
              <span
                key={s}
                className="inline-flex items-center gap-1 rounded-lg border border-line bg-subtle px-2.5 py-1 text-xs text-ink"
              >
                {s}
                <button
                  type="button"
                  aria-label={`Remove skill ${s}`}
                  onClick={() => setSkills(skills.filter((x) => x !== s))}
                  className="text-muted hover:text-danger"
                >
                  <X className="size-3" />
                </button>
              </span>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              value={skillDraft}
              onChange={(e) => setSkillDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addSkill();
                }
              }}
              placeholder="Add skill…"
              className="h-10 flex-1 rounded-xl border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:outline-none"
            />
            <ActionButton type="button" variant="secondary" size="sm" onClick={addSkill}>
              <Plus className="size-4" /> Add
            </ActionButton>
          </div>
        </div>

        <div className="space-y-2.5">
          <span className="text-xs font-medium text-muted">Interests</span>
          <div className="flex flex-wrap gap-1.5">
            {interests.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 rounded-lg border border-line bg-subtle px-2.5 py-1 text-xs text-ink"
              >
                {tag}
                <button
                  type="button"
                  aria-label={`Remove interest ${tag}`}
                  onClick={() => setInterests(interests.filter((x) => x !== tag))}
                  className="text-muted hover:text-danger"
                >
                  <X className="size-3" />
                </button>
              </span>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              value={interestDraft}
              onChange={(e) => setInterestDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addInterest();
                }
              }}
              placeholder="Add interest…"
              className="h-10 flex-1 rounded-xl border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:outline-none"
            />
            <ActionButton type="button" variant="secondary" size="sm" onClick={addInterest}>
              <Plus className="size-4" /> Add
            </ActionButton>
          </div>
        </div>
      </section>

      {/* Links & Visibility */}
      <section className="space-y-4 rounded-2xl border border-line bg-panel p-5">
        <h2 className="font-display text-sm font-bold text-ink">Links &amp; privacy</h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="space-y-1.5 text-xs font-medium text-muted">
            <span>GitHub URL</span>
            <input
              value={github}
              onChange={(e) => setGithub(e.target.value)}
              placeholder="https://github.com/handle"
              className="h-11 w-full rounded-xl border border-line bg-canvas px-3 font-mono text-xs text-ink focus:border-brand focus:outline-none"
            />
          </label>
          <label className="space-y-1.5 text-xs font-medium text-muted">
            <span>Portfolio URL</span>
            <input
              value={portfolio}
              onChange={(e) => setPortfolio(e.target.value)}
              placeholder="https://your-site.dev"
              className="h-11 w-full rounded-xl border border-line bg-canvas px-3 font-mono text-xs text-ink focus:border-brand focus:outline-none"
            />
          </label>
          <label className="space-y-1.5 text-xs font-medium text-muted">
            <span>Location label</span>
            <input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="h-11 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:outline-none"
            />
          </label>
          <label className="space-y-1.5 text-xs font-medium text-muted">
            <span>Location visibility</span>
            <select
              value={locationVisibility}
              onChange={(e) => setLocationVisibility(e.target.value as Visibility)}
              className="h-11 w-full rounded-xl border border-line bg-canvas px-3 text-sm text-ink focus:border-brand focus:outline-none"
            >
              {VISIBILITIES.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="flex cursor-pointer items-center justify-between gap-4 border-t border-line pt-4 text-sm">
          <div>
            <span className="font-medium text-ink">Accepting collaboration requests</span>
            <p className="text-xs text-muted">Turn off to pause incoming invites while shipping.</p>
          </div>
          <input
            type="checkbox"
            checked={acceptingRequests}
            onChange={(e) => setAcceptingRequests(e.target.checked)}
            className="size-4 accent-[var(--color-action)]"
          />
        </label>
      </section>

      {/* Daily Rhythm CRUD */}
      <section className="space-y-4 rounded-2xl border border-line bg-panel p-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-display text-sm font-bold text-ink">Daily Rhythm blocks</h2>
            <p className="text-xs text-muted">Edit, remove, or add blocks displayed on your profile timeline.</p>
          </div>
          <ActionButton type="button" variant="secondary" size="sm" onClick={addBlock}>
            <Plus className="size-4" /> Add block
          </ActionButton>
        </div>

        <div className="divide-y divide-line rounded-xl border border-line bg-canvas/40">
          {rhythm.length === 0 ? (
            <p className="p-4 text-xs text-muted">No rhythm blocks yet. Add one above to help teammates find overlap.</p>
          ) : (
            rhythm.map((block) => {
              const editing = editingBlockId === block.id;
              return (
                <div key={block.id} className="p-4 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-ink">{block.title}</p>
                      <p className="font-mono text-xs text-muted tabular-nums">
                        {String(block.startHour).padStart(2, '0')}:00–{String(block.endHour).padStart(2, '0')}:00 · {block.role} · {block.visibility}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEditingBlockId(editing ? null : block.id)}
                        className="min-h-9 rounded-lg px-2.5 text-xs font-medium text-brand hover:bg-subtle"
                      >
                        {editing ? 'Done' : 'Edit'}
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${block.title}`}
                        onClick={() => setRhythm(rhythm.filter((b) => b.id !== block.id))}
                        className="grid size-9 place-items-center rounded-lg text-muted hover:bg-subtle hover:text-danger"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                  </div>
                  {editing && (
                    <div className="grid grid-cols-1 gap-3 border-t border-line pt-3 sm:grid-cols-2">
                      <input
                        value={block.title}
                        onChange={(e) => updateBlock(block.id, { title: e.target.value })}
                        placeholder="Title"
                        className="h-10 rounded-lg border border-line bg-panel px-3 text-sm text-ink"
                      />
                      <input
                        value={block.role}
                        onChange={(e) => updateBlock(block.id, { role: e.target.value })}
                        placeholder="Role label"
                        className="h-10 rounded-lg border border-line bg-panel px-3 text-sm text-ink"
                      />
                      <div className="flex gap-2">
                        <input
                          type="number"
                          min={0}
                          max={23}
                          value={block.startHour}
                          onChange={(e) => updateBlock(block.id, { startHour: Number(e.target.value) })}
                          aria-label="Start hour"
                          className="h-10 w-full rounded-lg border border-line bg-panel px-2.5 font-mono text-sm text-ink tabular-nums"
                        />
                        <input
                          type="number"
                          min={1}
                          max={24}
                          value={block.endHour}
                          onChange={(e) => updateBlock(block.id, { endHour: Number(e.target.value) })}
                          aria-label="End hour"
                          className="h-10 w-full rounded-lg border border-line bg-panel px-2.5 font-mono text-sm text-ink tabular-nums"
                        />
                      </div>
                      <div className="flex gap-2">
                        <select
                          value={block.accent}
                          onChange={(e) => updateBlock(block.id, { accent: e.target.value as DailyRhythmBlock['accent'] })}
                          className="h-10 flex-1 rounded-lg border border-line bg-panel px-2.5 text-xs text-ink"
                        >
                          {ACCENTS.map((a) => (
                            <option key={a} value={a}>
                              Accent: {a}
                            </option>
                          ))}
                        </select>
                        <select
                          value={block.visibility}
                          onChange={(e) => updateBlock(block.id, { visibility: e.target.value as Visibility })}
                          className="h-10 flex-1 rounded-lg border border-line bg-panel px-2.5 text-xs text-ink"
                        >
                          {VISIBILITIES.map((v) => (
                            <option key={v} value={v}>
                              {v}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </section>

      <div className="flex items-center justify-between gap-3 border-t border-line pt-4">
        <button
          type="button"
          onClick={() => onNavigate('/legal/privacy')}
          className="text-xs text-muted hover:text-brand"
        >
          Manage data consent &amp; DPDP rights →
        </button>
        <ActionButton type="submit" variant="primary" disabled={!name.trim() || !cleanHandle || handleTaken}>
          Save profile
        </ActionButton>
      </div>
    </form>
  );
}
