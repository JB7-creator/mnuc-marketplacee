-- ============================================================
-- MNUC Marketplace — Migration
-- Run this in: Supabase Dashboard → SQL Editor → New Query
-- ============================================================

-- 1. Add user_type column to profiles (if it doesn't already exist)
-- Values: 'student' | 'staff' | 'external'
alter table public.profiles
  add column if not exists user_type text
    not null default 'student'
    check (user_type in ('student', 'staff', 'external'));

-- 2. Rewrite handle_new_user() to capture ALL signup metadata
--    (whatsapp_number, course, year_of_study, user_type, role, avatar_url,
--     and the user-chosen username from metadata — with collision fallback)
create or replace function public.handle_new_user()
returns trigger as $$
declare
  _meta         jsonb := new.raw_user_meta_data;
  base_username text;
  final_username text;
  chosen_username text;
  counter       integer := 0;
begin
  -- Prefer the username the user typed during signup; fall back to email prefix
  chosen_username := lower(regexp_replace(
    coalesce(
      nullif(trim(_meta->>'username'), ''),
      nullif(split_part(new.email, '@', 1), ''),
      new.id::text
    ),
    '[^a-z0-9_]', '', 'g'
  ));

  if char_length(coalesce(chosen_username, '')) < 3 then
    chosen_username := 'user' || substr(replace(new.id::text, '-', ''), 1, 8);
  end if;

  base_username  := chosen_username;
  final_username := chosen_username;

  loop
    begin
      insert into public.profiles (
        id,
        username,
        full_name,
        email,
        avatar_url,
        whatsapp_number,
        course,
        year_of_study,
        user_type,
        role,
        onboarding_done
      ) values (
        new.id,
        final_username,
        coalesce(
          nullif(trim(_meta->>'full_name'), ''),
          nullif(trim(_meta->>'name'), ''),
          split_part(coalesce(new.email, ''), '@', 1),
          final_username
        ),
        new.email,
        -- avatar: Google picture or custom upload URL from metadata
        coalesce(
          nullif(trim(_meta->>'avatar_url'), ''),
          nullif(trim(_meta->>'picture'), '')
        ),
        -- WhatsApp: normalize 07... → 2547..., already-254 stays, 7... → 2547...
        case
          when _meta->>'whatsapp_number' is null or trim(_meta->>'whatsapp_number') = '' then null
          when (_meta->>'whatsapp_number') like '0%' then
            '254' || substr(trim(_meta->>'whatsapp_number'), 2)
          when (_meta->>'whatsapp_number') like '254%' then
            trim(_meta->>'whatsapp_number')
          else
            '254' || trim(_meta->>'whatsapp_number')
        end,
        nullif(trim(_meta->>'course'), ''),
        nullif(trim(_meta->>'year_of_study'), ''),
        -- user_type: student | staff | external (default student)
        coalesce(
          case
            when trim(_meta->>'user_type') in ('student','staff','external')
            then trim(_meta->>'user_type')
          end,
          'student'
        ),
        -- role: buyer | seller | admin (default buyer)
        coalesce(
          case
            when trim(_meta->>'role') in ('buyer','seller','admin')
            then trim(_meta->>'role')::public.user_role
          end,
          'buyer'
        ),
        -- onboarding_done only if all the important fields were supplied at signup
        (
          coalesce(nullif(trim(_meta->>'whatsapp_number'), ''), '') <> ''
          and (
            coalesce(trim(_meta->>'user_type'), 'student') <> 'student'
            or (
              coalesce(nullif(trim(_meta->>'course'), ''), '') <> ''
              and coalesce(nullif(trim(_meta->>'year_of_study'), ''), '') <> ''
            )
          )
        )
      );
      exit;  -- success → break loop
    exception when unique_violation then
      counter        := counter + 1;
      final_username := base_username || counter::text;
    end;
  end loop;

  return new;
end;
$$ language plpgsql security definer set search_path = public, pg_temp;

-- Trigger already exists; no need to recreate (function is replaced in-place above).
-- If running on a fresh DB uncomment the block below:
-- create trigger on_auth_user_created
--   after insert on auth.users
--   for each row execute function public.handle_new_user();
