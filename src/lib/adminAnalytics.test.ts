import assert from 'node:assert/strict';
import test from 'node:test';
import { SEED_EVENTS, SEED_HUBS, SEED_MODERATION_QUEUE, SEED_PEOPLE, SEED_POSTS } from '../data/seed.ts';
import { buildAnalyticsCsv, computeAdminAnalytics, formatCompact } from './adminAnalytics.ts';

test('computeAdminAnalytics produces valid TAU, TAUM, hike, and range series', () => {
  const base = {
    people: SEED_PEOPLE,
    localAccountsCount: 2,
    posts: SEED_POSTS,
    hubs: SEED_HUBS,
    events: SEED_EVENTS,
    queue: SEED_MODERATION_QUEUE,
    suspendedUserIds: [],
    bannedUserIds: [],
    verifiedUserIds: SEED_PEOPLE.filter((p) => p.verified).map((p) => p.id),
    broadcastsCount: 0,
    now: Date.parse('2027-01-01T16:00:00Z'),
  };

  const s7 = computeAdminAnalytics({ ...base, range: '7D' });
  const s30 = computeAdminAnalytics({ ...base, range: '30D' });
  const s12 = computeAdminAnalytics({ ...base, range: '12M' });

  assert.equal(s7.trendSeries.length, 7);
  assert.equal(s30.trendSeries.length, 30);
  assert.equal(s12.trendSeries.length, 12);
  assert.equal(s30.hourlyToday.length, 24);
  assert.equal(s30.monthlyCohorts.length, 12);
  assert.ok(s30.userHikeToday > 0);
  assert.ok(s30.tau > 0 && s30.taum >= s30.dau);
  assert.ok(s30.stickinessPct > 0 && s30.stickinessPct <= 100);
  assert.equal(s30.monthlyCohorts[11].taum, s30.taum);

  // Adding local accounts visibly raises today's hike and total users
  const bumped = computeAdminAnalytics({ ...base, localAccountsCount: 6, range: '30D' });
  assert.ok(bumped.userHikeToday > s30.userHikeToday);
  assert.ok(bumped.totalUsers > s30.totalUsers);

  // CSV export includes core headers and series rows
  const csv = buildAnalyticsCsv(s30);
  assert.ok(csv.some((r) => r[0] === 'Total Active Users Monthly (TAUM)'));
  assert.ok(csv.length > 40);
});

test('formatCompact formats thousands and millions cleanly', () => {
  assert.equal(formatCompact(950), '950');
  assert.equal(formatCompact(12460), '12.5K');
  assert.equal(formatCompact(2_450_000), '2.45M');
});
