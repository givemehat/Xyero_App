-- ============================================================================
-- XYERO — Auth & Email Hardening (Brevo free-tier budget, 2 admins)
-- Date: 2027-01-02 · Additive & idempotent
-- ============================================================================

-- 1. Brevo free-tier send ledger (300 credits/month; budget cap 240/month)
create table if not exists public.brevo_send_log (
  id uuid primary key default gen_random_uuid(),
  purpose text not null check (purpose in ('otp', 'welcome', 'digest', 'grievance')),
  recipient text not null,
  sent_at timestamptz not null default now()
);
create index if not exists idx_brevo_send_log_month on public.brevo_send_log (sent_at desc, purpose);
alter table public.brevo_send_log enable row level security;
revoke all on public.brevo_send_log from anon, authenticated;

create or replace function public.reserve_brevo_credit(
  p_purpose text, p_recipient text, p_monthly_cap integer default 240
) returns boolean language plpgsql security definer set search_path = public, pg_temp as $$
declare v_used integer;
begin
  select count(*) into v_used
  from public.brevo_send_log
  where sent_at >= date_trunc('month', now());
  if v_used >= p_monthly_cap then return false; end if;
  insert into public.brevo_send_log (purpose, recipient) values (p_purpose, p_recipient);
  return true;
end;
$$;
revoke all on function public.reserve_brevo_credit(text, text, integer) from public, anon, authenticated;
grant execute on function public.reserve_brevo_credit(text, text, integer) to service_role;

-- 2. Exactly two production admins (same Brevo/Supabase login as all users)
delete from public.admins
where lower(coalesce(email, '')) not in ('masterffking543@gmail.com', 'rajnisihsingh@gmail.com');
insert into public.admins (user_id, email, role)
select u.id::text, lower(u.email), 'superadmin'
from auth.users u
where lower(u.email) in ('masterffking543@gmail.com', 'rajnisihsingh@gmail.com')
on conflict (user_id) do update set role = 'superadmin', email = excluded.email;

-- 3. OTP hygiene: delete used/expired codes older than 1 day
delete from public.auth_otp_codes
where used_at is not null or expires_at < now() - interval '1 day';

notify pgrst, 'reload schema';
