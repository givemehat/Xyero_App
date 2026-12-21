import { useState, type FormEvent } from 'react';
import { ALL_DOMAINS } from '../../data/seed';
import { generateProjectPid } from '../../lib/engine';
import type { DomainTopic, Person, Post, UserPreferences } from '../../types';
import { ActionButton, GlassSheet, inputCls } from '../LiquidUI';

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
  const [skills, setSkills] = useState('React, TypeScript, Python');
  const [roleName, setRoleName] = useState('Frontend Engineer');
  const [roleCount, setRoleCount] = useState(1);
  const [mode, setMode] = useState<Post['mode']>('Hybrid');
  const [commitment] = useState('6–8 hrs/wk');
  const [isSgi, setIsSgi] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) return;
    const pid = generateProjectPid();
    const post: Post = {
      id: `post-${Date.now()}`,
      projectPid: pid,
      author,
      category,
      topic,
      title: title.trim(),
      description: description.trim(),
      tags: skills.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 5),
      status: category === 'Looking for Teammate' ? 'Recruiting' : 'Open',
      mode,
      commitment,
      isSgiLabelled: isSgi,
      roles:
        category === 'Looking for Teammate'
          ? [{ name: roleName.trim() || 'Collaborator', capacity: Math.max(1, roleCount), filled: 0 }]
          : [],
      likes: 0,
      commentCount: 0,
      timeAgo: 'Just now',
      createdAt: Date.now(),
    };
    onPublish(post);
  };

  return (
    <GlassSheet
      title="Create on XYERO"
      subtitle="Every project automatically receives a permanent #XY-XXXXXX ID."
      onClose={onClose}
      glassStyle={prefs.glassStyle}
      reducedTransparency={prefs.reducedTransparency}
      sheet
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1.5 text-xs font-semibold text-ink">
            Type
            <select value={category} onChange={(e) => setCategory(e.target.value as Post['category'])} className={inputCls}>
              <option>Looking for Teammate</option>
              <option>Project Showcase</option>
              <option>Update</option>
              <option>Event</option>
            </select>
          </label>
          <label className="grid gap-1.5 text-xs font-semibold text-ink">
            Domain Hub
            <select value={topic} onChange={(e) => setTopic(e.target.value as DomainTopic)} className={inputCls}>
              {ALL_DOMAINS.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
          </label>
        </div>

        <label className="grid gap-1.5 text-xs font-semibold text-ink">
          Title
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Offline-first exam revision app for campus"
            className={inputCls}
          />
        </label>

        <label className="grid gap-1.5 text-xs font-semibold text-ink">
          Summary (keep it sharp — ≤3 lines on feed)
          <textarea
            rows={3}
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="What are you building and who do you need?"
            className={inputCls}
          />
        </label>

        {category === 'Looking for Teammate' && (
          <div className="grid gap-3 sm:grid-cols-[1fr_92px]">
            <label className="grid gap-1.5 text-xs font-semibold text-ink">
              Open role
              <input type="text" value={roleName} onChange={(e) => setRoleName(e.target.value)} className={inputCls} />
            </label>
            <label className="grid gap-1.5 text-xs font-semibold text-ink">
              Slots
              <input
                type="number"
                min={1}
                max={6}
                value={roleCount}
                onChange={(e) => setRoleCount(Number(e.target.value))}
                className={inputCls}
              />
            </label>
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-3">
          <label className="grid gap-1.5 text-xs font-semibold text-ink sm:col-span-1">
            Mode
            <select value={mode} onChange={(e) => setMode(e.target.value as Post['mode'])} className={inputCls}>
              <option>Hybrid</option>
              <option>Remote</option>
              <option>Campus</option>
            </select>
          </label>
          <label className="grid gap-1.5 text-xs font-semibold text-ink sm:col-span-2">
            Skills (comma-separated)
            <input type="text" value={skills} onChange={(e) => setSkills(e.target.value)} className={inputCls} />
          </label>
        </div>

        <label className="flex min-h-11 items-center gap-3 rounded-xl border border-line bg-canvas/60 px-3.5 text-xs text-muted">
          <input
            type="checkbox"
            checked={isSgi}
            onChange={(e) => setIsSgi(e.target.checked)}
            className="size-4 accent-action"
          />
          <span>Label attached media as AI-generated (IT Rules 2026 SGI compliance)</span>
        </label>

        <div className="flex justify-end gap-2 border-t border-line pt-4">
          <ActionButton variant="ghost" onClick={onClose}>
            Cancel
          </ActionButton>
          <ActionButton type="submit" variant="primary">
            Publish to feed
          </ActionButton>
        </div>
      </form>
    </GlassSheet>
  );
}

export default CreatePostModal;
