drop view if exists public.public_listings;
create view public.public_listings with (security_invoker = false) as
  select id, owner_id, owner_name, owner_role, owner_college, owner_photo,
         type, title, event, deadline, skills_needed, slots, total_slots,
         status, expires_at, created_at, updated_at,
         project_pid, domain_topic, mode, commitment,
         cover_image, cover_title, cover_subtitle, is_sgi_labelled,
         roles_json, links_json,
         likes_count, comments_count, reshares_count, saves_count
  from public.listings
  where status <> 'hidden';
grant select on public.public_listings to anon, authenticated;
revoke all on public.doc_store from anon;
notify pgrst, 'reload schema';
