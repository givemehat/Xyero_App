-- ============================================================================
-- XYERO — Production Hardening (images/youtube persistence, admin safety)
-- Date: 2027-01-02 · Additive & idempotent
-- ============================================================================

-- 1. Persist client-optimized images and YouTube demo links server-side ------
alter table public.listings
  add column if not exists images_json jsonb not null default '[]'::jsonb,
  add column if not exists youtube_url text;

-- Recreate safe view to expose the new columns (still zero PII)
drop view if exists public.public_listings;
create view public.public_listings with (security_invoker = false) as
  select id, owner_id, owner_name, owner_role, owner_college, owner_photo,
         type, title, description, event, deadline, skills_needed, slots, total_slots,
         status, expires_at, created_at, updated_at,
         project_pid, domain_topic, mode, commitment,
         cover_image, cover_title, cover_subtitle, is_sgi_labelled,
         roles_json, links_json, images_json, youtube_url,
         likes_count, comments_count, reshares_count, saves_count
  from public.listings
  where status <> 'hidden';
grant select on public.public_listings to anon, authenticated;

-- Update project creation RPC to accept validated images/YouTube URL
create or replace function public.create_project_with_outbox(
  p_title text, p_description text, p_topic text, p_category text,
  p_mode text, p_commitment text, p_tags text[], p_roles_json jsonb,
  p_links_json jsonb, p_cover_image text, p_cover_title text,
  p_cover_subtitle text, p_is_sgi boolean,
  p_images_json jsonb default '[]'::jsonb,
  p_youtube_url text default null
) returns public.listings language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid text := (select auth.uid())::text;
  v_row public.listings;
  v_pid text;
  v_img jsonb;
begin
  if v_uid is null then raise exception 'authentication required'; end if;
  if char_length(p_title) not between 5 and 140 then raise exception 'invalid title length'; end if;
  if char_length(p_description) not between 20 and 2000 then raise exception 'invalid description length'; end if;
  if jsonb_typeof(coalesce(p_images_json, '[]'::jsonb)) <> 'array'
     or jsonb_array_length(p_images_json) > 4 then raise exception 'invalid images'; end if;
  -- Reject oversized or unsafe image entries (https URLs or small data:image URLs)
  for v_img in select value from jsonb_array_elements(p_images_json) loop
    if jsonb_typeof(v_img) <> 'string' then raise exception 'invalid image entry'; end if;
    if v_img #>> '{}' like 'data:image/%' then
      if length(v_img #>> '{}') > 270000 or
         (v_img #>> '{}') not like 'data:image/webp;base64,%' and
         (v_img #>> '{}') not like 'data:image/jpeg;base64,%' and
         (v_img #>> '{}') not like 'data:image/png;base64,%' then
        raise exception 'unsafe or oversized image';
      end if;
    elsif (v_img #>> '{}') not like 'https://%' and (v_img #>> '{}') not like 'http://%' then
      raise exception 'invalid image URL';
    end if;
  end loop;

  v_pid := public.xyro_next_project_pid();
  insert into public.listings (
    id, project_pid, owner_id, owner_name, owner_email, type, title, event,
    description, skills_needed, slots, total_slots, status, expires_at,
    domain_topic, mode, commitment, cover_image, cover_title, cover_subtitle,
    is_sgi_labelled, roles_json, links_json, images_json, youtube_url
  ) values (
    gen_random_uuid()::text, v_pid, v_uid,
    coalesce((select name from public.users where id = v_uid), 'XYERO Builder'),
    coalesce((select email from public.users where id = v_uid), 'noreply@xyero.local'),
    'hackathon', p_title, left(p_title, 80), p_description,
    coalesce(p_tags, '{}'), 1, 1, 'open', now() + interval '30 days',
    p_topic, coalesce(p_mode, 'Hybrid'), coalesce(p_commitment, '6-8 hrs/wk'),
    p_cover_image, p_cover_title, p_cover_subtitle, coalesce(p_is_sgi, false),
    coalesce(p_roles_json, '[]'::jsonb), coalesce(p_links_json, '[]'::jsonb),
    coalesce(p_images_json, '[]'::jsonb), p_youtube_url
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
revoke all on function public.create_project_with_outbox(text, text, text, text, text, text, text[], jsonb, jsonb, text, text, text, boolean, jsonb, text) from public, anon, authenticated;
grant execute on function public.create_project_with_outbox(text, text, text, text, text, text, text[], jsonb, jsonb, text, text, text, boolean, jsonb, text) to authenticated, service_role;

-- Safety: admins cannot ban other admins via moderation RPC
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

  if p_action in ('suspend', 'ban') then
    if v_item.target_user_id is null then raise exception 'no verified target user on report'; end if;
    if public.is_admin(v_item.target_user_id) then raise exception 'cannot moderate an admin'; end if;
    if v_item.target_user_id = v_admin then raise exception 'cannot moderate self'; end if;
    update public.users set status = case when p_action = 'ban' then 'banned' else 'suspended' end
      where id = v_item.target_user_id;
    update public.moderation_queue set status = 'actioned', action_taken = p_action, resolved_at = now()
      where id = p_item_id;
  elsif p_action in ('hide', 'remove') then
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
  elsif p_action = 'warn' then
    update public.moderation_queue set action_taken = 'warn' where id = p_item_id;
  end if;

  insert into public.moderation_audit (queue_id, action, actor_id, note)
  values (p_item_id, p_action, v_admin, coalesce(p_note, ''));
end;
$$;

notify pgrst, 'reload schema';
