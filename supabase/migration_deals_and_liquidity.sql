-- ============================================================
-- MNUC MARKET / JBEE ONLINE SHOP — DEALS & LIQUIDITY ENGINE MIGRATION
-- Run this in Supabase SQL Editor: https://supabase.com/dashboard/project/cyocqtxfmkdlrxtxdvyf/sql
-- ============================================================

-- 1. Ensure `deals` table exists and has all teaser + liquidity columns
create table if not exists public.deals (
  id uuid default gen_random_uuid() primary key,
  business_name text not null,
  deal_title text not null,
  category text not null default 'Food', -- Food, Drinks, Printing, Laundry, Barber, Salon, Fashion, Other
  deal_price numeric not null default 0,
  original_price numeric,
  description text,
  whatsapp text not null,
  distance_from_gate text default 'Near MNUC Gate',
  cover_image text,
  is_deal_of_day boolean default false,
  is_featured boolean default false,
  is_hot boolean default false,
  is_teaser boolean default false, -- true for locked / teaser deals in Coming Soon mode
  is_active boolean default true,
  daily_cap integer, -- e.g. first 20 students per day
  grab_count integer default 0,
  linked_product_id uuid references public.products(id) on delete set null,
  expires_at timestamptz default (now() + interval '7 days'),
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Ensure any existing `deals` table has all necessary columns
alter table public.deals add column if not exists is_teaser boolean default false;
alter table public.deals add column if not exists daily_cap integer;
alter table public.deals add column if not exists linked_product_id uuid references public.products(id) on delete set null;
alter table public.deals add column if not exists grab_count integer default 0;

-- 2. Business Partner Deal Submissions (Ingestion Queue from Local Juja Merchants)
create table if not exists public.deal_submissions (
  id uuid default gen_random_uuid() primary key,
  business_name text not null,
  category text not null default 'Food',
  location_landmark text not null,
  whatsapp text not null,
  deal_title text not null,
  deal_price numeric not null default 0,
  original_price numeric not null default 0,
  daily_cap text,
  notes text,
  image_url text,
  status text default 'pending', -- pending, approved, rejected
  admin_notes text,
  created_at timestamptz default now()
);

-- 3. VIP Drop Pass Subscribers (Student Waitlist for Launch FOMO)
create table if not exists public.deal_subscribers (
  id uuid default gen_random_uuid() primary key,
  phone_number text not null,
  full_name text,
  vip_pass_number text unique,
  source text default 'deals_teaser',
  created_at timestamptz default now()
);

-- 4. Global Engine / Mode Configuration
create table if not exists public.deals_config (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz default now()
);

-- Seed initial engine configuration (defaults to teaser / coming soon mode)
insert into public.deals_config (key, value)
values 
  ('engine_mode', '"teaser"'::jsonb), -- 'teaser' or 'live'
  ('launch_date', '"2026-10-10T10:00:00+03:00"'::jsonb),
  ('waitlist_seed_count', '384'::jsonb)
on conflict (key) do nothing;

-- 5. Row Level Security (RLS) Setup
alter table public.deals enable row level security;
alter table public.deal_submissions enable row level security;
alter table public.deal_subscribers enable row level security;
alter table public.deals_config enable row level security;

-- Drop previous policies to avoid collision
drop policy if exists "Deals are publicly readable" on public.deals;
drop policy if exists "Admins can insert deals" on public.deals;
drop policy if exists "Admins can update deals" on public.deals;
drop policy if exists "Admins can delete deals" on public.deals;

drop policy if exists "Anyone can submit a deal" on public.deal_submissions;
drop policy if exists "Admins can view submissions" on public.deal_submissions;
drop policy if exists "Admins can update submissions" on public.deal_submissions;
drop policy if exists "Admins can delete submissions" on public.deal_submissions;

drop policy if exists "Anyone can claim VIP pass" on public.deal_subscribers;
drop policy if exists "Admins can view subscribers" on public.deal_subscribers;

drop policy if exists "Anyone can read config" on public.deals_config;
drop policy if exists "Admins can update config" on public.deals_config;

-- Policies: Deals
create policy "Deals are publicly readable"
  on public.deals for select
  using (
    is_active = true
    or exists (
      select 1 from public.profiles
      where id = auth.uid() and is_admin = true
    )
  );

create policy "Admins can insert deals"
  on public.deals for insert
  with check (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and is_admin = true
    )
  );

create policy "Admins can update deals"
  on public.deals for update
  using (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and is_admin = true
    )
  );

create policy "Admins can delete deals"
  on public.deals for delete
  using (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and is_admin = true
    )
  );

-- Policies: Submissions
create policy "Anyone can submit a deal"
  on public.deal_submissions for insert
  with check (true);

create policy "Admins can view submissions"
  on public.deal_submissions for select
  using (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and is_admin = true
    )
  );

create policy "Admins can update submissions"
  on public.deal_submissions for update
  using (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and is_admin = true
    )
  );

create policy "Admins can delete submissions"
  on public.deal_submissions for delete
  using (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and is_admin = true
    )
  );

-- Policies: VIP Pass Subscribers
create policy "Anyone can claim VIP pass"
  on public.deal_subscribers for insert
  with check (true);

create policy "Admins can view subscribers"
  on public.deal_subscribers for select
  using (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and is_admin = true
    )
  );

-- Policies: Deals Config
create policy "Anyone can read config"
  on public.deals_config for select
  using (true);

create policy "Admins can update config"
  on public.deals_config for all
  using (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and is_admin = true
    )
  );

-- Grant appropriate permissions
grant usage on schema public to anon, authenticated;
grant select on public.deals to anon, authenticated;
grant insert, update, delete on public.deals to authenticated;
grant insert on public.deal_submissions to anon, authenticated;
grant select, update, delete on public.deal_submissions to authenticated;
grant insert on public.deal_subscribers to anon, authenticated;
grant select on public.deal_subscribers to authenticated;
grant select on public.deals_config to anon, authenticated;
grant all on public.deals_config to authenticated;
