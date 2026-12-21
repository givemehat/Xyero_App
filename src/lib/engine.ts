import type {
  DomainTopic,
  FunnelMetrics,
  Person,
  ProjectRoleSlot,
  RankedCandidate,
  Requirement,
  WellbeingState,
} from '../types';

const SKILL_DICTIONARY: Array<{ canonical: string; aliases: string[] }> = [
  { canonical: 'Python', aliases: ['python', 'py', 'django', 'flask'] },
  { canonical: 'PyTorch', aliases: ['pytorch', 'torch', 'deep learning', 'neural net'] },
  { canonical: 'React', aliases: ['react', 'reactjs', 'next.js', 'nextjs', 'frontend'] },
  { canonical: 'TypeScript', aliases: ['typescript', 'ts', 'javascript', 'js'] },
  { canonical: 'FastAPI', aliases: ['fastapi', 'fast api', 'backend', 'api'] },
  { canonical: 'Rust', aliases: ['rust', 'systems'] },
  { canonical: 'Kotlin', aliases: ['kotlin', 'android', 'compose'] },
  { canonical: 'Figma', aliases: ['figma', 'ui/ux', 'ui ux', 'designer', 'design', 'liquid glass'] },
  { canonical: 'PostgreSQL', aliases: ['postgres', 'postgresql', 'pgvector', 'sql', 'database'] },
  { canonical: 'Security', aliases: ['cybersecurity', 'security', 'ctf', 'pentest', 'infosec'] },
  { canonical: 'Valorant', aliases: ['valorant', 'esports', 'fps', 'igl', 'gaming'] },
  { canonical: 'Robotics', aliases: ['robotics', 'ros', 'arduino', 'iot', 'hardware'] },
  { canonical: 'ML', aliases: ['ml', 'machine learning', 'ai', 'llm', 'rag', 'nlp'] },
];

const DOMAIN_HINTS: Array<{ domain: DomainTopic; aliases: string[] }> = [
  { domain: 'AI/ML', aliases: ['ai', 'ml', 'machine learning', 'llm', 'rag', 'pytorch', 'nlp'] },
  { domain: 'Web Dev', aliases: ['web', 'react', 'next', 'frontend', 'fullstack', 'full-stack'] },
  { domain: 'Cybersecurity', aliases: ['cyber', 'security', 'ctf', 'network', 'sentinel'] },
  { domain: 'Hackathons', aliases: ['hackathon', 'sih', 'sprint', 'competition', '48h'] },
  { domain: 'Esports', aliases: ['valorant', 'esports', 'squad', 'tournament', 'gaming'] },
  { domain: 'Sports', aliases: ['football', 'basketball', 'athlete', 'badminton', 'track'] },
  { domain: 'Research', aliases: ['research', 'paper', 'lab', 'thesis', 'ieee'] },
  { domain: 'Design', aliases: ['design', 'figma', 'ui/ux', 'motion', 'prototype'] },
];

/**
 * Generates deterministic 6-digit project IDs matching Ovuge/XYERO convention (#XY-482910).
 */
export function generateProjectPid(seed?: number): string {
  const num = seed ?? Math.floor(100000 + Math.random() * 899999);
  return `#XY-${String(Math.abs(num)).slice(0, 6).padStart(6, '0')}`;
}

/**
 * Parses a natural-language Mind Match query into structured hard (must) & soft (preferred) requirements.
 */
export function extractRequirements(prompt: string): Requirement[] {
  const lower = prompt.toLowerCase();
  const out: Requirement[] = [];
  const seen = new Set<string>();

  const push = (type: Requirement['type'], value: string, must: boolean) => {
    const key = `${type}:${value.toLowerCase()}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ id: key, type, value, must });
  };

  for (const entry of SKILL_DICTIONARY) {
    if (entry.aliases.some((alias) => lower.includes(alias))) {
      // Treat first 2 detected skills or explicitly mandated words as must-have
      const explicitMust =
        lower.includes('must') || lower.includes('need') || lower.includes('required') || out.filter((r) => r.must).length < 2;
      push('Skill', entry.canonical, explicitMust);
    }
  }

  for (const hint of DOMAIN_HINTS) {
    if (hint.aliases.some((alias) => lower.includes(alias))) {
      push('Domain', hint.domain, false);
      break;
    }
  }

  if (lower.includes('remote')) push('Mode', 'Remote', true);
  else if (lower.includes('campus') || lower.includes('in-person') || lower.includes('gbu')) push('Mode', 'Campus', false);
  else if (lower.includes('hybrid')) push('Mode', 'Hybrid', false);

  if (lower.includes('evening') || lower.includes('night') || lower.includes('8') || lower.includes('9')) {
    push('Availability', 'Evening overlap', false);
  }
  if (lower.includes('weekend')) {
    push('Availability', 'Weekend sprints', false);
  }

  return out;
}

/**
 * Calculates local overlapping hours between two [start, end] 24h windows.
 */
export function computeAvailabilityOverlap(a: [number, number], b: [number, number]): number {
  const start = Math.max(a[0], b[0]);
  const end = Math.min(a[1], b[1]);
  return Math.max(0, end - start);
}

/**
 * Deterministic hybrid ranker (100% explainable weights from XYERO PRD):
 * Skills 40% + Domain/Education 15% + Proof/Experience 15% + Interests 15% + Availability 10% + Mode 5%
 *
 * FAIRNESS CONTRACT: Gender, name, and protected attributes are NEVER passed into score computation.
 * Optional `genderFilter` acts strictly as an explicit deterministic user-selected peer filter
 * (e.g., women-only hackathons or campus sports squads).
 */
export function rankCandidates(
  candidates: Person[],
  requirements: Requirement[],
  viewerWindow: [number, number] = [19, 22],
  options: { genderFilter?: 'All' | 'Woman' | 'Man' | 'Non-binary' } = {}
): { ranked: RankedCandidate[]; excluded: RankedCandidate[] } {
  const genderFilter = options.genderFilter ?? 'All';
  const skillReqs = requirements.filter((r) => r.type === 'Skill');
  const domainReqs = requirements.filter((r) => r.type === 'Domain');
  const modeReqs = requirements.filter((r) => r.type === 'Mode');
  const availReqs = requirements.filter((r) => r.type === 'Availability');

  const ranked: RankedCandidate[] = [];
  const excluded: RankedCandidate[] = [];

  for (const person of candidates) {
    // Deterministic user-selected cohort filter (never affects score)
    if (genderFilter !== 'All' && person.genderIdentity !== genderFilter) {
      continue;
    }

    const personSkillsLower = person.skills.map((s) => s.toLowerCase());
    const personInterestsLower = person.interests.map((i) => i.toLowerCase());

    const matchedSkills: string[] = [];
    const missingPreferred: string[] = [];
    const missingRequired: string[] = [];
    let excludedBy: string | undefined;

    for (const req of skillReqs) {
      const target = req.value.toLowerCase();
      const hasExact = personSkillsLower.some((s) => s === target || s.includes(target) || target.includes(s));
      const hasInterest = personInterestsLower.some((i) => i.includes(target));
      if (hasExact || hasInterest) {
        matchedSkills.push(req.value);
      } else if (req.must) {
        missingRequired.push(req.value);
      } else {
        missingPreferred.push(req.value);
      }
    }

    if (missingRequired.length > 0) {
      excludedBy = `Missing required ${missingRequired.length === 1 ? 'skill' : 'skills'}: ${missingRequired.join(', ')}`;
    }

    for (const req of modeReqs) {
      if (req.must && person.mode.toLowerCase() !== req.value.toLowerCase() && person.mode !== 'Hybrid') {
        excludedBy = excludedBy ?? `Mode mismatch (requires ${req.value})`;
      }
    }

    // Weighted breakdown (purely merit, domain, proof, availability, mode)
    const skillsScore =
      skillReqs.length === 0
        ? 34
        : Math.round((matchedSkills.length / skillReqs.length) * 40);

    const domainHit =
      domainReqs.length === 0 ||
      domainReqs.some((r) => person.domain.toLowerCase() === r.value.toLowerCase() || personInterestsLower.some((i) => i.includes(r.value.toLowerCase())));
    const domainScore = domainHit ? 15 : 8;

    const proofBase = person.verified ? 9 : 4;
    const shippedBonus = Math.min(6, person.shippedCount * 2);
    const proofScore = Math.min(15, proofBase + shippedBonus);

    const interestHits = requirements.filter((r) =>
      personInterestsLower.some((i) => i.includes(r.value.toLowerCase())) ||
      personSkillsLower.some((s) => s.includes(r.value.toLowerCase()))
    ).length;
    const interestsScore = requirements.length === 0 ? 11 : Math.min(15, Math.round((interestHits / Math.max(1, requirements.length)) * 15) + 3);

    const overlapHours = computeAvailabilityOverlap(person.activeHours, viewerWindow);
    const wantsEvening = availReqs.some((r) => r.value.toLowerCase().includes('evening'));
    const availabilityScore =
      overlapHours >= 2 ? 10 : overlapHours >= 1 ? 8 : wantsEvening && person.activeHours[1] >= 20 ? 7 : 4;

    const modeMatch =
      modeReqs.length === 0 ||
      modeReqs.some((r) => r.value.toLowerCase() === person.mode.toLowerCase()) ||
      person.mode === 'Hybrid';
    const modeScore = modeMatch ? 5 : 2;

    const total = Math.max(0, Math.min(100, skillsScore + domainScore + proofScore + interestsScore + availabilityScore + modeScore));

    const reasons: string[] = [];
    if (skillReqs.length > 0) reasons.push(`${matchedSkills.length}/${skillReqs.length} target skills`);
    if (overlapHours > 0) reasons.push(`${overlapHours}h schedule overlap`);
    if (person.verified) reasons.push('Verified proof');
    if (modeMatch && modeReqs.length > 0) reasons.push(`${person.mode} ready`);

    const entry: RankedCandidate = {
      person,
      score: total,
      breakdown: {
        skills: skillsScore,
        domain: domainScore,
        proof: proofScore,
        interests: interestsScore,
        availability: availabilityScore,
        mode: modeScore,
      },
      matchedSkills,
      missingPreferred,
      overlapHours,
      reasons,
      excludedBy,
    };

    if (excludedBy) excluded.push(entry);
    else ranked.push(entry);
  }

  ranked.sort((a, b) => b.score - a.score || b.overlapHours - a.overlapHours || b.person.shippedCount - a.person.shippedCount);
  excluded.sort((a, b) => b.score - a.score);
  return { ranked, excluded };
}

/**
 * Verifies counterfactual fairness delta across gender identities for identical skill/proof profiles.
 * Returns 0 when scoring is strictly neutral.
 */
export function counterfactualGenderDelta(candidate: Person, requirements: Requirement[]): number {
  const asWoman: Person = { ...candidate, name: 'Test A', genderIdentity: 'Woman' };
  const asMan: Person = { ...candidate, name: 'Test B', genderIdentity: 'Man' };
  const rA = rankCandidates([asWoman], requirements).ranked[0]?.score ?? 0;
  const rB = rankCandidates([asMan], requirements).ranked[0]?.score ?? 0;
  return Math.abs(rA - rB);
}

/**
 * Anti-gaming Impact Score from XYERO PRD:
 * Rewards shipped projects, confirmed unique-pair collaborations (30-day cap),
 * and helpful endorsements; applies 0.5x spam dampening if outreach >= 15 and responseRate < 10%.
 */
export function computeImpactScore(input: {
  shippedProjects: number;
  confirmedUniqueCollabs: number;
  verifiedEndorsements: number;
  outreachCount: number;
  positiveReplies: number;
  activeDays: number;
}): { score: number; spamDampened: boolean; responseRate: number } {
  const responseRate = input.outreachCount === 0 ? 1 : input.positiveReplies / input.outreachCount;
  const spamDampened = input.outreachCount >= 15 && responseRate < 0.1;

  const base =
    input.shippedProjects * 18 +
    input.confirmedUniqueCollabs * 9 +
    input.verifiedEndorsements * 6 +
    Math.min(10, Math.round(input.activeDays * 0.4));

  const factor = spamDampened ? 0.5 : 1;
  return {
    score: Math.round(base * factor * 10) / 10,
    spamDampened,
    responseRate: Math.round(responseRate * 100),
  };
}

export function computeFunnelRates(m: FunnelMetrics): {
  outreachRate: number;
  responseRate: number;
  collabRate: number;
  shipRate: number;
} {
  return {
    outreachRate: m.viewed ? Math.round((m.outreach / m.viewed) * 100) : 0,
    responseRate: m.outreach ? Math.round((m.responses / m.outreach) * 100) : 0,
    collabRate: m.responses ? Math.round((m.confirmedCollabs / m.responses) * 100) : 0,
    shipRate: m.confirmedCollabs ? Math.round((m.shippedProjects / m.confirmedCollabs) * 100) : 0,
  };
}

/**
 * Computes digital wellbeing tier strictly separating Building & Collaborating vs Passive Scrolling.
 */
export function computeWellbeingState(
  buildingMinutes: number,
  scrollingMinutes: number,
  limitHours: number
): WellbeingState {
  const clampedLimit = Math.max(2, Math.min(8, limitHours));
  const totalMinutes = buildingMinutes + scrollingMinutes;
  const totalHours = Math.round((totalMinutes / 60) * 10) / 10;

  if (totalHours >= clampedLimit) {
    return {
      buildingMinutes,
      scrollingMinutes,
      totalHours,
      limitHours: clampedLimit,
      level: 'limit',
      headline: `You've been active for ${totalHours}h today`,
      detail: 'Take a mindful pause — your offline energy matters just as much as what you ship.',
    };
  }
  if (totalHours >= clampedLimit * 0.75) {
    return {
      buildingMinutes,
      scrollingMinutes,
      totalHours,
      limitHours: clampedLimit,
      level: 'break',
      headline: 'Good moment for a quick stretch',
      detail: `${Math.max(0, Math.round((clampedLimit - totalHours) * 60))} min left in your daily rhythm goal.`,
    };
  }
  if (totalHours >= clampedLimit * 0.5) {
    return {
      buildingMinutes,
      scrollingMinutes,
      totalHours,
      limitHours: clampedLimit,
      level: 'gentle',
      headline: 'Balanced pace so far',
      detail: 'Most of your session is going into focused collaboration.',
    };
  }
  return {
    buildingMinutes,
    scrollingMinutes,
    totalHours,
    limitHours: clampedLimit,
    level: 'healthy',
    headline: 'Fresh session',
    detail: 'Plenty of calm focus time ahead.',
  };
}

export function computeOpenSlots(roles: ProjectRoleSlot[]): number {
  return roles.reduce((sum, r) => sum + Math.max(0, r.capacity - r.filled), 0);
}

export function formatRelativeDate(stamp: number): string {
  const diffMin = Math.max(1, Math.round((Date.now() - stamp) / 60000));
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.round(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.round(diffHr / 24);
  return `${diffDays}d ago`;
}

export function safeUrl(value: string): string {
  try {
    const u = new URL(value);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : '';
  } catch {
    return '';
  }
}
