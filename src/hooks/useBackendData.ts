import { useQuery } from '@tanstack/react-query';
import { fetchLiveWorkspaceData } from '../lib/api';
import { isSupabaseConfigured } from '../lib/supabase';
import { SEED_PEOPLE, SEED_POSTS } from '../data/seed';
import type { Person, Post } from '../types';

export function useWorkspaceData() {
  return useQuery<{ people: Person[]; posts: Post[]; source: 'supabase' | 'seed' }>({
    queryKey: ['workspace-live-data'],
    enabled: isSupabaseConfigured,
    staleTime: 60_000,
    retry: 1,
    queryFn: async () => {
      try {
        return await fetchLiveWorkspaceData();
      } catch (err) {
        console.warn('[XYERO] Falling back to seed data:', err);
        return { people: SEED_PEOPLE, posts: SEED_POSTS, source: 'seed' as const };
      }
    },
  });
}
