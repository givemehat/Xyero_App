-- ============================================================================
-- XYERO — UI Upgrade Bindings (Profile, Notifications, Admin, Search support)
-- Date: 2027-01-01 · Additive & idempotent
-- ============================================================================

-- 1. User moderation status + notification preferences ----------------------
alter table public.users
  add column if not exists status text not null default 'active'
    check (status in ('active', 'suspended', 'banned')),
  add column if not exists notification_prefs jsonb not null default
    '{"connections": true, "applications": true, "projects": true, "wellbeing": false, "emailDigest": "weekly"}'::jsonb;

alter table public.talent_profiles
  add column if not exists education text;

-- 1b. Ensure moderation_queue carries the target author for suspend/ban -------
alter table public.moderation_queue add column if not exists target_user_id text references public.users(id) on delete set null;

-- 2. Moderation audit trail (mirrors client ModerationAuditEntry) -------------
create table if not exists public.moderation_audit (
  id uuid primary key default gen_random_uuid(),
  queue_id uuid references public.moderation_queue(id) on delete set null,
  action text not null,
  actor_id text references public.users(id) on delete set null,
  note text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists idx_moderation_audit_queue on public.moderation_audit (queue_id, created_at desc);
alter table public.moderation_audit enable row level security;

-- 3. Admins (real backend RBAC; test accounts are client-only) ---------------
create table if not exists public.admins (
  user_id text primary key references public.users(id) on delete cascade,
  email text,
  role text not null default 'moderator' check (role in ('moderator', 'admin', 'superadmin')),
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;

-- Bootstrap the product owner emails as superadmins (matches auth.users email)
insert into public.admins (user_id, email, role)
select u.id::text, u.email, 'superadmin'
from auth.users u
where lower(u.email) in ('masterffking543@gmail.com', 'rajnisihsingh@gmail.com', 'rajnish.singh.5483@gmail.com')
on conflict (user_id) do update set role = 'superadmin', email = excluded.email;

create or replace function public.is_admin(p_user_id text default null)
returns boolean language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from public.admins a
    where a.user_id = coalesce(p_user_id, (select auth.uid())::text)
  );
$$;
revoke all on function public.is_admin(text) from public, anon, authenticated;
grant execute on function public.is_admin(text) to authenticated;

-- 4. Profile update RPC (single safe boundary for ProfileEdit + Onboarding) --
create or replace function public.update_my_profile(p_profile jsonb, p_avatar_url text default null)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid text := (select auth.uid())::text;
  v_window int[];
begin
  if v_uid is null then raise exception 'authentication required'; end if;

  update public.users set
    name = coalesce(nullif(p_profile->>'name', ''), name),
    role = coalesce(nullif(p_profile->>'role', ''), role),
    college = coalesce(nullif(p_profile->>'campus', ''), college),
    bio = coalesce(p_profile->>'bio', bio),
    skills = case when jsonb_typeof(p_profile->'skills') = 'array'
      then (select array_agg(value::text) from jsonb_array_elements_text(p_profile->'skills') value)
      else skills end,
    photo = coalesce(nullif(p_avatar_url, ''), photo),
    updated_at = now()
  where id = v_uid;

  insert into public.talent_profiles (id, user_id, display_name, email, headline, bio, skills,
    looking_for, github, portfolio, username, campus, timezone, education,
    active_hours_start, active_hours_end, rhythm_json, updated_at)
  values (
    gen_random_uuid()::text, v_uid,
    p_profile->>'name',
    coalesce((select email from public.users where id = v_uid), 'noreply@xyero.local'),
    p_profile->>'role', p_profile->>'bio',
    coalesce((select array_agg(value::text) from jsonb_array_elements_text(p_profile->'skills') value), '{}'),
    coalesce((select array_agg(value::text) from jsonb_array_elements_text(p_profile->'interests') value), '{}'),
    nullif(p_profile->>'github', ''), nullif(p_profile->>'portfolio', ''),
    nullif(p_profile->>'username', ''), nullif(p_profile->>'campus', ''),
    coalesce(nullif(p_profile->>'timezone', ''), 'IST'),
    nullif(p_profile->>'education', ''),
    coalesce((p_profile->'availabilityWindow'->>0)::int, 19),
    coalesce((p_profile->'availabilityWindow'->>1)::int, 23),
    coalesce(p_profile->'rhythm', '[]'::jsonb), now()
  )
  on conflict (user_id) do update set
    display_name = excluded.display_name,
    headline = excluded.headline,
    bio = excluded.bio,
    skills = excluded.skills,
    looking_for = excluded.looking_for,
    github = excluded.github,
    portfolio = excluded.portfolio,
    username = excluded.username,
    campus = excluded.campus,
    timezone = excluded.timezone,
    education = excluded.education,
    active_hours_start = excluded.active_hours_start,
    active_hours_end = excluded.active_hours_end,
    rhythm_json = excluded.rhythm_json,
    updated_at = now();
end;
$$;
revoke all on function public.update_my_profile(jsonb, text) from public, anon;
grant execute on function public.update_my_profile(jsonb, text) to authenticated;

-- 5. Notifications read RPCs -------------------------------------------------
create or replace function public.mark_notification_read(p_id uuid)
returns void language sql security definer set search_path = public, pg_temp as $$
  update public.notifications set unread = false
  where id = p_id and user_id = (select auth.uid())::text;
$$;
create or replace function public.mark_all_notifications_read()
returns integer language sql security definer set search_path = public, pg_temp as $$
  with u as (
    update public.notifications set unread = false
    where user_id = (select auth.uid())::text and unread = true
    returning 1
  ) select count(*)::int from u;
$$;
revoke all on function public.mark_notification_read(uuid) from public, anon;
revoke all on function public.mark_all_notifications_read() from public, anon;
grant execute on function public.mark_notification_read(uuid) to authenticated;
grant execute on function public.mark_all_notifications_read() to authenticated;

-- 6. Admin moderation action RPC (enforces real content/user state) ----------
create or replace function public.admin_moderate(
  p_item_id uuid, p_action text, p_note text default ''
) returns void language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_admin text := (select auth.uid())::text;
  v_item public.moderation_queue%rowtype;
begin
  if not public.is_admin(v_admin) then raise exception 'admin only'; end if;
  select * into v_item from public.moderation_queue where id = p_item_id for update;
  if not found then raise exception 'queue item not found'; end if;

  if p_action in ('hide', 'remove') then
    if v_item.entity_type = 'listing' then
      update public.listings set status = 'hidden' where id = v_item.entity_id;
    elsif v_item.entity_type = 'comment' then
      update public.comments set hidden = true where id = v_item.entity_id;
    end if;
    update public.moderation_queue set status = 'actioned', action_taken = p_action, resolved_at = now()
      where id = p_item_id;
  elsif p_action = 'restore' then
    if v_item.entity_type = 'listing' then
      update public.listings set status = 'open' where id = v_item.entity_id;
    elsif v_item.entity_type = 'comment' then
      update public.comments set hidden = false where id = v_item.entity_id;
    end if;
    update public.moderation_queue set status = 'dismissed', action_taken = 'restore', resolved_at = now()
      where id = p_item_id;
  elsif p_action = 'dismiss' then
    update public.moderation_queue set status = 'dismissed', action_taken = 'dismiss', resolved_at = now()
      where id = p_item_id;
  elsif p_action in ('suspend', 'ban') then
    update public.users set status = case when p_action = 'ban' then 'banned' else 'suspended' end
      where id = v_item.target_user_id;
    update public.moderation_queue set status = 'actioned', action_taken = p_action, resolved_at = now()
      where id = p_item_id;
  elsif p_action = 'warn' then
    update public.moderation_queue set action_taken = 'warn' where id = p_item_id;
  end if;

  insert into public.moderation_audit (queue_id, action, actor_id, note)
  values (p_item_id, p_action, v_admin, coalesce(p_note, ''));
end;
$$;
revoke all on function public.admin_moderate(uuid, text, text) from public, anon, authenticated;
grant execute on function public.admin_moderate(uuid, text, text) to authenticated;

-- 7. RLS: admins/audit readable by admins only -------------------------------
drop policy if exists "admins_self_read" on public.admins;
create policy "admins_self_read" on public.admins for select to authenticated
  using (user_id = (select auth.uid())::text or public.is_admin());
drop policy if exists "audit_admin_read" on public.moderation_audit;
create policy "audit_admin_read" on public.moderation_audit for select to authenticated
  using (public.is_admin());

notify pgrst, 'reload schema';
