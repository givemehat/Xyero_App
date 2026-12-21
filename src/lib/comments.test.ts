import test from 'node:test';
import assert from 'node:assert/strict';
import {
  countPostComments,
  flattenCommentRows,
  migrateLegacyComments,
  resolveRootParentId,
} from './comments';
import type { NormalizedCommentsState, Person } from '../types';

const makePerson = (id: string, username: string): Person => ({
  id,
  name: username.toUpperCase(),
  username,
  role: 'Builder',
  campus: 'GBU',
  education: 'B.Tech',
  domain: 'Web Dev',
  bio: '',
  photo: '',
  verified: true,
  skills: ['React'],
  interests: ['Web Dev'],
  mode: 'Remote',
  timezone: 'IST',
  hoursPerWeek: 8,
  availabilityWindow: '8–11 PM',
  activeHours: [20, 23],
  overlapScore: 80,
  evidence: '',
  proofLinks: {},
  genderIdentity: 'Prefer not to say',
  level: 3,
  impactScore: 40,
  responseRate: 0.7,
  shippedCount: 2,
});

const a = makePerson('a', 'alice');
const b = makePerson('b', 'bob');
const c = makePerson('c', 'carol');

const sampleState: NormalizedCommentsState = {
  byId: {
    r1: { id: 'r1', postId: 'p1', parentId: null, author: a, text: 'Root 1', createdAt: 1000, likes: 2 },
    r2: { id: 'r2', postId: 'p1', parentId: null, author: b, text: 'Pinned root', createdAt: 500, likes: 1, pinned: true },
    d1: { id: 'd1', postId: 'p1', parentId: 'r1', author: b, text: 'Depth 1 reply', createdAt: 1100, likes: 0 },
    d2: { id: 'd2', postId: 'p1', parentId: 'd1', author: c, text: 'Depth 2 reply', createdAt: 1200, likes: 0, replyToHandle: 'bob', replyToId: 'd1' },
    d3: { id: 'd3', postId: 'p1', parentId: 'r1', author: a, text: 'Reply 3', createdAt: 1300, likes: 0 },
    d4: { id: 'd4', postId: 'p1', parentId: 'r1', author: b, text: 'Reply 4', createdAt: 1400, likes: 0 },
  },
  idsByPost: {
    p1: ['r1', 'r2', 'd1', 'd2', 'd3', 'd4'],
  },
};

test('resolveRootParentId walks up nested replies to Depth-0 root', () => {
  assert.equal(resolveRootParentId(sampleState.byId, 'r1'), 'r1');
  assert.equal(resolveRootParentId(sampleState.byId, 'd1'), 'r1');
  assert.equal(resolveRootParentId(sampleState.byId, 'd2'), 'r1');
});

test('flattenCommentRows caps visual nesting at 2 levels and pins author notes first', () => {
  const res = flattenCommentRows(sampleState, 'p1', {
    sort: 'Top',
    followedIds: [],
    blockedIds: [],
    collapsedIds: new Set(),
    expandedReplyLimits: {},
    defaultReplyLimit: 3,
  });

  assert.equal(res.rows[0].comment.id, 'r2');
  assert.equal(res.rows[0].depth, 0);
  assert.equal(res.rows[1].comment.id, 'r1');
  assert.equal(res.rows[1].replyCount, 4);
  assert.equal(res.rows[1].hiddenReplyCount, 1); // 4 replies, limit 3 -> 1 hidden

  const depths = res.rows.map((r) => r.depth);
  assert.ok(depths.every((d) => d === 0 || d === 1));
});

test('flattenCommentRows honors collapse toggles and blocked filtering', () => {
  const collapsed = flattenCommentRows(sampleState, 'p1', {
    sort: 'Newest',
    followedIds: [],
    blockedIds: ['c'],
    collapsedIds: new Set(['r1']),
    expandedReplyLimits: {},
  });

  assert.equal(collapsed.rows.length, 2); // only roots r1, r2 shown
  assert.equal(collapsed.totalVisible, 5); // c excluded
});

test('flattenCommentRows holds new comments outside snapshot behind pendingNewCount', () => {
  const res = flattenCommentRows(sampleState, 'p1', {
    sort: 'Newest',
    followedIds: [],
    blockedIds: [],
    collapsedIds: new Set(),
    expandedReplyLimits: {},
    snapshotIds: new Set(['r1', 'r2', 'd1']),
  });

  assert.equal(res.pendingNewCount, 3);
  assert.ok(!res.rows.some((r) => r.comment.id === 'd4'));
});

test('countPostComments excludes deleted placeholders and hidden comments', () => {
  const withDeleted: NormalizedCommentsState = {
    byId: {
      ...sampleState.byId,
      r1: { ...sampleState.byId.r1, deleted: true },
      r2: { ...sampleState.byId.r2, hidden: true },
    },
    idsByPost: sampleState.idsByPost,
  };
  assert.equal(countPostComments(withDeleted, 'p1'), 4);
});

test('migrateLegacyComments upgrades flat comment arrays cleanly and strips unsafe markup', () => {
  const migrated = migrateLegacyComments({
    'post-1': [{ author: a, text: 'Hello <script>alert(1)</script><b>world</b>', time: '1h ago' }],
  });
  assert.equal(migrated.idsByPost['post-1'].length, 1);
  const firstId = migrated.idsByPost['post-1'][0];
  assert.equal(migrated.byId[firstId].parentId, null);
  assert.equal(migrated.byId[firstId].text, 'Hello world');
});
