-- ============================================================
-- MNUC CAMPUS FEED (REDDIT + THREADS) & BUILDER PASSPORT
-- High-performance schema with denormalized counters,
-- cursor pagination indexes, and authenticated-only RLS.
-- ============================================================

-- 1. Extend public.profiles for Builder Passport (safe idempotent)
alter table public.profiles
  add column if not exists builder_headline text check (char_length(builder_headline) <= 120),
  add column if not exists tech_stack text[] default '{}',
  add column if not exists github_url text,
  add column if not exists huggingface_url text,
  add column if not exists linkedin_url text,
  add column if not exists portfolio_url text,
  add column if not exists dev_karma integer default 0,
  add column if not exists open_to_collab boolean default false;

-- 2. Joinable Communities (Students & Devs can create new ones)
create table if not exists public.communities (
  slug text primary key check (slug ~ '^[A-Za-z0-9_]{2,32}$'),
  name text not null check (char_length(name) between 2 and 48),
  description text not null check (char_length(description) between 5 and 240),
  category text not null default 'campus' check (category in ('campus', 'dev', 'academics')),
  created_by uuid references public.profiles(id) on delete set null,
  members_count integer not null default 0,
  posts_count integer not null default 0,
  created_at timestamptz not null default now()
);

-- 3. Community Memberships
create table if not exists public.community_members (
  community_slug text not null references public.communities(slug) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (community_slug, user_id)
);

-- 4. Unified Feed Posts (Threads + Reddit + Dev Flairs)
create table if not exists public.community_posts (
  id uuid primary key default uuid_generate_v4(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  community_slug text not null references public.communities(slug) on delete cascade,
  flair text not null default 'discussion' check (flair in ('discussion', 'inspect', 'team_up', 'security', 'career', 'meme')),
  title text check (title is null or char_length(title) between 2 and 160),
  body text not null check (char_length(body) between 1 and 5000),
  media_url text,
  link_url text,
  repo_url text,
  roles_needed text[] default '{}',
  likes_count integer not null default 0,
  comments_count integer not null default 0,
  is_deleted boolean not null default false,
  created_at timestamptz not null default now()
);

-- 5. Nested Comments (parent_id supports Reddit/Threads branching)
create table if not exists public.community_comments (
  id uuid primary key default uuid_generate_v4(),
  post_id uuid not null references public.community_posts(id) on delete cascade,
  parent_id uuid references public.community_comments(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  likes_count integer not null default 0,
  created_at timestamptz not null default now()
);

-- 6. Unified Likes (Posts & Comments)
create table if not exists public.community_likes (
  target_type text not null check (target_type in ('post', 'comment')),
  target_id uuid not null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (target_type, target_id, user_id)
);

-- 7. Post Bookmarks / Saved
create table if not exists public.community_bookmarks (
  post_id uuid not null references public.community_posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

-- ============================================================
-- PERFORMANCE INDEXES (Prevent DB Slowdown at Scale)
-- ============================================================
create index if not exists idx_cposts_feed
  on public.community_posts (created_at desc)
  where is_deleted = false;

create index if not exists idx_cposts_community_feed
  on public.community_posts (community_slug, created_at desc)
  where is_deleted = false;

create index if not exists idx_cposts_top
  on public.community_posts (likes_count desc, created_at desc)
  where is_deleted = false;

create index if not exists idx_cposts_author
  on public.community_posts (author_id, created_at desc)
  where is_deleted = false;

create index if not exists idx_ccomments_post
  on public.community_comments (post_id, created_at asc);

create index if not exists idx_cmembers_user
  on public.community_members (user_id);

-- ============================================================
-- DENORMALIZED COUNTER TRIGGERS (Zero COUNT(*) on Feed Load)
-- ============================================================
create or replace function public.trg_sync_community_members_count()
returns trigger as $$
begin
  if tg_op = 'INSERT' then
    update public.communities set members_count = members_count + 1 where slug = new.community_slug;
  elsif tg_op = 'DELETE' then
    update public.communities set members_count = greatest(0, members_count - 1) where slug = old.community_slug;
  end if;
  return null;
end;
$$ language plpgsql security definer;

drop trigger if exists trg_community_members_count on public.community_members;
create trigger trg_community_members_count
  after insert or delete on public.community_members
  for each row execute function public.trg_sync_community_members_count();

create or replace function public.trg_sync_community_posts_count()
returns trigger as $$
begin
  if tg_op = 'INSERT' then
    update public.communities set posts_count = posts_count + 1 where slug = new.community_slug;
  elsif tg_op = 'DELETE' then
    update public.communities set posts_count = greatest(0, posts_count - 1) where slug = old.community_slug;
  end if;
  return null;
end;
$$ language plpgsql security definer;

drop trigger if exists trg_community_posts_count on public.community_posts;
create trigger trg_community_posts_count
  after insert or delete on public.community_posts
  for each row execute function public.trg_sync_community_posts_count();

create or replace function public.trg_sync_comment_count()
returns trigger as $$
begin
  if tg_op = 'INSERT' then
    update public.community_posts set comments_count = comments_count + 1 where id = new.post_id;
  elsif tg_op = 'DELETE' then
    update public.community_posts set comments_count = greatest(0, comments_count - 1) where id = old.post_id;
  end if;
  return null;
end;
$$ language plpgsql security definer;

drop trigger if exists trg_community_comment_count on public.community_comments;
create trigger trg_community_comment_count
  after insert or delete on public.community_comments
  for each row execute function public.trg_sync_comment_count();

create or replace function public.trg_sync_like_count()
returns trigger as $$
declare
  delta integer := case when tg_op = 'INSERT' then 1 else -1 end;
  t_type text := coalesce(new.target_type, old.target_type);
  t_id uuid := coalesce(new.target_id, old.target_id);
begin
  if t_type = 'post' then
    update public.community_posts set likes_count = greatest(0, likes_count + delta) where id = t_id;
  elsif t_type = 'comment' then
    update public.community_comments set likes_count = greatest(0, likes_count + delta) where id = t_id;
  end if;
  return null;
end;
$$ language plpgsql security definer;

drop trigger if exists trg_community_like_count on public.community_likes;
create trigger trg_community_like_count
  after insert or delete on public.community_likes
  for each row execute function public.trg_sync_like_count();

-- ============================================================
-- ROW LEVEL SECURITY (AUTHENTICATED USERS ONLY)
-- ============================================================
alter table public.communities enable row level security;
alter table public.community_members enable row level security;
alter table public.community_posts enable row level security;
alter table public.community_comments enable row level security;
alter table public.community_likes enable row level security;
alter table public.community_bookmarks enable row level security;

create policy "Auth read communities" on public.communities
  for select using (auth.role() = 'authenticated');
create policy "Auth create communities" on public.communities
  for insert with check (auth.role() = 'authenticated' and auth.uid() = created_by);

create policy "Auth read memberships" on public.community_members
  for select using (auth.role() = 'authenticated');
create policy "Auth manage own membership" on public.community_members
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Auth read posts" on public.community_posts
  for select using (auth.role() = 'authenticated' and is_deleted = false);
create policy "Auth insert posts" on public.community_posts
  for insert with check (auth.uid() = author_id);
create policy "Author update posts" on public.community_posts
  for update using (auth.uid() = author_id);
create policy "Author or admin delete posts" on public.community_posts
  for delete using (
    auth.uid() = author_id
    or exists (select 1 from public.profiles where id = auth.uid() and is_admin = true)
  );

create policy "Auth read comments" on public.community_comments
  for select using (auth.role() = 'authenticated');
create policy "Auth insert comments" on public.community_comments
  for insert with check (auth.uid() = author_id);
create policy "Author delete comments" on public.community_comments
  for delete using (auth.uid() = author_id);

create policy "Auth read likes" on public.community_likes
  for select using (auth.role() = 'authenticated');
create policy "Auth manage own likes" on public.community_likes
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Auth manage own bookmarks" on public.community_bookmarks
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ============================================================
-- SEED DEFAULT STARTER COMMUNITIES
-- ============================================================
insert into public.communities (slug, name, description, category) values
  ('CampusLife', 'Campus Life', 'Daily Mutomo stories, campus photos, memes, and student conversations.', 'campus'),
  ('TechAndBuilds', 'Tech & Builds', 'Share screenshots, apps, AI experiments, and get help with code.', 'dev'),
  ('ProductInspect', 'Product Inspect', 'Drop your live website or repo for UX, architecture, and authorized security feedback.', 'dev'),
  ('TeamUp', 'Team Up', 'Find developers, designers, and business minds for capstones and hackathons.', 'dev'),
  ('CareerGrowth', 'Career & Growth', 'Internships, portfolio reviews, CV tips, and tech career discussions.', 'dev'),
  ('Academics', 'Academics & CATs', 'Unit discussions, study strategies, and revision groups.', 'academics'),
  ('HostelsAndMarket', 'Hostels & Market', 'Roommate matching, Mutomo rental reviews, and item shoutouts.', 'campus')
on conflict (slug) do nothing;
