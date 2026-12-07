-- ============================================================
-- MNUC MARKET — VAULT ECOSYSTEM V2, LECTURER TOOLS & FEED READ
-- ============================================================

-- 1. Extend exam_papers with structured taxonomy & lecturer curation
alter table public.exam_papers
  add column if not exists school text,
  add column if not exists programme text,
  add column if not exists year_of_study smallint check (year_of_study between 1 and 4),
  add column if not exists is_lecturer_verified boolean not null default false,
  add column if not exists verified_by uuid references public.profiles(id) on delete set null,
  add column if not exists verified_at timestamptz,
  add column if not exists is_pinned boolean not null default false,
  add column if not exists helpful_count integer not null default 0;

create index if not exists idx_exam_papers_school_year
  on public.exam_papers (school, year_of_study, is_approved)
  where is_approved = true;

-- 2. Real Helpfulness Voting on exam_papers
create table if not exists public.paper_votes (
  paper_id uuid not null references public.exam_papers(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  is_helpful boolean not null default true,
  created_at timestamptz not null default now(),
  primary key (paper_id, user_id)
);

alter table public.paper_votes enable row level security;
create policy "Anyone can read paper votes" on public.paper_votes for select using (true);
create policy "Auth users can vote on papers" on public.paper_votes
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create or replace function public.trg_sync_paper_helpful_count()
returns trigger as $$
declare
  pid uuid := coalesce(new.paper_id, old.paper_id);
begin
  update public.exam_papers
  set helpful_count = (
    select count(*)::integer from public.paper_votes
    where paper_id = pid and is_helpful = true
  )
  where id = pid;
  return null;
end;
$$ language plpgsql security definer;

drop trigger if exists trg_paper_helpful_count on public.paper_votes;
create trigger trg_paper_helpful_count
  after insert or update or delete on public.paper_votes
  for each row execute function public.trg_sync_paper_helpful_count();

-- 3. Student "My Revision Pack" Bookmarks
create table if not exists public.saved_papers (
  paper_id uuid not null references public.exam_papers(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (paper_id, user_id)
);

alter table public.saved_papers enable row level security;
create policy "Users manage own saved papers" on public.saved_papers
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 4. Safe Download Counter RPC (works under RLS)
create or replace function public.increment_paper_download(p_paper_id uuid)
returns void language sql security definer as $$
  update public.exam_papers
  set download_count = coalesce(download_count, 0) + 1
  where id = p_paper_id;
$$;
grant execute on function public.increment_paper_download(uuid) to anon, authenticated;

-- 5. Lecturer (staff) Auto-Approval & Endorsement RPC
create or replace function public.trg_auto_approve_staff_paper()
returns trigger as $$
begin
  if exists (
    select 1 from public.profiles
    where id = new.uploader_id
      and user_type = 'staff'
      and coalesce(is_verified, false) = true
  ) then
    new.is_approved := true;
    new.is_lecturer_verified := true;
    new.verified_by := new.uploader_id;
    new.verified_at := now();
  end if;
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists trg_staff_paper_auto_approve on public.exam_papers;
create trigger trg_staff_paper_auto_approve
  before insert on public.exam_papers
  for each row execute function public.trg_auto_approve_staff_paper();

create or replace function public.lecturer_verify_paper(p_paper_id uuid, p_pin boolean default false)
returns void language plpgsql security definer as $$
begin
  if not exists (
    select 1 from public.profiles
    where id = auth.uid()
      and ((user_type = 'staff' and coalesce(is_verified, false) = true) or is_admin = true)
  ) then
    raise exception 'Only verified lecturers or admins can endorse papers.';
  end if;

  update public.exam_papers
  set is_lecturer_verified = true,
      verified_by = auth.uid(),
      verified_at = now(),
      is_pinned = coalesce(p_pin, is_pinned)
  where id = p_paper_id;
end;
$$;
grant execute on function public.lecturer_verify_paper(uuid, boolean) to authenticated;

-- 6. Allow Guest Read-Only Browsing on Campus Feed (writes remain auth-only)
drop policy if exists "Auth read communities" on public.communities;
create policy "Public read communities" on public.communities
  for select using (true);

drop policy if exists "Auth read posts" on public.community_posts;
create policy "Public read posts" on public.community_posts
  for select using (is_deleted = false);

drop policy if exists "Auth read comments" on public.community_comments;
create policy "Public read comments" on public.community_comments
  for select using (true);
