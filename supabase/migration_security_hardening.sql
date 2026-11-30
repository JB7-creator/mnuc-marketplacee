-- ============================================================
-- MNUC MARKET — SECURITY HARDENING & DPA 2019 COMPLIANCE
-- ============================================================

-- 1. Prevent P0 Privilege Escalation on public.profiles
-- Blocks non-admin clients from modifying is_admin, is_verified,
-- is_banned, reputation_points, or dev_karma via Supabase JS client.
create or replace function public.prevent_profile_privilege_escalation()
returns trigger as $$
begin
  if current_setting('role', true) <> 'service_role'
     and auth.role() <> 'service_role'
     and not exists (
       select 1 from public.profiles
       where id = auth.uid() and is_admin = true
     ) then
    if new.is_admin is distinct from old.is_admin then
      raise exception 'Security Violation: Cannot alter administrative status.';
    end if;
    if new.is_verified is distinct from old.is_verified then
      raise exception 'Security Violation: Verification status can only be granted by administrators.';
    end if;
    if new.is_banned is distinct from old.is_banned then
      raise exception 'Security Violation: Ban status cannot be self-modified.';
    end if;
    if new.reputation_points is distinct from old.reputation_points then
      raise exception 'Security Violation: Reputation points are system-managed.';
    end if;
    if to_jsonb(new)->>'dev_karma' is distinct from to_jsonb(old)->>'dev_karma' then
      raise exception 'Security Violation: Dev karma is system-managed.';
    end if;
  end if;
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists trg_protect_profile_privileges on public.profiles;
create trigger trg_protect_profile_privileges
  before update on public.profiles
  for each row execute function public.prevent_profile_privilege_escalation();

-- 2. Kenya Data Protection Act (2019) PII Shield
-- Provide a public-safe directory view without raw email/phone for anon scraping
create or replace view public.student_directory as
select
  id,
  username,
  full_name,
  avatar_url,
  course,
  year_of_study,
  user_type,
  bio,
  is_verified,
  is_admin,
  reputation_points,
  listing_count,
  created_at
from public.profiles
where coalesce(is_banned, false) = false;

grant select on public.student_directory to anon, authenticated;
