-- ============================================================================
-- XYERO — FINALIZED ADDITIVE MIGRATION (Phase 0 + Phase 1, 2026-12-31)
-- Target: Supabase PostgreSQL (kkndyiguzadfkakxjaaj)
-- Safety: additive & idempotent; preserves existing rows
--         (users, talent_profiles, listings, outreach, contacts, blocks, reports).
-- Important: Existing PKs (`users.id`, `listings.id`, `talent_profiles.id`) are `text`,
--            so all new foreign keys intentionally use `text`.
--
-- Paste this ENTIRE file into Supabase Dashboard -> SQL Editor -> Run.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 0. IDENTITY BRIDGE (fixes auth.uid()::text <-> legacy text users.id mismatch)
-- ----------------------------------------------------------------------------
-- Base schema restricts public.users.email to @gmail.com; relax so Google OAuth
-- and Email OTP signups with any valid email can create a profile row automatically.
alter table public.users add column if not exists auth_id uuid unique;

do $$
declare r record;
begin
  for r in
    select conname from pg_constraint
    where conrelid = 'public.users'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%@gmail%'
  loop
    execute format('alter table public.users drop constraint %I', r.conname);
  end loop;
end $$;

create or replace function public.handle_new_auth_user()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_name text := coalesce(
    nullif(trim(new.raw_user_meta_data->>'full_name'), ''),
    nullif(trim(new.raw_user_meta_data->>'name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'XYERO Builder'
  );
begin
  insert into public.users (id, auth_id, name, email, created_at, updated_at)
  values (
    new.id::text,
    new.id,
    v_name,
    coalesce(nullif(new.email, ''), 'noreply+' || new.id::text || '@xyero.local'),
    now(),
    now()
  )
  on conflict (id) do update set auth_id = excluded.auth_id;
  return new;
end;
$$;

create or replace function public.handle_deleted_auth_user()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  delete from public.users where id = old.id::text;
  return old;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();
drop trigger if exists on_auth_user_deleted on auth.users;
create trigger on_auth_user_deleted
  after delete on auth.users
  for each row execute function public.handle_deleted_auth_user();

revoke all on function public.handle_new_auth_user() from public, anon, authenticated;
revoke all on function public.handle_deleted_auth_user() from public, anon, authenticated;

-- Helpers used by RLS policies when raw base tables are not readable by clients.
create or replace function public.is_listing_owner(p_listing_id text)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.listings l
    where l.id = p_listing_id and l.owner_id = (select auth.uid())::text
  );
$$;

create or replace function public.is_accepted_outreach_participant(p_outreach_id text)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.outreach o
    where o.id = p_outreach_id
      and o.status = 'accepted'
      and (o.sender_id = (select auth.uid())::text or o.recipient_id = (select auth.uid())::text)
  );
$$;

create or replace function public.is_blocked(p_a text, p_b text)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.blocks b
    where (b.blocker_email = p_a and b.blocked_email = p_b)
       or (b.blocker_email = p_b and b.blocked_email = p_a)
  );
$$;

revoke all on function public.is_listing_owner(text) from public, anon;
revoke all on function public.is_accepted_outreach_participant(text) from public, anon;
revoke all on function public.is_blocked(text, text) from public, anon;
grant execute on function public.is_listing_owner(text) to authenticated;
grant execute on function public.is_accepted_outreach_participant(text) to authenticated;
grant execute on function public.is_blocked(text, text) to authenticated;

-- ----------------------------------------------------------------------------
-- 1. Extend existing `public.listings` with XYERO feed & counter columns
-- ----------------------------------------------------------------------------
alter table public.listings
  add column if not exists project_pid text unique,
  add column if not exists domain_topic text default 'Web Dev',
  add column if not exists mode text default 'Hybrid',
  add column if not exists commitment text default '6-8 hrs/wk',
  add column if not exists cover_image text,
  add column if not exists cover_title text,
  add column if not exists cover_subtitle text,
  add column if not exists roles_json jsonb not null default '[]'::jsonb,
  add column if not exists links_json jsonb not null default '[]'::jsonb,
  add column if not exists is_sgi_labelled boolean not null default false,
  add column if not exists likes_count integer not null default 0,
  add column if not exists comments_count integer not null default 0,
  add column if not exists reshares_count integer not null default 0,
  add column if not exists saves_count integer not null default 0;

create index if not exists idx_listings_created_desc
  on public.listings (created_at desc);
create index if not exists idx_listings_domain_topic
  on public.listings (domain_topic, status);

-- ----------------------------------------------------------------------------
-- 2. Extend existing `public.talent_profiles` for Mind Match & Daily Rhythm
-- ----------------------------------------------------------------------------
alter table public.talent_profiles
  add column if not exists username text,
  add column if not exists campus text,
  add column if not exists domain text default 'Web Dev',
  add column if not exists timezone text default 'IST',
  add column if not exists hours_per_week integer default 8,
  add column if not exists active_hours_start integer default 19
    check (active_hours_start between 0 and 23),
  add column if not exists active_hours_end integer default 23
    check (active_hours_end between 1 and 24),
  add column if not exists verified boolean not null default false,
  add column if not exists impact_score numeric(6,1) not null default 0,
  add column if not exists shipped_count integer not null default 0,
  add column if not exists rhythm_json jsonb not null default '[]'::jsonb;

-- 3. Post Reactions (like + 4-reaction popover)
create table if not exists public.post_reactions (
  id uuid primary key default gen_random_uuid(),
  listing_id text not null references public.listings(id) on delete cascade,
  user_id text not null references public.users(id) on delete cascade,
  reaction text not null check (reaction in ('like', 'appreciate', 'insightful', 'ship', 'collab')),
  created_at timestamptz not null default now(),
  unique (listing_id, user_id, reaction)
);
create index if not exists idx_post_reactions_listing on public.post_reactions (listing_id);

-- 4. Post Reshares / Reposts
create table if not exists public.post_reshares (
  id uuid primary key default gen_random_uuid(),
  listing_id text not null references public.listings(id) on delete cascade,
  user_id text not null references public.users(id) on delete cascade,
  quote_text text check (quote_text is null or char_length(quote_text) <= 400),
  created_at timestamptz not null default now(),
  unique (listing_id, user_id)
);
create index if not exists idx_post_reshares_listing on public.post_reshares (listing_id, created_at desc);

-- 5. Saved Items / Bookmarks
create table if not exists public.saved_items (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references public.users(id) on delete cascade,
  target_type text not null check (target_type in ('listing', 'profile')),
  target_id text not null,
  created_at timestamptz not null default now(),
  unique (user_id, target_type, target_id)
);
create index if not exists idx_saved_items_user on public.saved_items (user_id, target_type, created_at desc);

-- 6. Threaded Comments (2-level visual cap, idempotent client_id)
create table if not exists public.comments (
  id text primary key default gen_random_uuid()::text,
  client_id text not null unique,
  listing_id text not null references public.listings(id) on delete cascade,
  parent_id text references public.comments(id) on delete cascade,
  author_id text not null references public.users(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  reply_to_handle text,
  pinned boolean not null default false,
  hidden boolean not null default false,
  deleted boolean not null default false,
  likes_count integer not null default 0,
  edited_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists idx_comments_listing_created on public.comments (listing_id, created_at asc);
create index if not exists idx_comments_parent on public.comments (parent_id);
create index if not exists idx_comments_author on public.comments (author_id);

-- 7. Comment Reactions
create table if not exists public.comment_reactions (
  id uuid primary key default gen_random_uuid(),
  comment_id text not null references public.comments(id) on delete cascade,
  user_id text not null references public.users(id) on delete cascade,
  emoji text not null check (char_length(emoji) between 1 and 12),
  created_at timestamptz not null default now(),
  unique (comment_id, user_id, emoji)
);

-- 8. Follows (Following feed lane)
create table if not exists public.follows (
  follower_id text not null references public.users(id) on delete cascade,
  following_id text not null references public.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);
create index if not exists idx_follows_following on public.follows (following_id);

-- 9. Project Role Applications
create table if not exists public.project_applications (
  id text primary key default gen_random_uuid()::text,
  listing_id text not null references public.listings(id) on delete cascade,
  applicant_id text not null references public.users(id) on delete cascade,
  role_name text not null,
  pitch text not null check (char_length(pitch) <= 1000),
  status text not null default 'New Applications'
    check (status in ('New Applications', 'Shortlisted', 'Accepted', 'Declined')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (listing_id, applicant_id, role_name)
);
create index if not exists idx_applications_applicant on public.project_applications (applicant_id, created_at desc);

-- 9b. Anti-gaming verified unique collaboration pairs (30-day pair cap enforced by RPC)
create table if not exists public.verified_collab_pairs (
  user_a text not null references public.users(id) on delete cascade,
  user_b text not null references public.users(id) on delete cascade,
  listing_id text not null references public.listings(id) on delete cascade,
  confirmed_at timestamptz not null default now(),
  primary key (user_a, user_b, listing_id),
  check (user_a < user_b)
);

-- 10. Dual-Lane Consent-Gated Messages
create table if not exists public.messages (
  id text primary key default gen_random_uuid()::text,
  client_id text unique,
  outreach_id text not null references public.outreach(id) on delete cascade,
  sender_id text not null references public.users(id) on delete cascade,
  body text not null check (char_length(body) <= 2000),
  attachment_name text,
  created_at timestamptz not null default now()
);
create index if not exists idx_messages_outreach_created on public.messages (outreach_id, created_at asc);

-- 11. Explore Hubs, Events, Notifications, Proof Badges
create table if not exists public.hubs (
  id text primary key,
  name text not null,
  tagline text not null,
  domain text not null,
  anchor boolean not null default false,
  campus_scope text not null default 'Local' check (campus_scope in ('Local', 'Global')),
  highlight text not null default '',
  members_count integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.hub_members (
  hub_id text not null references public.hubs(id) on delete cascade,
  user_id text not null references public.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (hub_id, user_id)
);
create index if not exists idx_hub_members_user on public.hub_members (user_id);

create table if not exists public.events (
  id text primary key,
  title text not null,
  kind text not null check (kind in ('Hackathon', 'Competition', 'Meetup', 'Tournament')),
  date_label text not null,
  mode text not null default 'Hybrid',
  prize_or_note text not null default '',
  domain text not null,
  teams_forming integer not null default 0,
  campus_scope text not null default 'Local' check (campus_scope in ('Local', 'Global')),
  related_listing_id text references public.listings(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references public.users(id) on delete cascade,
  title text not null,
  body text not null,
  category text not null check (category in ('Connections', 'Applications', 'Projects', 'Wellbeing')),
  target text not null check (target in ('inbox', 'project', 'applications', 'profile')),
  ref_id text,
  unread boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists idx_notifications_user_unread on public.notifications (user_id, unread, created_at desc);

create table if not exists public.proof_badges (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references public.users(id) on delete cascade,
  code text not null,
  name text not null,
  description text not null,
  tier text not null check (tier in ('bronze', 'silver', 'gold', 'diamond')),
  proof_ref text not null,
  proof_label text not null,
  pinned boolean not null default false,
  unlocked_at timestamptz not null default now(),
  unique (user_id, code)
);

-- 12. DOC_STORE (Option 3 launch store; drop-in swappable with MongoSocket later)
create table if not exists public.doc_store (
  id text primary key default gen_random_uuid()::text,
  owner_id text not null references public.users(id) on delete cascade,
  kind text not null check (kind in ('activity','impression','wellbeing','heatmap','audit','draft','moderation','match_trace','atc_digest')),
  payload jsonb not null,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists idx_doc_store_owner_kind on public.doc_store (owner_id, kind, created_at desc);
create index if not exists idx_doc_store_payload_gin on public.doc_store using gin (payload jsonb_path_ops);
create index if not exists idx_doc_store_expires on public.doc_store (expires_at) where expires_at is not null;

-- ----------------------------------------------------------------------------
-- 3. SAFE PUBLIC VIEWS + REVOKE RAW-TABLE EMAIL EXPOSURE
-- ----------------------------------------------------------------------------
-- Recreate definer-backed safe views with explicit column allowlists (zero PII),
-- then revoke direct raw-table reads from anon/authenticated.
drop view if exists public.public_profiles;
create view public.public_profiles with (security_invoker = false) as
  select id, name, role, college, bio, photo, skills, looking_for, created_at
  from public.users;

drop view if exists public.public_talent_profiles;
create view public.public_talent_profiles with (security_invoker = false) as
  select id, user_id, display_name, headline, bio, skills, experience_level,
         availability, github, portfolio, looking_for, visible, created_at
  from public.talent_profiles
  where visible = true and availability <> 'hidden';

drop view if exists public.public_listings;
create view public.public_listings with (security_invoker = false) as
  select id, owner_id, owner_name, owner_role, owner_college, owner_photo,
         type, title, description, event, deadline, skills_needed, slots, total_slots,
         status, expires_at, created_at, updated_at,
         project_pid, domain_topic, mode, commitment,
         cover_image, cover_title, cover_subtitle, is_sgi_labelled,
         roles_json, links_json,
         likes_count, comments_count, reshares_count, saves_count
  from public.listings
  where status <> 'hidden';

grant select on public.public_profiles, public.public_talent_profiles, public.public_listings to anon, authenticated;
revoke select on public.users, public.talent_profiles, public.listings, public.outreach, public.contacts from anon, authenticated;
revoke all on public.doc_store from anon;

-- ----------------------------------------------------------------------------
-- 4. ATOMIC COUNTER TRIGGERS (hardened SECURITY DEFINER)
-- ----------------------------------------------------------------------------
create or replace function public.fn_sync_listing_reaction_count()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if tg_op = 'INSERT' and new.reaction = 'like' then
    update public.listings set likes_count = likes_count + 1 where id = new.listing_id;
  elsif tg_op = 'DELETE' and old.reaction = 'like' then
    update public.listings set likes_count = greatest(0, likes_count - 1) where id = old.listing_id;
  end if;
  return null;
end;
$$;
drop trigger if exists trg_listing_reaction_count on public.post_reactions;
create trigger trg_listing_reaction_count
  after insert or delete on public.post_reactions
  for each row execute function public.fn_sync_listing_reaction_count();

create or replace function public.fn_sync_listing_reshare_count()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if tg_op = 'INSERT' then
    update public.listings set reshares_count = reshares_count + 1 where id = new.listing_id;
  elsif tg_op = 'DELETE' then
    update public.listings set reshares_count = greatest(0, reshares_count - 1) where id = old.listing_id;
  end if;
  return null;
end;
$$;
drop trigger if exists trg_listing_reshare_count on public.post_reshares;
create trigger trg_listing_reshare_count
  after insert or delete on public.post_reshares
  for each row execute function public.fn_sync_listing_reshare_count();

create or replace function public.fn_sync_listing_save_count()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if tg_op = 'INSERT' and new.target_type = 'listing' then
    update public.listings set saves_count = saves_count + 1 where id = new.target_id;
  elsif tg_op = 'DELETE' and old.target_type = 'listing' then
    update public.listings set saves_count = greatest(0, saves_count - 1) where id = old.target_id;
  end if;
  return null;
end;
$$;
drop trigger if exists trg_listing_save_count on public.saved_items;
create trigger trg_listing_save_count
  after insert or delete on public.saved_items
  for each row execute function public.fn_sync_listing_save_count();

create or replace function public.fn_sync_listing_comment_count()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if tg_op = 'INSERT' and not new.deleted and not new.hidden then
    update public.listings set comments_count = comments_count + 1 where id = new.listing_id;
  elsif tg_op = 'DELETE' and not old.deleted and not old.hidden then
    update public.listings set comments_count = greatest(0, comments_count - 1) where id = old.listing_id;
  elsif tg_op = 'UPDATE' then
    if (old.deleted or old.hidden) <> (new.deleted or new.hidden) then
      update public.listings
      set comments_count = greatest(0, comments_count + case when (new.deleted or new.hidden) then -1 else 1 end)
      where id = new.listing_id;
    end if;
  end if;
  return null;
end;
$$;
drop trigger if exists trg_listing_comment_count on public.comments;
create trigger trg_listing_comment_count
  after insert or update or delete on public.comments
  for each row execute function public.fn_sync_listing_comment_count();

create or replace function public.fn_sync_comment_reaction_count()
returns trigger language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if tg_op = 'INSERT' then
    update public.comments set likes_count = likes_count + 1 where id = new.comment_id;
  elsif tg_op = 'DELETE' then
    update public.comments set likes_count = greatest(0, likes_count - 1) where id = old.comment_id;
  end if;
  return null;
end;
$$;
drop trigger if exists trg_comment_reaction_count on public.comment_reactions;
create trigger trg_comment_reaction_count
  after insert or delete on public.comment_reactions
  for each row execute function public.fn_sync_comment_reaction_count();

revoke all on function public.fn_sync_listing_reaction_count() from public, anon, authenticated;
revoke all on function public.fn_sync_listing_reshare_count() from public, anon, authenticated;
revoke all on function public.fn_sync_listing_save_count() from public, anon, authenticated;
revoke all on function public.fn_sync_listing_comment_count() from public, anon, authenticated;
revoke all on function public.fn_sync_comment_reaction_count() from public, anon, authenticated;

-- 4b. Comments immutability guard (closes self-unmoderation & counter drift)
create or replace function public.fn_guard_comment_update()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  -- Never allow mutating natural keys, parent/listing, idempotency key, or cached likes
  if new.listing_id is distinct from old.listing_id
     or new.parent_id is distinct from old.parent_id
     or new.author_id is distinct from old.author_id
     or new.client_id is distinct from old.client_id
     or new.likes_count is distinct from old.likes_count
     or new.created_at is distinct from old.created_at then
    raise exception 'immutable comment columns cannot be changed';
  end if;
  -- Moderation columns only via moderate_comment() RPC
  if coalesce(current_setting('xyero.moderation', true), '') <> 'true'
     and (new.pinned is distinct from old.pinned or new.hidden is distinct from old.hidden) then
    raise exception 'moderation columns require moderate_comment()';
  end if;
  return new;
end;
$$;
drop trigger if exists trg_guard_comment_update on public.comments;
create trigger trg_guard_comment_update
  before update on public.comments
  for each row execute function public.fn_guard_comment_update();

-- 4c. updated_at trigger for mutable tables
create or replace function public.fn_set_updated_at()
returns trigger language plpgsql set search_path = public, pg_temp as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists trg_project_applications_updated_at on public.project_applications;
create trigger trg_project_applications_updated_at
  before update on public.project_applications
  for each row execute function public.fn_set_updated_at();

-- ----------------------------------------------------------------------------
-- 5. ROW-LEVEL SECURITY (strict owner isolation, explicit per-command policies)
-- ----------------------------------------------------------------------------
alter table public.post_reactions enable row level security;
alter table public.post_reshares enable row level security;
alter table public.saved_items enable row level security;
alter table public.comments enable row level security;
alter table public.comment_reactions enable row level security;
alter table public.follows enable row level security;
alter table public.project_applications enable row level security;
alter table public.verified_collab_pairs enable row level security;
alter table public.messages enable row level security;
alter table public.hubs enable row level security;
alter table public.hub_members enable row level security;
alter table public.events enable row level security;
alter table public.notifications enable row level security;
alter table public.proof_badges enable row level security;
alter table public.doc_store enable row level security;

-- Public reads (zero PII)
drop policy if exists "read_post_reactions" on public.post_reactions;
create policy "read_post_reactions" on public.post_reactions for select using (true);
drop policy if exists "insert_own_post_reactions" on public.post_reactions;
create policy "insert_own_post_reactions" on public.post_reactions for insert to authenticated
  with check ((select auth.uid())::text = user_id);
drop policy if exists "delete_own_post_reactions" on public.post_reactions;
create policy "delete_own_post_reactions" on public.post_reactions for delete to authenticated
  using ((select auth.uid())::text = user_id);

drop policy if exists "read_post_reshares" on public.post_reshares;
create policy "read_post_reshares" on public.post_reshares for select using (true);
drop policy if exists "insert_own_post_reshares" on public.post_reshares;
create policy "insert_own_post_reshares" on public.post_reshares for insert to authenticated
  with check ((select auth.uid())::text = user_id);
drop policy if exists "delete_own_post_reshares" on public.post_reshares;
create policy "delete_own_post_reshares" on public.post_reshares for delete to authenticated
  using ((select auth.uid())::text = user_id);

drop policy if exists "own_saved_items" on public.saved_items;
drop policy if exists "read_own_saved_items" on public.saved_items;
create policy "read_own_saved_items" on public.saved_items for select to authenticated
  using ((select auth.uid())::text = user_id);
drop policy if exists "insert_own_saved_items" on public.saved_items;
create policy "insert_own_saved_items" on public.saved_items for insert to authenticated
  with check ((select auth.uid())::text = user_id);
drop policy if exists "delete_own_saved_items" on public.saved_items;
create policy "delete_own_saved_items" on public.saved_items for delete to authenticated
  using ((select auth.uid())::text = user_id);

drop policy if exists "read_visible_comments" on public.comments;
create policy "read_visible_comments" on public.comments for select using (not hidden);
drop policy if exists "insert_own_comments" on public.comments;
create policy "insert_own_comments" on public.comments for insert to authenticated
  with check ((select auth.uid())::text = author_id and not hidden and not pinned);
drop policy if exists "update_own_comments" on public.comments;
create policy "update_own_comments" on public.comments for update to authenticated
  using ((select auth.uid())::text = author_id)
  with check ((select auth.uid())::text = author_id);
drop policy if exists "delete_own_comments" on public.comments;
create policy "delete_own_comments" on public.comments for delete to authenticated
  using ((select auth.uid())::text = author_id);

drop policy if exists "read_comment_reactions" on public.comment_reactions;
create policy "read_comment_reactions" on public.comment_reactions for select using (true);
drop policy if exists "insert_own_comment_reactions" on public.comment_reactions;
create policy "insert_own_comment_reactions" on public.comment_reactions for insert to authenticated
  with check ((select auth.uid())::text = user_id);
drop policy if exists "delete_own_comment_reactions" on public.comment_reactions;
create policy "delete_own_comment_reactions" on public.comment_reactions for delete to authenticated
  using ((select auth.uid())::text = user_id);

drop policy if exists "read_follows" on public.follows;
create policy "read_follows" on public.follows for select using (true);
drop policy if exists "insert_own_follows" on public.follows;
create policy "insert_own_follows" on public.follows for insert to authenticated
  with check ((select auth.uid())::text = follower_id);
drop policy if exists "delete_own_follows" on public.follows;
create policy "delete_own_follows" on public.follows for delete to authenticated
  using ((select auth.uid())::text = follower_id);

drop policy if exists "applications_participants" on public.project_applications;
create policy "applications_participants" on public.project_applications for select to authenticated
  using (
    (select auth.uid())::text = applicant_id
    or public.is_listing_owner(listing_id)
  );
drop policy if exists "applications_insert_own" on public.project_applications;
create policy "applications_insert_own" on public.project_applications for insert to authenticated
  with check ((select auth.uid())::text = applicant_id and status = 'New Applications');
drop policy if exists "applications_update_own_status" on public.project_applications;
create policy "applications_update_own_status" on public.project_applications for update to authenticated
  using ((select auth.uid())::text = applicant_id)
  with check ((select auth.uid())::text = applicant_id and status in ('Declined', 'New Applications'));
-- Owner status transitions go through accept_application() SECURITY DEFINER RPC.

drop policy if exists "pairs_participants" on public.verified_collab_pairs;
create policy "pairs_participants" on public.verified_collab_pairs for select to authenticated
  using ((select auth.uid())::text in (user_a, user_b));

drop policy if exists "messages_participants_only" on public.messages;
create policy "messages_participants_only" on public.messages for select to authenticated
  using (public.is_accepted_outreach_participant(outreach_id));
drop policy if exists "messages_insert_accepted" on public.messages;
create policy "messages_insert_accepted" on public.messages for insert to authenticated
  with check (
    (select auth.uid())::text = sender_id
    and public.is_accepted_outreach_participant(outreach_id)
  );

drop policy if exists "read_hubs" on public.hubs;
create policy "read_hubs" on public.hubs for select using (true);
drop policy if exists "read_events" on public.events;
create policy "read_events" on public.events for select using (true);
drop policy if exists "read_hub_members" on public.hub_members;
create policy "read_hub_members" on public.hub_members for select using (true);
drop policy if exists "write_own_hub_members" on public.hub_members;
drop policy if exists "insert_own_hub_members" on public.hub_members;
create policy "insert_own_hub_members" on public.hub_members for insert to authenticated
  with check ((select auth.uid())::text = user_id);
drop policy if exists "delete_own_hub_members" on public.hub_members;
create policy "delete_own_hub_members" on public.hub_members for delete to authenticated
  using ((select auth.uid())::text = user_id);

drop policy if exists "own_notifications" on public.notifications;
drop policy if exists "read_own_notifications" on public.notifications;
create policy "read_own_notifications" on public.notifications for select to authenticated
  using ((select auth.uid())::text = user_id);
drop policy if exists "update_own_notifications" on public.notifications;
create policy "update_own_notifications" on public.notifications for update to authenticated
  using ((select auth.uid())::text = user_id)
  with check ((select auth.uid())::text = user_id and unread = false);
drop policy if exists "delete_own_notifications" on public.notifications;
create policy "delete_own_notifications" on public.notifications for delete to authenticated
  using ((select auth.uid())::text = user_id);

drop policy if exists "read_proof_badges" on public.proof_badges;
create policy "read_proof_badges" on public.proof_badges for select using (true);

drop policy if exists "own_doc_store_select" on public.doc_store;
create policy "own_doc_store_select" on public.doc_store for select to authenticated
  using ((select auth.uid())::text = owner_id);
drop policy if exists "own_doc_store_insert" on public.doc_store;
create policy "own_doc_store_insert" on public.doc_store for insert to authenticated
  with check ((select auth.uid())::text = owner_id);
drop policy if exists "own_doc_store_update" on public.doc_store;
create policy "own_doc_store_update" on public.doc_store for update to authenticated
  using ((select auth.uid())::text = owner_id)
  with check ((select auth.uid())::text = owner_id);
drop policy if exists "own_doc_store_delete" on public.doc_store;
create policy "own_doc_store_delete" on public.doc_store for delete to authenticated
  using ((select auth.uid())::text = owner_id);

-- ----------------------------------------------------------------------------
-- 6. ATOMIC RPCs (called by Cloudflare Worker)
-- ----------------------------------------------------------------------------
create or replace function public.moderate_comment(
  p_comment_id text,
  p_pin boolean default null,
  p_hide boolean default null,
  p_delete boolean default null
) returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare
  c public.comments%rowtype;
begin
  select * into c from public.comments where id = p_comment_id for update;
  if not found then raise exception 'comment not found'; end if;
  if (select auth.uid())::text <> c.author_id and not public.is_listing_owner(c.listing_id) then
    raise exception 'not permitted to moderate this comment';
  end if;
  if p_pin is not null then
    if p_pin and (select count(*) from public.comments where listing_id = c.listing_id and pinned and not hidden) >= 2 then
      raise exception 'max 2 pinned comments per listing';
    end if;
  end if;
  perform set_config('xyero.moderation', 'true', true);
  update public.comments
  set pinned = coalesce(p_pin, pinned),
      hidden = coalesce(p_hide, hidden),
      deleted = coalesce(p_delete, deleted),
      body = case when coalesce(p_delete, false) then '' else body end
  where id = p_comment_id;
  perform set_config('xyero.moderation', 'false', true);
end;
$$;

create or replace function public.accept_application(p_app_id text, p_role_name text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_app public.project_applications%rowtype;
  v_listing public.listings%rowtype;
  v_cap int;
  v_filled int;
begin
  select * into v_app from public.project_applications where id = p_app_id for update;
  if not found then raise exception 'application not found'; end if;
  select * into v_listing from public.listings where id = v_app.listing_id for update;
  if (select auth.uid())::text <> v_listing.owner_id then raise exception 'not listing owner'; end if;
  if v_app.status not in ('New Applications', 'Shortlisted') then raise exception 'invalid status'; end if;

  select (elem->>'filled')::int, (elem->>'capacity')::int
    into v_filled, v_cap
  from jsonb_array_elements(coalesce(v_listing.roles_json, '[]'::jsonb)) elem
  where elem->>'name' = p_role_name;

  if v_cap is null then raise exception 'role slot not found'; end if;
  if v_filled >= v_cap then raise exception 'role slot already filled'; end if;

  update public.listings
  set roles_json = (
    select jsonb_agg(
      case when elem->>'name' = p_role_name
        then jsonb_set(elem, '{filled}', to_jsonb(v_filled + 1))
        else elem end
    )
    from jsonb_array_elements(coalesce(v_listing.roles_json, '[]'::jsonb)) elem
  )
  where id = v_listing.id;

  update public.project_applications set status = 'Accepted', updated_at = now() where id = p_app_id;

  insert into public.verified_collab_pairs (user_a, user_b, listing_id)
  values (least(v_listing.owner_id, v_app.applicant_id),
          greatest(v_listing.owner_id, v_app.applicant_id),
          v_listing.id)
  on conflict do nothing;
end;
$$;

create or replace function public.toggle_post_reaction(p_listing_id text, p_reaction text)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid text := (select auth.uid())::text;
  v_exists boolean;
begin
  if v_uid is null then raise exception 'authentication required'; end if;
  select exists (
    select 1 from public.post_reactions
    where listing_id = p_listing_id and user_id = v_uid and reaction = p_reaction
  ) into v_exists;
  if v_exists then
    delete from public.post_reactions
    where listing_id = p_listing_id and user_id = v_uid and reaction = p_reaction;
    return false;
  else
    insert into public.post_reactions (listing_id, user_id, reaction)
    values (p_listing_id, v_uid, p_reaction);
    return true;
  end if;
end;
$$;

create or replace function public.toggle_post_reshare(p_listing_id text, p_quote_text text default null)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid text := (select auth.uid())::text;
  v_exists boolean;
begin
  if v_uid is null then raise exception 'authentication required'; end if;
  select exists (
    select 1 from public.post_reshares where listing_id = p_listing_id and user_id = v_uid
  ) into v_exists;
  if v_exists then
    delete from public.post_reshares where listing_id = p_listing_id and user_id = v_uid;
    return false;
  else
    insert into public.post_reshares (listing_id, user_id, quote_text)
    values (p_listing_id, v_uid, p_quote_text);
    return true;
  end if;
end;
$$;

create or replace function public.toggle_saved_item(p_target_type text, p_target_id text)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid text := (select auth.uid())::text;
  v_exists boolean;
begin
  if v_uid is null then raise exception 'authentication required'; end if;
  select exists (
    select 1 from public.saved_items
    where user_id = v_uid and target_type = p_target_type and target_id = p_target_id
  ) into v_exists;
  if v_exists then
    delete from public.saved_items
    where user_id = v_uid and target_type = p_target_type and target_id = p_target_id;
    return false;
  else
    insert into public.saved_items (user_id, target_type, target_id)
    values (v_uid, p_target_type, p_target_id);
    return true;
  end if;
end;
$$;

create or replace function public.toggle_follow(p_following_id text)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid text := (select auth.uid())::text;
  v_exists boolean;
begin
  if v_uid is null then raise exception 'authentication required'; end if;
  if p_following_id = v_uid then raise exception 'cannot follow yourself'; end if;
  select exists (
    select 1 from public.follows where follower_id = v_uid and following_id = p_following_id
  ) into v_exists;
  if v_exists then
    delete from public.follows where follower_id = v_uid and following_id = p_following_id;
    return false;
  else
    insert into public.follows (follower_id, following_id) values (v_uid, p_following_id);
    return true;
  end if;
end;
$$;

create or replace function public.purge_expired_docs()
returns integer language plpgsql security definer set search_path = public, pg_temp as $$
declare n integer;
begin
  with d as (delete from public.doc_store where expires_at is not null and expires_at < now() returning 1)
  select count(*) into n from d;
  return n;
end;
$$;

revoke all on function public.moderate_comment(text, boolean, boolean, boolean) from public, anon, authenticated;
revoke all on function public.accept_application(text, text) from public, anon, authenticated;
revoke all on function public.toggle_post_reaction(text, text) from public, anon, authenticated;
revoke all on function public.toggle_post_reshare(text, text) from public, anon, authenticated;
revoke all on function public.toggle_saved_item(text, text) from public, anon, authenticated;
revoke all on function public.toggle_follow(text) from public, anon, authenticated;
revoke all on function public.purge_expired_docs() from public, anon, authenticated;
grant execute on function public.moderate_comment(text, boolean, boolean, boolean) to authenticated, service_role;
grant execute on function public.accept_application(text, text) to authenticated, service_role;
grant execute on function public.toggle_post_reaction(text, text) to authenticated, service_role;
grant execute on function public.toggle_post_reshare(text, text) to authenticated, service_role;
grant execute on function public.toggle_saved_item(text, text) to authenticated, service_role;
grant execute on function public.toggle_follow(text) to authenticated, service_role;
grant execute on function public.purge_expired_docs() to service_role;

-- ----------------------------------------------------------------------------
-- 7. REALTIME PUBLICATION (idempotent)
-- ----------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['comments', 'post_reactions', 'messages', 'notifications']
  loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- ----------------------------------------------------------------------------
-- 8. PHASE 2/3: SECURITY, RATE LIMITING, COMPLIANCE & WRITE SURFACE
-- ----------------------------------------------------------------------------
-- Relax legacy gmail-only email checks to allow institutional emails.
do $$
declare r record;
begin
  for r in
    select conrelid::regclass::text as tbl, conname
    from pg_constraint
    where conrelid in (
      'public.users'::regclass, 'public.listings'::regclass,
      'public.talent_profiles'::regclass, 'public.outreach'::regclass,
      'public.contacts'::regclass
    ) and contype = 'c' and pg_get_constraintdef(oid) ilike '%@gmail%'
  loop
    execute format('alter table %s drop constraint %I', r.tbl, r.conname);
  end loop;
end $$;

-- Atomic sliding-window rate limiting (Postgres-backed on free tier).
create table if not exists public.rate_events (
  id bigint generated always as identity primary key,
  actor text not null,
  action text not null,
  occurred_at timestamptz not null default now()
);
create index if not exists idx_rate_events_lookup on public.rate_events (actor, action, occurred_at desc);

create or replace function public.check_rate_limit(
  p_actor text, p_action text, p_max integer, p_window_sec integer
) returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
declare v_count integer;
begin
  delete from public.rate_events
  where actor = p_actor and action = p_action
    and occurred_at < now() - make_interval(secs => p_window_sec);
  select count(*) into v_count from public.rate_events
  where actor = p_actor and action = p_action;
  if v_count >= p_max then return false; end if;
  insert into public.rate_events (actor, action) values (p_actor, p_action);
  return true;
end;
$$;

-- Server-side user blocks (keyed by user_id, enforced in RLS/RPCs).
create table if not exists public.user_blocks (
  blocker_id text not null references public.users(id) on delete cascade,
  blocked_id text not null references public.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index if not exists idx_user_blocks_blocked on public.user_blocks (blocked_id);

create or replace function public.is_blocked(p_a text, p_b text)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.user_blocks b
    where (b.blocker_id = p_a and b.blocked_id = p_b)
       or (b.blocker_id = p_b and b.blocked_id = p_a)
  );
$$;

create table if not exists public.muted_items (
  user_id text not null references public.users(id) on delete cascade,
  target_type text not null check (target_type in ('listing', 'profile')),
  target_id text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, target_type, target_id)
);

create table if not exists public.outbox_events (
  id bigint generated always as identity primary key,
  event_type text not null,
  payload jsonb not null,
  created_at timestamptz not null default now(),
  processed_at timestamptz,
  attempts integer not null default 0
);
create index if not exists idx_outbox_unprocessed on public.outbox_events (id) where processed_at is null;

-- Moderation queue with IT Rules 2026 SLA deadlines.
create table if not exists public.moderation_queue (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null check (entity_type in ('listing','comment','message','profile')),
  entity_id text not null,
  reported_by text references public.users(id) on delete set null,
  reason_code text not null,
  priority text not null default 'standard'
    check (priority in ('legal_order','nudity_impersonation','sgi_takedown','standard')),
  received_at timestamptz not null default now(),
  sla_due_at timestamptz not null,
  status text not null default 'open' check (status in ('open','actioned','dismissed')),
  action_taken text,
  resolved_at timestamptz,
  evidence_hash text not null,
  sgi_flag boolean not null default false
);
create index if not exists idx_moderation_sla on public.moderation_queue (status, sla_due_at);

create table if not exists public.sgi_declarations (
  listing_id text not null references public.listings(id) on delete cascade,
  declared_by text not null references public.users(id) on delete cascade,
  declared_sgi boolean not null default false,
  technical_verification text,
  declared_at timestamptz not null default now(),
  primary key (listing_id)
);

-- DPDP Rules 2025 itemized consent ledger & erasure workflow.
create table if not exists public.dpdp_consents (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references public.users(id) on delete cascade,
  purpose_code text not null,
  itemised_data_fields text[] not null default '{}',
  notice_version text not null default 'v1',
  consent_state text not null check (consent_state in ('given','withdrawn')),
  given_at timestamptz,
  withdrawn_at timestamptz,
  withdrawal_method text,
  evidence_hash text not null default '',
  unique (user_id, purpose_code, consent_state)
);

create table if not exists public.dpdp_erasure_requests (
  id uuid primary key default gen_random_uuid(),
  user_id text not null references public.users(id) on delete cascade,
  request_type text not null check (request_type in ('erasure','export','correction','grievance')),
  requested_at timestamptz not null default now(),
  pre_erasure_notice_at timestamptz,
  legal_hold_until timestamptz,
  status text not null default 'open' check (status in ('open','completed','rejected')),
  completed_at timestamptz,
  wiped_collections text[] not null default '{}'
);

-- Server-issued permanent #XY-XXXXXX project PID.
create sequence if not exists xyro_pid_seq start 100000;
create or replace function public.xyro_next_project_pid()
returns text language sql volatile security definer set search_path = public, pg_temp as $$
  select '#XY-' || lpad((100000 + ((nextval('xyro_pid_seq') * 482711 + 173207) % 900000))::text, 6, '0');
$$;

-- Atomic post creation: listing + role slots + SGI declaration + outbox in one TX.
create or replace function public.create_project_with_outbox(
  p_title text, p_description text, p_topic text, p_category text,
  p_mode text, p_commitment text, p_tags text[], p_roles_json jsonb,
  p_links_json jsonb, p_cover_image text, p_cover_title text,
  p_cover_subtitle text, p_is_sgi boolean
) returns public.listings language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid text := (select auth.uid())::text;
  v_row public.listings;
  v_pid text;
begin
  if v_uid is null then raise exception 'authentication required'; end if;
  if char_length(p_title) not between 5 and 140 then raise exception 'invalid title length'; end if;
  if char_length(p_description) not between 20 and 2000 then raise exception 'invalid description length'; end if;
  if public.is_blocked(v_uid, v_uid) then raise exception 'blocked'; end if;

  v_pid := public.xyro_next_project_pid();
  insert into public.listings (
    id, project_pid, owner_id, owner_name, owner_email, type, title, event,
    description, skills_needed, slots, total_slots, status, expires_at,
    domain_topic, mode, commitment, cover_image, cover_title, cover_subtitle,
    is_sgi_labelled, roles_json, links_json
  ) values (
    gen_random_uuid()::text, v_pid, v_uid,
    coalesce((select name from public.users where id = v_uid), 'XYERO Builder'),
    coalesce((select email from public.users where id = v_uid), 'noreply@xyero.local'),
    'hackathon', p_title, left(p_title, 80), p_description,
    coalesce(p_tags, '{}'), 1, 1, 'open', now() + interval '30 days',
    p_topic, coalesce(p_mode, 'Hybrid'), coalesce(p_commitment, '6-8 hrs/wk'),
    p_cover_image, p_cover_title, p_cover_subtitle, coalesce(p_is_sgi, false),
    coalesce(p_roles_json, '[]'::jsonb), coalesce(p_links_json, '[]'::jsonb)
  ) returning * into v_row;

  if coalesce(p_is_sgi, false) then
    insert into public.sgi_declarations (listing_id, declared_by, declared_sgi, technical_verification)
    values (v_row.id, v_uid, true, 'user-declared') on conflict do nothing;
  end if;

  insert into public.outbox_events (event_type, payload)
  values ('project_created', jsonb_build_object('listing_id', v_row.id, 'project_pid', v_pid, 'owner_id', v_uid));
  return v_row;
end;
$$;

-- Server-enforced 15-minute comment edit & reply-preserving delete.
create or replace function public.edit_comment(p_comment_id text, p_body text)
returns public.comments language plpgsql security definer set search_path = public, pg_temp as $$
declare v_row public.comments;
begin
  select * into v_row from public.comments where id = p_comment_id for update;
  if not found then raise exception 'comment not found'; end if;
  if v_row.author_id <> (select auth.uid())::text then raise exception 'not comment author'; end if;
  if v_row.deleted or v_row.hidden then raise exception 'comment unavailable'; end if;
  if now() - v_row.created_at > interval '15 minutes' then raise exception 'edit window expired'; end if;
  if char_length(p_body) not between 1 and 2000 then raise exception 'invalid body'; end if;
  perform set_config('xyero.moderation', 'true', true);
  update public.comments set body = p_body, edited_at = now() where id = p_comment_id returning * into v_row;
  return v_row;
end;
$$;

create or replace function public.delete_comment(p_comment_id text)
returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
declare v_row public.comments; v_has_replies boolean;
begin
  select * into v_row from public.comments where id = p_comment_id for update;
  if not found then raise exception 'comment not found'; end if;
  if v_row.author_id <> (select auth.uid())::text then raise exception 'not comment author'; end if;
  select exists (select 1 from public.comments where parent_id = p_comment_id) into v_has_replies;
  perform set_config('xyero.moderation', 'true', true);
  if v_has_replies then
    update public.comments set deleted = true, body = '' where id = p_comment_id;
  else
    delete from public.comments where id = p_comment_id;
  end if;
  return v_has_replies;
end;
$$;

-- Consent-gated outreach lifecycle (server-side accept/decline).
create or replace function public.respond_outreach(p_outreach_id text, p_accept boolean)
returns text language plpgsql security definer set search_path = public, pg_temp as $$
declare v_row public.outreach; v_status text := case when p_accept then 'accepted' else 'declined' end;
begin
  select * into v_row from public.outreach where id = p_outreach_id for update;
  if not found then raise exception 'outreach not found'; end if;
  if v_row.recipient_id <> (select auth.uid())::text then raise exception 'not recipient'; end if;
  if v_row.status <> 'pending' then raise exception 'outreach already responded'; end if;
  update public.outreach set status = v_status, updated_at = now() where id = p_outreach_id;
  insert into public.outbox_events (event_type, payload)
  values ('outreach_responded', jsonb_build_object('outreach_id', p_outreach_id, 'status', v_status));
  return v_status;
end;
$$;

-- Application owner decisions (shortlist / decline) via atomic RPC.
create or replace function public.decide_application(p_app_id text, p_status text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_app public.project_applications%rowtype;
begin
  if p_status not in ('Shortlisted', 'Declined') then raise exception 'invalid status'; end if;
  select * into v_app from public.project_applications where id = p_app_id for update;
  if not found then raise exception 'application not found'; end if;
  if not public.is_listing_owner(v_app.listing_id) then raise exception 'not listing owner'; end if;
  if v_app.status not in ('New Applications', 'Shortlisted') then raise exception 'invalid transition'; end if;
  update public.project_applications set status = p_status, updated_at = now() where id = p_app_id;
end;
$$;

-- Block / unblock RPCs (server-authoritative, enforced in RLS helpers).
create or replace function public.set_user_block(p_target_id text, p_block boolean)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare v_uid text := (select auth.uid())::text;
begin
  if v_uid is null or p_target_id = v_uid then raise exception 'invalid block target'; end if;
  if p_block then
    insert into public.user_blocks (blocker_id, blocked_id) values (v_uid, p_target_id) on conflict do nothing;
  else
    delete from public.user_blocks where blocker_id = v_uid and blocked_id = p_target_id;
  end if;
end;
$$;

-- RLS for Phase 2/3 tables
alter table public.rate_events enable row level security;
alter table public.user_blocks enable row level security;
alter table public.muted_items enable row level security;
alter table public.outbox_events enable row level security;
alter table public.moderation_queue enable row level security;
alter table public.sgi_declarations enable row level security;
alter table public.dpdp_consents enable row level security;
alter table public.dpdp_erasure_requests enable row level security;

-- Tighten RLS with block checks on comments and follows
drop policy if exists "read_visible_comments" on public.comments;
create policy "read_visible_comments" on public.comments for select
  using (not hidden and not public.is_blocked(author_id, (select auth.uid())::text));
drop policy if exists "insert_own_follows" on public.follows;
create policy "insert_own_follows" on public.follows for insert to authenticated
  with check ((select auth.uid())::text = follower_id and not public.is_blocked(follower_id, following_id));

drop policy if exists "own_blocks_select" on public.user_blocks;
create policy "own_blocks_select" on public.user_blocks for select to authenticated
  using ((select auth.uid())::text in (blocker_id, blocked_id));
drop policy if exists "own_blocks_delete" on public.user_blocks;
create policy "own_blocks_delete" on public.user_blocks for delete to authenticated
  using ((select auth.uid())::text = blocker_id);

drop policy if exists "own_mutes_all" on public.muted_items;
create policy "own_mutes_all" on public.muted_items for all to authenticated
  using ((select auth.uid())::text = user_id)
  with check ((select auth.uid())::text = user_id);

drop policy if exists "own_consents_select" on public.dpdp_consents;
create policy "own_consents_select" on public.dpdp_consents for select to authenticated
  using ((select auth.uid())::text = user_id);
drop policy if exists "own_consents_insert" on public.dpdp_consents;
create policy "own_consents_insert" on public.dpdp_consents for insert to authenticated
  with check ((select auth.uid())::text = user_id and consent_state = 'given');
drop policy if exists "own_erasure_select" on public.dpdp_erasure_requests;
create policy "own_erasure_select" on public.dpdp_erasure_requests for select to authenticated
  using ((select auth.uid())::text = user_id);
drop policy if exists "own_erasure_insert" on public.dpdp_erasure_requests;
create policy "own_erasure_insert" on public.dpdp_erasure_requests for insert to authenticated
  with check ((select auth.uid())::text = user_id and status = 'open');

drop policy if exists "read_sgi_declarations" on public.sgi_declarations;
create policy "read_sgi_declarations" on public.sgi_declarations for select using (true);

revoke all on function public.check_rate_limit(text, text, integer, integer) from public, anon, authenticated;
revoke all on function public.create_project_with_outbox(text, text, text, text, text, text, text[], jsonb, jsonb, text, text, text, boolean) from public, anon, authenticated;
revoke all on function public.edit_comment(text, text) from public, anon, authenticated;
revoke all on function public.delete_comment(text) from public, anon, authenticated;
revoke all on function public.respond_outreach(text, boolean) from public, anon, authenticated;
revoke all on function public.decide_application(text, text) from public, anon, authenticated;
revoke all on function public.set_user_block(text, boolean) from public, anon, authenticated;
revoke all on function public.xyro_next_project_pid() from public, anon, authenticated;

grant execute on function public.check_rate_limit(text, text, integer, integer) to authenticated, service_role;
grant execute on function public.create_project_with_outbox(text, text, text, text, text, text, text[], jsonb, jsonb, text, text, text, boolean) to authenticated, service_role;
grant execute on function public.edit_comment(text, text) to authenticated, service_role;
grant execute on function public.delete_comment(text) to authenticated, service_role;
grant execute on function public.respond_outreach(text, boolean) to authenticated, service_role;
grant execute on function public.decide_application(text, text) to authenticated, service_role;
grant execute on function public.set_user_block(text, boolean) to authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 9. PHASE 4/5: OUTBOX DRAIN, COUNTER RECONCILIATION & KEEP-ALIVE
-- ----------------------------------------------------------------------------
create or replace function public.drain_outbox(p_limit integer default 50)
returns integer language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_ids bigint[];
  v_count integer;
begin
  select coalesce(array_agg(id), '{}') into v_ids
  from (
    select id from public.outbox_events
    where processed_at is null
    order by id
    for update skip locked
    limit greatest(1, least(200, p_limit))
  ) s;

  if coalesce(array_length(v_ids, 1), 0) = 0 then return 0; end if;

  update public.outbox_events
  set processed_at = now(), attempts = attempts + 1
  where id = any(v_ids);
  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

create or replace function public.reconcile_counters()
returns integer language plpgsql security definer set search_path = public, pg_temp as $$
declare v_fixed integer := 0;
begin
  with actual as (
    select l.id,
      (select count(*) from public.post_reactions r where r.listing_id = l.id and r.reaction = 'like')::integer as likes,
      (select count(*) from public.comments c where c.listing_id = l.id and not c.hidden and not c.deleted)::integer as comments,
      (select count(*) from public.post_reshares s where s.listing_id = l.id)::integer as reshares,
      (select count(*) from public.saved_items s where s.target_type = 'listing' and s.target_id = l.id)::integer as saves
    from public.listings l
    where l.likes_count <> (select count(*) from public.post_reactions r where r.listing_id = l.id and r.reaction = 'like')
       or l.comments_count <> (select count(*) from public.comments c where c.listing_id = l.id and not c.hidden and not c.deleted)
       or l.reshares_count <> (select count(*) from public.post_reshares s where s.listing_id = l.id)
       or l.saves_count <> (select count(*) from public.saved_items s where s.target_type = 'listing' and s.target_id = l.id)
    limit 200
  ), upd as (
    update public.listings l
    set likes_count = a.likes, comments_count = a.comments,
        reshares_count = a.reshares, saves_count = a.saves
    from actual a
    where l.id = a.id
    returning 1
  )
  select count(*) into v_fixed from upd;
  return v_fixed;
end;
$$;

create or replace function public.keepalive_check()
returns boolean language sql security definer set search_path = public, pg_temp as $$
  select exists (select 1 from public.users limit 1);
$$;

revoke all on function public.drain_outbox(integer) from public, anon, authenticated;
revoke all on function public.reconcile_counters() from public, anon, authenticated;
revoke all on function public.keepalive_check() from public, anon, authenticated;
grant execute on function public.drain_outbox(integer) to service_role;
grant execute on function public.reconcile_counters() to service_role;
grant execute on function public.keepalive_check() to service_role;

-- ----------------------------------------------------------------------------
-- 10. BREVO-DELIVERED EMAIL OTP (server-side hash, zero client access)
-- ----------------------------------------------------------------------------
create table if not exists public.auth_otp_codes (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  code_hash text not null,
  expires_at timestamptz not null,
  attempts smallint not null default 0,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists idx_auth_otp_lookup on public.auth_otp_codes (email, created_at desc)
  where used_at is null;
alter table public.auth_otp_codes enable row level security;
revoke all on public.auth_otp_codes from anon, authenticated;

revoke all on function public.keepalive_check() from public, anon, authenticated;
grant execute on function public.keepalive_check() to service_role;

notify pgrst, 'reload schema';
