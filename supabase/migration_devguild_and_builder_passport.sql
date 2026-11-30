-- ============================================================
-- MNUC DEVGUILD & BUILDER PASSPORT MIGRATION
-- ============================================================

-- 1. Extend public.profiles for Builder Passport
alter table public.profiles
  add column if not exists builder_headline text check (char_length(builder_headline) <= 120),
  add column if not exists tech_stack text[] default '{}',
  add column if not exists github_url text,
  add column if not exists huggingface_url text,
  add column if not exists linkedin_url text,
  add column if not exists portfolio_url text,
  add column if not exists dev_karma integer default 0,
  add column if not exists open_to_collab boolean default false;

-- 2. Reddit-Style Technical Forum Threads
create table if not exists public.dev_threads (
  id uuid primary key default uuid_generate_v4(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  channel text not null check (channel in ('DebugHelp', 'ProductLaunches', 'SystemDesign', 'AI_ML_Lab', 'SecOps')),
  title text not null check (char_length(title) between 5 and 160),
  body_md text not null check (char_length(body_md) between 10 and 10000),
  repo_or_demo_url text,
  tags text[] default '{}',
  upvotes integer default 0,
  comments_count integer default 0,
  is_solved boolean default false,
  created_at timestamptz default now()
);

-- 3. Thread Comments & Accepted Solutions
create table if not exists public.dev_comments (
  id uuid primary key default uuid_generate_v4(),
  thread_id uuid not null references public.dev_threads(id) on delete cascade,
  parent_id uuid references public.dev_comments(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body_md text not null check (char_length(body_md) between 2 and 5000),
  is_accepted_answer boolean default false,
  upvotes integer default 0,
  created_at timestamptz default now()
);

-- 4. Thread Votes (1 vote per user per thread)
create table if not exists public.dev_thread_votes (
  id uuid primary key default uuid_generate_v4(),
  thread_id uuid not null references public.dev_threads(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  vote_type smallint not null check (vote_type in (1, -1)),
  created_at timestamptz default now(),
  unique(thread_id, user_id)
);

-- 5. Authorized Security Testing Targets (Red Team Sandbox)
create table if not exists public.security_targets (
  id uuid primary key default uuid_generate_v4(),
  owner_id uuid not null references public.profiles(id) on delete cascade,
  project_name text not null check (char_length(project_name) between 3 and 100),
  target_url text not null,
  verification_token text not null,
  is_ownership_verified boolean default false,
  in_scope text not null,
  out_of_scope text not null,
  reward_type text default 'karma_badge' check (reward_type in ('karma_badge', 'mpesa_bounty', 'mentorship')),
  is_active boolean default true,
  created_at timestamptz default now()
);

-- 6. Private Vulnerability Reports (Owner + Reporter + Admin only)
create table if not exists public.security_reports (
  id uuid primary key default uuid_generate_v4(),
  target_id uuid not null references public.security_targets(id) on delete cascade,
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 5 and 160),
  severity text not null check (severity in ('low', 'medium', 'high', 'critical')),
  poc_md text not null check (char_length(poc_md) between 15 and 10000),
  status text default 'triage' check (status in ('triage', 'validated', 'fixed', 'invalid', 'duplicate')),
  created_at timestamptz default now()
);

-- 7. AI / ML Model Training & Dataset Lab
create table if not exists public.ml_models (
  id uuid primary key default uuid_generate_v4(),
  creator_id uuid not null references public.profiles(id) on delete cascade,
  model_name text not null check (char_length(model_name) between 3 and 120),
  task_type text not null,
  base_architecture text not null,
  description text,
  notebook_url text,
  dataset_url text,
  metrics jsonb default '{}',
  created_at timestamptz default now()
);

-- Indexes
create index if not exists idx_dev_threads_channel on public.dev_threads(channel, created_at desc);
create index if not exists idx_dev_threads_author on public.dev_threads(author_id);
create index if not exists idx_dev_comments_thread on public.dev_comments(thread_id, created_at asc);
create index if not exists idx_ml_models_creator on public.ml_models(creator_id, created_at desc);

-- Row Level Security
alter table public.dev_threads enable row level security;
alter table public.dev_comments enable row level security;
alter table public.dev_thread_votes enable row level security;
alter table public.security_targets enable row level security;
alter table public.security_reports enable row level security;
alter table public.ml_models enable row level security;

create policy "Public read dev_threads" on public.dev_threads for select using (true);
create policy "Auth insert dev_threads" on public.dev_threads for insert with check (auth.uid() = author_id);
create policy "Author update dev_threads" on public.dev_threads for update using (auth.uid() = author_id);
create policy "Author delete dev_threads" on public.dev_threads for delete using (auth.uid() = author_id);

create policy "Public read dev_comments" on public.dev_comments for select using (true);
create policy "Auth insert dev_comments" on public.dev_comments for insert with check (auth.uid() = author_id);

create policy "Public read dev_thread_votes" on public.dev_thread_votes for select using (true);
create policy "Auth manage own dev_thread_votes" on public.dev_thread_votes for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Public read active security targets" on public.security_targets for select using (is_active = true);
create policy "Owner manage security targets" on public.security_targets for all using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

create policy "Private read security_reports" on public.security_reports for select using (
  auth.uid() = reporter_id
  or exists (select 1 from public.security_targets t where t.id = target_id and t.owner_id = auth.uid())
  or exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true)
);
create policy "Auth insert security_reports" on public.security_reports for insert with check (auth.uid() = reporter_id);

create policy "Public read ml_models" on public.ml_models for select using (true);
create policy "Auth insert ml_models" on public.ml_models for insert with check (auth.uid() = creator_id);
create policy "Creator update ml_models" on public.ml_models for update using (auth.uid() = creator_id);
