import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeAvailabilityOverlap,
  computeFunnelRates,
  computeImpactScore,
  computeOpenSlots,
  computeWellbeingState,
  counterfactualGenderDelta,
  extractRequirements,
  rankCandidates,
} from './engine';
import type { Person } from '../types';

const sampleCandidates: Person[] = [
  {
    id: 'p1',
    name: 'Ananya Verma',
    username: 'ananya',
    role: 'ML Engineer',
    campus: 'GBU',
    education: 'B.Tech CSE',
    domain: 'AI/ML',
    bio: 'Building retrieval pipelines.',
    photo: '',
    verified: true,
    skills: ['Python', 'PyTorch', 'FastAPI', 'PostgreSQL'],
    interests: ['AI/ML', 'Research', 'Hackathons'],
    mode: 'Remote',
    timezone: 'IST',
    hoursPerWeek: 12,
    availabilityWindow: '8–11 PM IST',
    activeHours: [20, 23],
    overlapScore: 95,
    evidence: '3 shipped projects',
    proofLinks: {},
    genderIdentity: 'Woman',
    level: 4,
    impactScore: 56,
    responseRate: 0.72,
    shippedCount: 3,
  },
  {
    id: 'p2',
    name: 'Marcus Reed',
    username: 'marcus',
    role: 'Frontend Engineer',
    campus: 'Global',
    education: 'B.S. CS',
    domain: 'Web Dev',
    bio: 'Design systems & React.',
    photo: '',
    verified: true,
    skills: ['React', 'TypeScript', 'Figma'],
    interests: ['Web Dev', 'Design'],
    mode: 'Campus',
    timezone: 'IST',
    hoursPerWeek: 10,
    availabilityWindow: '10 AM–1 PM IST',
    activeHours: [10, 13],
    overlapScore: 20,
    evidence: '2 shipped projects',
    proofLinks: {},
    genderIdentity: 'Man',
    level: 3,
    impactScore: 42,
    responseRate: 0.65,
    shippedCount: 2,
  },
];

test('extractRequirements parses skills, domain, mode, and availability', () => {
  const reqs = extractRequirements('Need a Python and PyTorch ML teammate for remote evening hackathon');
  assert.ok(reqs.some((r) => r.type === 'Skill' && r.value === 'Python' && r.must));
  assert.ok(reqs.some((r) => r.type === 'Skill' && r.value === 'PyTorch' && r.must));
  assert.ok(reqs.some((r) => r.type === 'Domain' && r.value === 'AI/ML'));
  assert.ok(reqs.some((r) => r.type === 'Mode' && r.value === 'Remote' && r.must));
  assert.ok(reqs.some((r) => r.type === 'Availability'));
});

test('rankCandidates enforces hard-filter exclusion and ranks top fit first', () => {
  const reqs = [
    { id: 's1', type: 'Skill' as const, value: 'Python', must: true },
    { id: 's2', type: 'Skill' as const, value: 'PyTorch', must: true },
    { id: 'm1', type: 'Mode' as const, value: 'Remote', must: true },
  ];
  const { ranked, excluded } = rankCandidates(sampleCandidates, reqs, [19, 22]);
  assert.equal(ranked.length, 1);
  assert.equal(ranked[0].person.id, 'p1');
  assert.ok(ranked[0].score >= 85);
  assert.equal(excluded.length, 1);
  assert.equal(excluded[0].person.id, 'p2');
  assert.ok(excluded[0].excludedBy?.includes('Python'));
});

test('counterfactualGenderDelta is strictly 0.00% (neutral scoring)', () => {
  const reqs = extractRequirements('Need Python ML remote collaborator');
  const delta = counterfactualGenderDelta(sampleCandidates[0], reqs);
  assert.equal(delta, 0);
});

test('computeAvailabilityOverlap calculates shared hours cleanly', () => {
  assert.equal(computeAvailabilityOverlap([20, 23], [19, 22]), 2);
  assert.equal(computeAvailabilityOverlap([9, 12], [18, 21]), 0);
});

test('computeImpactScore dampens cold-DM spammers and rewards real builders', () => {
  const builder = computeImpactScore({
    shippedProjects: 2,
    confirmedUniqueCollabs: 2,
    verifiedEndorsements: 2,
    outreachCount: 10,
    positiveReplies: 6,
    activeDays: 20,
  });
  const spammer = computeImpactScore({
    shippedProjects: 0,
    confirmedUniqueCollabs: 1,
    verifiedEndorsements: 0,
    outreachCount: 25,
    positiveReplies: 1,
    activeDays: 10,
  });
  assert.equal(builder.spamDampened, false);
  assert.equal(spammer.spamDampened, true);
  assert.ok(builder.score > spammer.score * 5);
});

test('computeFunnelRates computes conversion percentages accurately', () => {
  const rates = computeFunnelRates({
    viewed: 100,
    outreach: 10,
    responses: 4,
    confirmedCollabs: 2,
    shippedProjects: 1,
  });
  assert.deepEqual(rates, {
    outreachRate: 10,
    responseRate: 40,
    collabRate: 50,
    shipRate: 50,
  });
});

test('computeWellbeingState classifies daily thresholds accurately', () => {
  assert.equal(computeWellbeingState(90, 20, 8).level, 'healthy');
  assert.equal(computeWellbeingState(220, 40, 8).level, 'gentle');
  assert.equal(computeWellbeingState(320, 50, 8).level, 'break');
  assert.equal(computeWellbeingState(430, 55, 8).level, 'limit');
});

test('computeOpenSlots returns sum of unfilled positions', () => {
  assert.equal(
    computeOpenSlots([
      { name: 'AI/ML', capacity: 2, filled: 1 },
      { name: 'UI/UX', capacity: 1, filled: 1 },
      { name: 'Full-Stack', capacity: 2, filled: 0 },
    ]),
    3
  );
});
