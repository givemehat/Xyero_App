import DOMPurify from 'dompurify';
import type { CommentNode, CommentSort, NormalizedCommentsState, Person } from '../types';

export interface FlattenedCommentRow {
  comment: CommentNode;
  depth: 0 | 1;
  replyCount: number;
  isCollapsed: boolean;
  hiddenReplyCount: number;
}

/**
 * Sanitizes user-supplied comment copy as safe plain text (zero HTML/script injection).
 * Uses DOMPurify in browser runtimes and falls back to strict tag stripping in SSR/Node tests.
 */
export function sanitizeCommentText(raw: string): string {
  if (typeof DOMPurify?.sanitize === 'function') {
    return DOMPurify.sanitize(raw, { ALLOWED_TAGS: [], ALLOWED_ATTR: [] }).trim();
  }
  return raw.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<[^>]*>/g, '').trim();
}

/**
 * Migrates legacy flat comment arrays (`Record<postId, {author,text,time}[]>`)
 * into the normalized `commentsById` + `idsByPost` store seamlessly.
 */
export function migrateLegacyComments(
  legacy: Record<string, Array<{ author: Person; text: string; time: string }>>
): NormalizedCommentsState {
  const byId: Record<string, CommentNode> = {};
  const idsByPost: Record<string, string[]> = {};
  const now = Date.now();

  for (const [postId, items] of Object.entries(legacy)) {
    const ids: string[] = [];
    items.forEach((item, idx) => {
      const id = `legacy-${postId}-${idx}`;
      byId[id] = {
        id,
        postId,
        parentId: null,
        author: item.author,
        text: sanitizeCommentText(item.text),
        createdAt: now - (items.length - idx) * 600_000,
        likes: 0,
      };
      ids.push(id);
    });
    idsByPost[postId] = ids;
  }
  return { byId, idsByPost };
}

/**
 * Finds the root Depth-0 ancestor of any comment so replies at Depth 2+
 * flatten visually to Depth 1 with an interactive `@ParentHandle` tag.
 */
export function resolveRootParentId(
  byId: Record<string, CommentNode>,
  targetId: string
): string {
  let cursor = byId[targetId];
  let guard = 0;
  while (cursor && cursor.parentId && byId[cursor.parentId] && guard < 12) {
    cursor = byId[cursor.parentId];
    guard += 1;
  }
  return cursor?.id ?? targetId;
}

/**
 * Flattens normalized comments for a post into virtualizable rows capped at 2 visual levels.
 * Supports snapshot sorting (pinned first, then Top / Newest / In-Network),
 * per-parent collapse, and per-parent lazy pagination (`expandedCounts`).
 */
export function flattenCommentRows(
  state: NormalizedCommentsState,
  postId: string,
  options: {
    sort: CommentSort;
    followedIds: string[];
    blockedIds: string[];
    collapsedIds: Set<string>;
    expandedReplyLimits: Record<string, number>;
    snapshotIds?: Set<string> | null;
    defaultReplyLimit?: number;
  }
): {
  rows: FlattenedCommentRow[];
  totalVisible: number;
  pendingNewCount: number;
} {
  const {
    sort,
    followedIds,
    blockedIds,
    collapsedIds,
    expandedReplyLimits,
    snapshotIds,
    defaultReplyLimit = 3,
  } = options;

  const postIds = state.idsByPost[postId] ?? [];
  const visibleNodes = postIds
    .map((id) => state.byId[id])
    .filter(
      (c): c is CommentNode =>
        Boolean(c) && !c.hidden && !blockedIds.includes(c.author.id)
    );

  // Count how many arrived after snapshot (excludes optimistic pending or own fresh posts handled outside)
  let pendingNewCount = 0;
  const activeNodes = visibleNodes.filter((c) => {
    if (snapshotIds && !c.pending && !snapshotIds.has(c.id)) {
      pendingNewCount += 1;
      return false;
    }
    return true;
  });

  const roots: CommentNode[] = [];
  const repliesByRoot = new Map<string, CommentNode[]>();

  for (const node of activeNodes) {
    if (!node.parentId || !state.byId[node.parentId]) {
      roots.push(node);
    } else {
      const rootId = resolveRootParentId(state.byId, node.parentId);
      const bucket = repliesByRoot.get(rootId) ?? [];
      bucket.push(node);
      repliesByRoot.set(rootId, bucket);
    }
  }

  const sortFn = (a: CommentNode, b: CommentNode) => {
    // Pinned comments always float to top (max 2)
    if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
    if (sort === 'Newest') return b.createdAt - a.createdAt;
    if (sort === 'In-Network') {
      const aFollow = followedIds.includes(a.author.id) ? 1 : 0;
      const bFollow = followedIds.includes(b.author.id) ? 1 : 0;
      if (aFollow !== bFollow) return bFollow - aFollow;
      return b.likes - a.likes || b.createdAt - a.createdAt;
    }
    // Top
    return b.likes - a.likes || b.createdAt - a.createdAt;
  };

  roots.sort(sortFn);

  const rows: FlattenedCommentRow[] = [];
  for (const root of roots) {
    const replies = (repliesByRoot.get(root.id) ?? []).slice().sort((a, b) => a.createdAt - b.createdAt);
    const isCollapsed = collapsedIds.has(root.id);
    const limit = expandedReplyLimits[root.id] ?? defaultReplyLimit;
    const shownReplies = isCollapsed ? [] : replies.slice(0, limit);
    const hiddenReplyCount = isCollapsed ? replies.length : Math.max(0, replies.length - shownReplies.length);

    rows.push({
      comment: root,
      depth: 0,
      replyCount: replies.length,
      isCollapsed,
      hiddenReplyCount,
    });

    for (const reply of shownReplies) {
      rows.push({
        comment: reply,
        depth: 1,
        replyCount: 0,
        isCollapsed: false,
        hiddenReplyCount: 0,
      });
    }
  }

  return {
    rows,
    totalVisible: visibleNodes.filter((c) => !c.deleted).length,
    pendingNewCount,
  };
}

export function countPostComments(state: NormalizedCommentsState, postId: string, blockedIds: string[] = []): number {
  const ids = state.idsByPost[postId] ?? [];
  let count = 0;
  for (const id of ids) {
    const c = state.byId[id];
    if (c && !c.hidden && !c.deleted && !blockedIds.includes(c.author.id)) count += 1;
  }
  return count;
}
