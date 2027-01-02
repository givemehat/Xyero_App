import { supabase } from './supabase';
import { workerApi } from './workerApi';
import { ASSETS } from '../data/seed';
import { safeUrl } from './engine';
import type { DomainTopic, Person, Post, ProjectRoleSlot } from '../types';

interface SbPublicProfile {
  id: string;
  name: string;
  role: string;
  college: string;
  bio: string;
  photo: string | null;
  skills: string[] | null;
  looking_for: string | null;
  created_at: string;
}

interface SbPublicTalent {
  id: string;
  user_id: string;
  display_name: string;
  headline: string;
  bio: string;
  skills: string[] | null;
  experience_level: string;
  availability: string;
  github: string | null;
  portfolio: string | null;
  looking_for: string[] | null;
}

interface SbPublicListing {
  id: string;
  title: string;
  description: string;
  type: string;
  event: string;
  deadline: string | null;
  owner_id: string;
  owner_name: string;
  owner_role: string;
  owner_college: string;
  owner_photo: string | null;
  skills_needed: string[] | null;
  slots: number;
  total_slots: number;
  status: string;
  created_at: string;
  project_pid?: string | null;
  domain_topic?: string | null;
  mode?: string | null;
  commitment?: string | null;
  cover_image?: string | null;
  cover_title?: string | null;
  cover_subtitle?: string | null;
  is_sgi_labelled?: boolean | null;
  roles_json?: ProjectRoleSlot[] | null;
  links_json?: { label: string; url: string }[] | null;
  images_json?: string[] | null;
  youtube_url?: string | null;
  likes_count?: number | null;
  comments_count?: number | null;
}

function inferDomain(skills: string[], fallback = ''): DomainTopic {
  const blob = `${skills.join(' ')} ${fallback}`.toLowerCase();
  if (/pytorch|tensorflow|ml|ai|vision|yolo|llm|rag|nlp|data/.test(blob)) return 'AI/ML';
  if (/security|ctf|cyber|pentest|network|rust|soc/.test(blob)) return 'Cybersecurity';
  if (/figma|ui|ux|design|motion|brand/.test(blob)) return 'Design';
  if (/research|paper|thesis|lab|ieee/.test(blob)) return 'Research';
  if (/valorant|esport|gaming|bgmi|cs2/.test(blob)) return 'Esports';
  if (/football|track|sport|athlete|cricket/.test(blob)) return 'Sports';
  if (/hackathon|sih|sprint|startup/.test(blob)) return 'Hackathons';
  return 'Web Dev';
}

function slugifyHandle(name: string, id: string): string {
  const clean = name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
  return clean || id.slice(0, 12);
}

function relativeTime(iso: string): string {
  const diffMs = Math.max(0, Date.now() - Date.parse(iso));
  const mins = Math.floor(diffMs / 60000);
  if (mins < 60) return `${Math.max(1, mins)}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return `${Math.floor(days / 30)}mo ago`;
}

function hashOverlap(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return 68 + Math.abs(h % 29);
}

export async function fetchLiveWorkspaceData(): Promise<{ people: Person[]; posts: Post[]; source: 'supabase' }> {
  // Prefer the edge-cached Worker API (same-origin in production, /api proxy in dev).
  // Falls back to direct Supabase safe-view reads if the Worker is unavailable.
  let profiles: SbPublicProfile[];
  let talents: SbPublicTalent[];
  let listings: SbPublicListing[];
  try {
    const [feed, people] = await Promise.all([workerApi.feed(50), workerApi.people()]);
    profiles = people.profiles as SbPublicProfile[];
    talents = people.talents as SbPublicTalent[];
    listings = feed.items as SbPublicListing[];
  } catch {
    if (!supabase) throw new Error('Supabase client is not configured');
    const [profRes, talentRes, listRes] = await Promise.all([
      supabase
        .from('public_profiles')
        .select('id,name,role,college,bio,photo,skills,looking_for,created_at')
        .order('created_at', { ascending: false })
        .limit(100),
      supabase
        .from('public_talent_profiles')
        .select('id,user_id,display_name,headline,bio,skills,experience_level,availability,github,portfolio,looking_for')
        .limit(100),
      supabase
        .from('public_listings')
        .select('id,title,description,type,event,deadline,owner_id,owner_name,owner_role,owner_college,owner_photo,skills_needed,slots,total_slots,status,created_at,project_pid,domain_topic,mode,commitment,cover_image,cover_title,cover_subtitle,is_sgi_labelled,roles_json,links_json,images_json,youtube_url,likes_count,comments_count')
        .order('created_at', { ascending: false })
        .limit(50),
    ]);
    if (profRes.error) throw profRes.error;
    if (listRes.error) throw listRes.error;
    profiles = (profRes.data ?? []) as SbPublicProfile[];
    talents = (talentRes.data ?? []) as SbPublicTalent[];
    listings = (listRes.data ?? []) as SbPublicListing[];
  }

  const talentByUserId = new Map<string, SbPublicTalent>();
  for (const t of talents) {
    if (t.user_id) talentByUserId.set(t.user_id, t);
  }

  const peopleById = new Map<string, Person>();
  const people: Person[] = profiles.map((p, idx) => {
    const t = talentByUserId.get(p.id);
    const skills = (t?.skills?.length ? t.skills : p.skills) ?? ['Collaboration'];
    const domain = inferDomain(skills, `${p.role} ${t?.headline ?? ''}`);
    const person: Person = {
      id: p.id,
      name: p.name || t?.display_name || 'XYERO Builder',
      username: slugifyHandle(p.name || 'builder', p.id),
      role: t?.headline || p.role || 'Builder',
      campus: p.college || 'Global Network',
      education: t?.experience_level || p.role || 'Builder',
      domain,
      bio: t?.bio || p.bio || '',
      photo: p.photo || ASSETS.avatars[idx % ASSETS.avatars.length],
      verified: Boolean(t?.github || t?.portfolio || p.college),
      skills,
      interests: (t?.looking_for?.length ? t.looking_for : [domain]).filter(Boolean),
      mode: p.college ? 'Hybrid' : 'Remote',
      timezone: 'IST',
      hoursPerWeek: 8,
      availabilityWindow: '7:00 PM – 11:00 PM IST',
      activeHours: [19, 23],
      overlapScore: hashOverlap(p.id),
      evidence: t?.github ? 'GitHub proof attached' : p.college ? `Verified campus · ${p.college}` : 'Active builder profile',
      proofLinks: {
        ...(t?.github ? { github: t.github } : {}),
        ...(t?.portfolio ? { portfolio: t.portfolio } : {}),
      },
      genderIdentity: 'Prefer not to say',
      level: t?.github ? 4 : 3,
      impactScore: t?.github ? 62 : 48,
      responseRate: 0.85,
      shippedCount: t?.github ? 2 : 1,
    };
    peopleById.set(p.id, person);
    return person;
  });

  const posts: Post[] = listings.map((l, idx) => {
    const owner =
      peopleById.get(l.owner_id) ??
      ({
        id: l.owner_id || `owner-${idx}`,
        name: l.owner_name || 'XYERO Builder',
        username: slugifyHandle(l.owner_name || 'builder', l.id),
        role: l.owner_role || 'Builder',
        campus: l.owner_college || 'Global Network',
        education: l.owner_role || 'Builder',
        domain: inferDomain(l.skills_needed ?? [], `${l.title} ${l.event}`),
        bio: '',
        photo: l.owner_photo || ASSETS.avatars[idx % ASSETS.avatars.length],
        verified: Boolean(l.owner_college),
        skills: l.skills_needed ?? [],
        interests: [],
        mode: 'Hybrid',
        timezone: 'IST',
        hoursPerWeek: 8,
        availabilityWindow: '7:00 PM – 11:00 PM IST',
        activeHours: [19, 23],
        overlapScore: hashOverlap(l.owner_id || l.id),
        evidence: l.owner_college ? `Verified · ${l.owner_college}` : 'Active organizer',
        proofLinks: {},
        genderIdentity: 'Prefer not to say',
        level: 3,
        impactScore: 50,
        responseRate: 0.85,
        shippedCount: 1,
      } satisfies Person);

    const skills = l.skills_needed ?? [];
    const totalSlots = Math.max(1, l.total_slots || l.slots || 1);
    const openSlots = Math.max(0, Math.min(totalSlots, l.slots ?? 0));
    const filledSlots = Math.max(0, totalSlots - openSlots);
    const roles: ProjectRoleSlot[] =
      Array.isArray(l.roles_json) && l.roles_json.length > 0
        ? l.roles_json
        : [
            {
              name: skills[0] ? `${skills[0]} Collaborator` : 'Core Teammate',
              capacity: totalSlots,
              filled: filledSlots,
            },
          ];
    const remainingSlots = roles.reduce((sum, r) => sum + Math.max(0, r.capacity - r.filled), 0);

    const pidNum = Math.abs(
      Array.from(l.id).reduce((acc, ch) => (acc * 33 + ch.charCodeAt(0)) | 0, 5381)
    )
      .toString()
      .slice(0, 6)
      .padStart(6, '0');

    return {
      id: l.id,
      projectPid: l.project_pid || `#XY-${pidNum}`,
      author: owner,
      category: l.type === 'showcase' ? 'Project Showcase' : 'Looking for Teammate',
      topic: inferDomain(skills, `${l.title} ${l.event} ${l.domain_topic ?? ''}`),
      title: l.title,
      description: l.description,
      tags: skills.slice(0, 5),
      status:
        remainingSlots === 0
          ? 'Team Filled'
          : l.status?.toLowerCase() === 'in_progress'
          ? 'In Progress'
          : l.status?.toLowerCase() === 'open'
          ? 'Open'
          : 'Recruiting',
      mode:
        (l.mode === 'Remote' || l.mode === 'Hybrid' || l.mode === 'Campus'
          ? l.mode
          : l.event?.toLowerCase().includes('remote')
          ? 'Remote'
          : 'Hybrid'),
      commitment: l.commitment || (l.deadline ? `Due ${l.deadline}` : '6-8 hrs/wk'),
      coverImage: l.cover_image ?? undefined,
      coverTitle: l.cover_title ?? undefined,
      coverSubtitle: l.cover_subtitle ?? undefined,
      isSgiLabelled: Boolean(l.is_sgi_labelled),
      roles,
      objectives: l.event ? [`Event / Sprint: ${l.event}`] : undefined,
      links: Array.isArray(l.links_json) ? l.links_json : undefined,
      images: Array.isArray(l.images_json) ? l.images_json : undefined,
      youtubeUrl: l.youtube_url ?? undefined,
      youtubeId: (() => {
        const u = l.youtube_url ? safeUrl(l.youtube_url) : '';
        if (!u) return undefined;
        try {
          const parsed = new URL(u);
          const host = parsed.hostname.toLowerCase();
          if (host === 'youtu.be') return parsed.pathname.replace(/^\/+/, '').split('/')[0]?.slice(0, 11);
          if (host.includes('youtube.com')) {
            return parsed.searchParams.get('v')?.slice(0, 11)
              ?? parsed.pathname.match(/^\/(embed|shorts|live)\/([A-Za-z0-9_-]{11})/)?.[2];
          }
        } catch { /* ignore */ }
        return undefined;
      })(),
      likes: l.likes_count ?? 0,
      commentCount: l.comments_count ?? 0,
      timeAgo: relativeTime(l.created_at),
      createdAt: Date.parse(l.created_at) || Date.now(),
    };
  });

  return { people, posts, source: 'supabase' };
}
