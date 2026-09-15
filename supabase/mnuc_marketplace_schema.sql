-- MNUC Marketplace Supabase schema
-- Run this file phase-by-phase in the Supabase SQL editor.
-- Each phase verifies itself before emitting its completion message.

-- ============================================================
-- PHASE 0 - CLEAN SLATE
-- ============================================================

drop trigger if exists on_auth_user_created on auth.users;

do $$
begin
  if to_regclass('public.listings') is not null then
    execute 'drop trigger if exists listings_search_update on public.listings';
    execute 'drop trigger if exists listings_updated_at on public.listings';
  end if;

  if to_regclass('public.exam_papers') is not null then
    execute 'drop trigger if exists papers_search_update on public.exam_papers';
  end if;

  if to_regclass('public.profiles') is not null then
    execute 'drop trigger if exists profiles_updated_at on public.profiles';
  end if;

  if to_regclass('storage.objects') is not null then
    execute 'drop policy if exists "Listing images are public" on storage.objects';
    execute 'drop policy if exists "Authenticated users can upload listing images" on storage.objects';
    execute 'drop policy if exists "Users can delete their own listing images" on storage.objects';
    execute 'drop policy if exists "Avatars are public" on storage.objects';
    execute 'drop policy if exists "Authenticated users can upload avatars" on storage.objects';
    execute 'drop policy if exists "Authenticated users can download exam papers" on storage.objects';
    execute 'drop policy if exists "Authenticated users can upload exam papers" on storage.objects';
  end if;
end;
$$;

drop function if exists public.handle_new_user() cascade;
drop function if exists public.increment_views(uuid) cascade;
drop function if exists public.increment_listing_views(uuid) cascade;
drop function if exists public.award_reputation(uuid, integer) cascade;
drop function if exists public.get_unread_count(uuid) cascade;
drop function if exists public.touch_updated_at() cascade;
drop function if exists public.update_listings_search_vector() cascade;
drop function if exists public.update_papers_search_vector() cascade;

drop table if exists public.announcements cascade;
drop table if exists public.broadcasts cascade;
drop table if exists public.notifications cascade;
drop table if exists public.saved_listings cascade;
drop table if exists public.payments cascade;
drop table if exists public.deal_of_day cascade;
drop table if exists public.reviews cascade;
drop table if exists public.messages cascade;
drop table if exists public.exam_papers cascade;
drop table if exists public.listings cascade;
drop table if exists public.reports cascade;
drop table if exists public.profiles cascade;

drop type if exists public.notif_type cascade;
drop type if exists public.payment_type cascade;
drop type if exists public.payment_status cascade;
drop type if exists public.paper_semester cascade;
drop type if exists public.listing_condition cascade;
drop type if exists public.listing_status cascade;
drop type if exists public.user_role cascade;

select 'PHASE 0 verification' as check_type,
       count(*)::text as remaining_public_tables
from pg_tables
where schemaname = 'public'
  and tablename in (
    'announcements', 'deal_of_day', 'exam_papers', 'listings',
    'messages', 'notifications', 'payments', 'profiles', 'reports',
    'reviews', 'saved_listings'
  );

select '✅ PHASE 0 COMPLETE — clean slate ready' as status;

-- ============================================================
-- PHASE 1 - EXTENSIONS & ENUMS
-- ============================================================

create extension if not exists "uuid-ossp";
create extension if not exists "pg_trgm";
create extension if not exists "unaccent";

create type public.user_role as enum ('buyer', 'seller', 'both');
create type public.listing_status as enum ('pending', 'active', 'sold', 'rejected', 'deleted');
create type public.listing_condition as enum ('new', 'used', 'exchange');
create type public.paper_semester as enum ('1', '2', 'supp', 'CAT1', 'CAT2', 'Notes');
create type public.payment_status as enum ('pending', 'completed', 'failed');
create type public.payment_type as enum ('listing_fee', 'promotion', 'paper_download', 'banner');
create type public.notif_type as enum (
  'listing_approved',
  'listing_rejected',
  'message',
  'paper_approved',
  'paper_rejected',
  'deal',
  'system'
);

select typname
from pg_type
where typnamespace = 'public'::regnamespace
  and typname in (
    'user_role',
    'listing_status',
    'listing_condition',
    'paper_semester',
    'payment_status',
    'payment_type',
    'notif_type'
  )
order by typname;

do $$
declare
  enum_count integer;
begin
  select count(*) into enum_count
  from pg_type
  where typnamespace = 'public'::regnamespace
    and typname in (
      'user_role',
      'listing_status',
      'listing_condition',
      'paper_semester',
      'payment_status',
      'payment_type',
      'notif_type'
    );

  if enum_count <> 7 then
    raise exception 'PHASE 1 verification failed: expected 7 enums, found %', enum_count;
  end if;
end;
$$;

select '✅ PHASE 1 COMPLETE — 7 enums created' as status;

-- ============================================================
-- PHASE 2 - CORE TABLES
-- ============================================================

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  full_name text,
  email text,
  avatar_url text,
  role public.user_role default 'buyer',
  bio text check (char_length(bio) <= 200),
  whatsapp_number text,
  course text,
  year_of_study text,
  interests text[] default '{}',
  is_verified boolean default false,
  is_admin boolean default false,
  is_banned boolean default false,
  onboarding_done boolean default false,
  reputation_points integer default 0,
  listing_count integer default 0,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

comment on table public.profiles is
  'Extended user profiles linked to Supabase auth.users';

select 'profiles' as table_name, to_regclass('public.profiles') is not null as exists;

create table public.listings (
  id uuid primary key default uuid_generate_v4(),
  seller_id uuid not null references public.profiles(id) on delete cascade,
  seller_name text not null,
  seller_phone text,
  title text not null check (char_length(title) between 3 and 120),
  description text check (char_length(description) <= 2000),
  price numeric(10,2) not null check (price >= 0),
  price_type text default 'item'
    check (price_type in ('item','piece','month','semester','service','negotiable')),
  category text not null
    check (category in ('electronics','books','clothes','food','services','beddings','rentals','beauty','entertainment','other')),
  condition public.listing_condition,
  images text[] default '{}',
  status public.listing_status default 'active',
  is_promoted boolean default false,
  promoted_until timestamptz,
  views integer default 0,
  contact_clicks integer default 0,
  whatsapp_share_count integer default 0,
  search_vector tsvector,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

comment on table public.listings is
  'Marketplace listings posted by sellers';

select 'listings' as table_name, to_regclass('public.listings') is not null as exists;

create table public.exam_papers (
  id uuid primary key default uuid_generate_v4(),
  uploader_id uuid references public.profiles(id) on delete set null,
  uploader_name text,
  title text not null,
  course_code text not null,
  course_name text,
  unit_code text,
  unit_name text,
  programme_code text default 'GENERAL',
  material_type text default 'exam_paper' check (material_type in ('exam_paper', 'cat', 'marking_scheme', 'lecture_notes', 'revision_kit')),
  assessment_type text default 'main' check (assessment_type in ('main', 'cat_1', 'cat_2', 'supp', 'special')),
  has_solution boolean default false,
  institution text default 'MNUC' check (institution in ('MNUC','KU','Other')),
  year integer not null check (year between 2000 and 2030),
  semester public.paper_semester not null,
  file_url text not null,
  file_size_kb integer,
  thumbnail_url text,
  is_free boolean default true,
  price numeric(5,2) default 0 check (price >= 0),
  download_count integer default 0,
  is_approved boolean default false,
  rejection_reason text,
  points_awarded integer default 0,
  search_vector tsvector,
  created_at timestamptz default now()
);

comment on table public.exam_papers is
  'Academic resource vault - past papers and study materials';

select 'exam_papers' as table_name, to_regclass('public.exam_papers') is not null as exists;

create table public.messages (
  id uuid primary key default uuid_generate_v4(),
  listing_id uuid references public.listings(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  receiver_id uuid not null references public.profiles(id) on delete cascade,
  content text not null check (char_length(content) between 1 and 2000),
  is_read boolean default false,
  created_at timestamptz default now()
);

comment on table public.messages is
  'Direct messages between buyers and sellers about listings';

select 'messages' as table_name, to_regclass('public.messages') is not null as exists;

create table public.reviews (
  id uuid primary key default uuid_generate_v4(),
  reviewer_id uuid not null references public.profiles(id) on delete cascade,
  reviewed_id uuid not null references public.profiles(id) on delete cascade,
  listing_id uuid references public.listings(id) on delete set null,
  rating integer not null check (rating between 1 and 5),
  comment text check (char_length(comment) <= 500),
  created_at timestamptz default now(),
  unique(reviewer_id, listing_id)
);

comment on table public.reviews is
  'Seller ratings and reviews from buyers';

select 'reviews' as table_name, to_regclass('public.reviews') is not null as exists;

create table public.deal_of_day (
  id uuid primary key default uuid_generate_v4(),
  listing_id uuid not null references public.listings(id) on delete cascade,
  active_date date not null default current_date,
  set_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz default now(),
  unique(active_date)
);

comment on table public.deal_of_day is
  'Admin-curated daily featured listing with countdown';

select 'deal_of_day' as table_name, to_regclass('public.deal_of_day') is not null as exists;

create table public.saved_listings (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  listing_id uuid not null references public.listings(id) on delete cascade,
  created_at timestamptz default now(),
  unique(user_id, listing_id)
);

comment on table public.saved_listings is
  'User wishlist / saved listings';

select 'saved_listings' as table_name, to_regclass('public.saved_listings') is not null as exists;

create table public.payments (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references public.profiles(id) on delete set null,
  listing_id uuid references public.listings(id) on delete set null,
  paper_id uuid references public.exam_papers(id) on delete set null,
  amount numeric(10,2) not null check (amount > 0),
  type public.payment_type not null,
  phone text,
  mpesa_ref text,
  status public.payment_status default 'pending',
  metadata jsonb default '{}',
  created_at timestamptz default now()
);

comment on table public.payments is
  'M-Pesa and platform payment records';

select 'payments' as table_name, to_regclass('public.payments') is not null as exists;

create table public.notifications (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type public.notif_type not null,
  title text not null,
  body text,
  link text,
  is_read boolean default false,
  metadata jsonb default '{}',
  created_at timestamptz default now()
);

comment on table public.notifications is
  'In-app notification feed per user';

select 'notifications' as table_name, to_regclass('public.notifications') is not null as exists;

create table public.announcements (
  id uuid primary key default uuid_generate_v4(),
  title text not null,
  body text not null,
  type text default 'info' check (type in ('info','warning','celebration','deal')),
  is_active boolean default true,
  expires_at timestamptz,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz default now()
);

comment on table public.announcements is
  'Site-wide announcements shown to all users';

select 'announcements' as table_name, to_regclass('public.announcements') is not null as exists;

create table public.reports (
  id uuid primary key default uuid_generate_v4(),
  listing_id uuid references public.listings(id) on delete cascade,
  paper_id uuid references public.exam_papers(id) on delete cascade,
  reported_by uuid not null references public.profiles(id) on delete cascade,
  reason text not null,
  status text default 'pending' check (status in ('pending','reviewed','dismissed')),
  created_at timestamptz default now()
);

comment on table public.reports is
  'User-submitted reports on listings and papers';

select 'reports' as table_name, to_regclass('public.reports') is not null as exists;

select tablename
from pg_tables
where schemaname = 'public'
  and tablename in (
    'announcements',
    'deal_of_day',
    'exam_papers',
    'listings',
    'messages',
    'notifications',
    'payments',
    'profiles',
    'reports',
    'reviews',
    'saved_listings'
  )
order by tablename;

do $$
declare
  table_count integer;
begin
  select count(*) into table_count
  from pg_tables
  where schemaname = 'public'
    and tablename in (
      'announcements',
      'deal_of_day',
      'exam_papers',
      'listings',
      'messages',
      'notifications',
      'payments',
      'profiles',
      'reports',
      'reviews',
      'saved_listings'
    );

  if table_count <> 11 then
    raise exception 'PHASE 2 verification failed: expected 11 tables, found %', table_count;
  end if;
end;
$$;

select '✅ PHASE 2 COMPLETE — 11 tables created' as status;

-- ============================================================
-- PHASE 3 - INDEXES FOR PERFORMANCE
-- ============================================================

create index if not exists idx_listings_status on public.listings(status);
create index if not exists idx_listings_category on public.listings(category);
create index if not exists idx_listings_seller on public.listings(seller_id);
create index if not exists idx_listings_promoted on public.listings(is_promoted) where is_promoted = true;
create index if not exists idx_listings_created on public.listings(created_at desc);
create index if not exists idx_listings_price on public.listings(price);
create index if not exists idx_listings_search on public.listings using gin(search_vector);

create index if not exists idx_papers_course_code on public.exam_papers(course_code);
create index if not exists idx_papers_institution on public.exam_papers(institution);
create index if not exists idx_papers_year on public.exam_papers(year desc);
create index if not exists idx_papers_approved on public.exam_papers(is_approved) where is_approved = true;
create index if not exists idx_papers_search on public.exam_papers using gin(search_vector);

create index if not exists idx_messages_listing on public.messages(listing_id);
create index if not exists idx_messages_sender on public.messages(sender_id);
create index if not exists idx_messages_receiver on public.messages(receiver_id);
create index if not exists idx_messages_unread on public.messages(receiver_id, is_read) where is_read = false;

create index if not exists idx_notifs_user_unread on public.notifications(user_id, is_read) where is_read = false;
create index if not exists idx_saved_user on public.saved_listings(user_id);
create index if not exists idx_reviews_reviewed on public.reviews(reviewed_id);
create index if not exists idx_deal_date on public.deal_of_day(active_date desc);

create index if not exists idx_listings_title_trgm on public.listings using gin(title gin_trgm_ops);
create index if not exists idx_papers_title_trgm on public.exam_papers using gin(title gin_trgm_ops);
create index if not exists idx_papers_code_trgm on public.exam_papers using gin(course_code gin_trgm_ops);

select indexname
from pg_indexes
where schemaname = 'public'
  and indexname in (
    'idx_listings_status',
    'idx_listings_category',
    'idx_listings_seller',
    'idx_listings_promoted',
    'idx_listings_created',
    'idx_listings_price',
    'idx_listings_search',
    'idx_papers_course_code',
    'idx_papers_institution',
    'idx_papers_year',
    'idx_papers_approved',
    'idx_papers_search',
    'idx_messages_listing',
    'idx_messages_sender',
    'idx_messages_receiver',
    'idx_messages_unread',
    'idx_notifs_user_unread',
    'idx_saved_user',
    'idx_reviews_reviewed',
    'idx_deal_date',
    'idx_listings_title_trgm',
    'idx_papers_title_trgm',
    'idx_papers_code_trgm'
  )
order by indexname;

do $$
declare
  index_count integer;
begin
  select count(*) into index_count
  from pg_indexes
  where schemaname = 'public'
    and indexname in (
      'idx_listings_status',
      'idx_listings_category',
      'idx_listings_seller',
      'idx_listings_promoted',
      'idx_listings_created',
      'idx_listings_price',
      'idx_listings_search',
      'idx_papers_course_code',
      'idx_papers_institution',
      'idx_papers_year',
      'idx_papers_approved',
      'idx_papers_search',
      'idx_messages_listing',
      'idx_messages_sender',
      'idx_messages_receiver',
      'idx_messages_unread',
      'idx_notifs_user_unread',
      'idx_saved_user',
      'idx_reviews_reviewed',
      'idx_deal_date',
      'idx_listings_title_trgm',
      'idx_papers_title_trgm',
      'idx_papers_code_trgm'
    );

  if index_count <> 23 then
    raise exception 'PHASE 3 verification failed: expected 23 named indexes, found %', index_count;
  end if;
end;
$$;

select '✅ PHASE 3 COMPLETE — 23 indexes created' as status;

-- ============================================================
-- PHASE 4 - FULL TEXT SEARCH SETUP
-- ============================================================

create or replace function public.update_listings_search_vector()
returns trigger as $$
begin
  new.search_vector :=
    setweight(to_tsvector('english', coalesce(new.title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(new.description, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(new.category, '')), 'C');
  return new;
end;
$$ language plpgsql;

create trigger listings_search_update
  before insert or update of title, description, category
  on public.listings
  for each row execute function public.update_listings_search_vector();

create or replace function public.update_papers_search_vector()
returns trigger as $$
begin
  if new.unit_code is null or new.unit_code = '' then
    new.unit_code := upper(trim(new.course_code));
  end if;
  if new.unit_name is null or new.unit_name = '' then
    new.unit_name := new.course_name;
  end if;

  new.search_vector :=
    setweight(to_tsvector('english', coalesce(new.unit_code, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(new.unit_name, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(new.title, '')), 'B') ||
    setweight(to_tsvector('english', coalesce(new.material_type, '')), 'C') ||
    setweight(to_tsvector('english', coalesce(new.programme_code, '')), 'C') ||
    setweight(to_tsvector('english', coalesce(new.institution, '')), 'C');
  return new;
end;
$$ language plpgsql;

create trigger papers_search_update
  before insert or update of title, course_code, course_name, unit_code, unit_name, material_type
  on public.exam_papers
  for each row execute function public.update_papers_search_vector();

select trigger_name, event_object_table
from information_schema.triggers
where event_object_schema = 'public'
  and trigger_name in ('listings_search_update', 'papers_search_update')
order by trigger_name;

do $$
declare
  trigger_count integer;
begin
  select count(*) into trigger_count
  from information_schema.triggers
  where event_object_schema = 'public'
    and trigger_name in ('listings_search_update', 'papers_search_update');

  if trigger_count <> 2 then
    raise exception 'PHASE 4 verification failed: expected 2 search triggers, found %', trigger_count;
  end if;
end;
$$;

select '✅ PHASE 4 COMPLETE — full text search triggers created' as status;

-- ============================================================
-- PHASE 5 - UTILITY FUNCTIONS
-- ============================================================

create or replace function public.touch_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger listings_updated_at
  before update on public.listings
  for each row execute function public.touch_updated_at();

create trigger profiles_updated_at
  before update on public.profiles
  for each row execute function public.touch_updated_at();

create or replace function public.increment_listing_views(p_listing_id uuid)
returns void as $$
  update public.listings
  set views = views + 1
  where id = p_listing_id
    and status = 'active';
$$ language sql security definer set search_path = public, pg_temp;

create or replace function public.award_reputation(target_user_id uuid, points integer)
returns void as $$
  update public.profiles
  set reputation_points = reputation_points + points
  where id = target_user_id;
$$ language sql security definer set search_path = public, pg_temp;

create or replace function public.get_unread_count(target_user_id uuid)
returns bigint as $$
  select count(*)
  from public.messages
  where receiver_id = target_user_id
    and is_read = false
    and (
      auth.uid() = target_user_id
      or exists (
        select 1
        from public.profiles
        where id = auth.uid()
          and is_admin = true
      )
    );
$$ language sql security definer stable set search_path = public, pg_temp;

create or replace function public.handle_new_user()
returns trigger as $$
declare
  base_username text;
  final_username text;
  counter integer := 0;
begin
  base_username := lower(
    regexp_replace(coalesce(split_part(new.email, '@', 1), new.id::text), '[^a-z0-9]', '', 'g')
  );

  if char_length(coalesce(base_username, '')) < 3 then
    base_username := 'user' || substr(replace(new.id::text, '-', ''), 1, 8);
  end if;

  final_username := base_username;

  loop
    begin
      insert into public.profiles (
        id,
        username,
        full_name,
        email,
        role,
        onboarding_done
      ) values (
        new.id,
        final_username,
        coalesce(
          new.raw_user_meta_data->>'full_name',
          new.raw_user_meta_data->>'name',
          split_part(coalesce(new.email, ''), '@', 1),
          final_username
        ),
        new.email,
        'buyer',
        false
      );
      exit;
    exception when unique_violation then
      counter := counter + 1;
      final_username := base_username || counter::text;
    end;
  end loop;

  return new;
end;
$$ language plpgsql security definer set search_path = public, pg_temp;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

revoke all on function public.award_reputation(uuid, integer) from public, anon, authenticated;
grant execute on function public.award_reputation(uuid, integer) to service_role;

grant execute on function public.increment_listing_views(uuid) to anon, authenticated, service_role;
grant execute on function public.get_unread_count(uuid) to authenticated, service_role;

select trigger_name, event_manipulation, event_object_schema, event_object_table
from information_schema.triggers
where trigger_name in (
  'listings_updated_at',
  'profiles_updated_at',
  'on_auth_user_created'
)
order by trigger_name;

do $$
declare
  function_count integer;
  trigger_count integer;
begin
  select count(*) into function_count
  from pg_proc p
  join pg_namespace n on p.pronamespace = n.oid
  where n.nspname = 'public'
    and p.proname in (
      'update_listings_search_vector',
      'update_papers_search_vector',
      'touch_updated_at',
      'increment_listing_views',
      'award_reputation',
      'get_unread_count',
      'handle_new_user'
    );

  select count(*) into trigger_count
  from information_schema.triggers
  where trigger_name in (
    'listings_updated_at',
    'profiles_updated_at',
    'on_auth_user_created'
  );

  if function_count <> 7 then
    raise exception 'PHASE 5 verification failed: expected 7 public functions total, found %', function_count;
  end if;

  if trigger_count <> 3 then
    raise exception 'PHASE 5 verification failed: expected 3 utility/auth triggers, found %', trigger_count;
  end if;
end;
$$;

select '✅ PHASE 5 COMPLETE — 7 functions total + 3 utility/auth triggers created' as status;

-- ============================================================
-- PHASE 6 - ROW LEVEL SECURITY
-- ============================================================

alter table public.profiles enable row level security;
alter table public.listings enable row level security;
alter table public.exam_papers enable row level security;
alter table public.messages enable row level security;
alter table public.reviews enable row level security;
alter table public.deal_of_day enable row level security;
alter table public.saved_listings enable row level security;
alter table public.payments enable row level security;
alter table public.notifications enable row level security;
alter table public.announcements enable row level security;
alter table public.reports enable row level security;

create policy "Profiles are publicly readable"
  on public.profiles for select using (true);

create policy "Users can insert their own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

create policy "Users can update their own profile"
  on public.profiles for update
  using (auth.uid() = id);

create policy "Admins can update any profile"
  on public.profiles for update
  using (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and is_admin = true
    )
  );

create policy "Active listings are publicly readable"
  on public.listings for select
  using (
    status = 'active'
    or seller_id = auth.uid()
    or exists (select 1 from public.profiles where id = auth.uid() and is_admin = true)
  );

create policy "Authenticated users can create listings"
  on public.listings for insert
  with check (auth.uid() = seller_id and auth.role() = 'authenticated');

create policy "Sellers can update their own listings"
  on public.listings for update
  using (auth.uid() = seller_id);

create policy "Admins can update any listing"
  on public.listings for update
  using (
    exists (select 1 from public.profiles where id = auth.uid() and is_admin = true)
  );

create policy "Sellers can delete their own listings"
  on public.listings for delete
  using (auth.uid() = seller_id);

create policy "Approved papers are publicly readable"
  on public.exam_papers for select
  using (
    is_approved = true
    or uploader_id = auth.uid()
    or exists (select 1 from public.profiles where id = auth.uid() and is_admin = true)
  );

create policy "Authenticated users can upload papers"
  on public.exam_papers for insert
  with check (auth.uid() = uploader_id and auth.role() = 'authenticated');

create policy "Uploaders can update their own papers"
  on public.exam_papers for update
  using (auth.uid() = uploader_id);

create policy "Admins can update any paper"
  on public.exam_papers for update
  using (
    exists (select 1 from public.profiles where id = auth.uid() and is_admin = true)
  );

create policy "Users can read their own messages"
  on public.messages for select
  using (auth.uid() = sender_id or auth.uid() = receiver_id);

create policy "Authenticated users can send messages"
  on public.messages for insert
  with check (auth.uid() = sender_id and auth.role() = 'authenticated');

create policy "Receivers can mark messages as read"
  on public.messages for update
  using (auth.uid() = receiver_id);

create policy "Reviews are publicly readable"
  on public.reviews for select using (true);

create policy "Authenticated users can write reviews"
  on public.reviews for insert
  with check (auth.uid() = reviewer_id and auth.role() = 'authenticated');

create policy "Reviewers can update their own reviews"
  on public.reviews for update
  using (auth.uid() = reviewer_id);

create policy "Deal of the day is publicly readable"
  on public.deal_of_day for select using (true);

create policy "Only admins can set deal of the day"
  on public.deal_of_day for all
  using (
    exists (select 1 from public.profiles where id = auth.uid() and is_admin = true)
  );

create policy "Users can read their own saved listings"
  on public.saved_listings for select
  using (auth.uid() = user_id);

create policy "Users can save listings"
  on public.saved_listings for insert
  with check (auth.uid() = user_id and auth.role() = 'authenticated');

create policy "Users can unsave listings"
  on public.saved_listings for delete
  using (auth.uid() = user_id);

create policy "Users can see their own payments"
  on public.payments for select
  using (
    auth.uid() = user_id
    or exists (select 1 from public.profiles where id = auth.uid() and is_admin = true)
  );

create policy "Authenticated users can create payment records"
  on public.payments for insert
  with check (auth.uid() = user_id and auth.role() = 'authenticated');

create policy "Users can see their own notifications"
  on public.notifications for select
  using (auth.uid() = user_id);

create policy "Users can mark their notifications read"
  on public.notifications for update
  using (auth.uid() = user_id);

create policy "System can insert notifications"
  on public.notifications for insert
  with check (auth.role() = 'service_role');

create policy "Announcements are publicly readable"
  on public.announcements for select using (true);

create policy "Only admins can manage announcements"
  on public.announcements for all
  using (
    exists (select 1 from public.profiles where id = auth.uid() and is_admin = true)
  );

create policy "Users can submit reports"
  on public.reports for insert
  with check (auth.uid() = reported_by and auth.role() = 'authenticated');

create policy "Only admins can view reports"
  on public.reports for select
  using (
    exists (select 1 from public.profiles where id = auth.uid() and is_admin = true)
  );

create policy "Only admins can update reports"
  on public.reports for update
  using (
    exists (select 1 from public.profiles where id = auth.uid() and is_admin = true)
  );

grant usage on schema public to anon, authenticated, service_role;

grant select on
  public.profiles,
  public.listings,
  public.exam_papers,
  public.messages,
  public.reviews,
  public.deal_of_day,
  public.saved_listings,
  public.payments,
  public.notifications,
  public.announcements,
  public.reports
to anon, authenticated;

grant insert (
  id,
  username,
  full_name,
  email,
  avatar_url,
  role,
  bio,
  whatsapp_number,
  course,
  year_of_study,
  interests,
  onboarding_done
) on public.profiles to authenticated;

grant update (
  username,
  full_name,
  avatar_url,
  role,
  bio,
  whatsapp_number,
  course,
  year_of_study,
  interests,
  onboarding_done
) on public.profiles to authenticated;

grant insert, update, delete on
  public.listings,
  public.exam_papers,
  public.messages,
  public.reviews,
  public.deal_of_day,
  public.saved_listings,
  public.payments,
  public.notifications,
  public.announcements,
  public.reports
to authenticated;

grant all on
  public.profiles,
  public.listings,
  public.exam_papers,
  public.messages,
  public.reviews,
  public.deal_of_day,
  public.saved_listings,
  public.payments,
  public.notifications,
  public.announcements,
  public.reports
to service_role;

select tablename, rowsecurity
from pg_tables
where schemaname = 'public'
  and tablename in (
    'announcements',
    'deal_of_day',
    'exam_papers',
    'listings',
    'messages',
    'notifications',
    'payments',
    'profiles',
    'reports',
    'reviews',
    'saved_listings'
  )
order by tablename;

do $$
declare
  rls_count integer;
  policy_count integer;
begin
  select count(*) into rls_count
  from pg_tables
  where schemaname = 'public'
    and rowsecurity = true
    and tablename in (
      'announcements',
      'deal_of_day',
      'exam_papers',
      'listings',
      'messages',
      'notifications',
      'payments',
      'profiles',
      'reports',
      'reviews',
      'saved_listings'
    );

  select count(*) into policy_count
  from pg_policies
  where schemaname = 'public'
    and tablename in (
      'announcements',
      'deal_of_day',
      'exam_papers',
      'listings',
      'messages',
      'notifications',
      'payments',
      'profiles',
      'reports',
      'reviews',
      'saved_listings'
    );

  if rls_count <> 11 then
    raise exception 'PHASE 6 verification failed: expected RLS on 11 tables, found %', rls_count;
  end if;

  if policy_count <> 34 then
    raise exception 'PHASE 6 verification failed: expected 34 public-table policies, found %', policy_count;
  end if;
end;
$$;

select '✅ PHASE 6 COMPLETE — RLS enabled + all policies created' as status;

-- ============================================================
-- PHASE 7 - STORAGE BUCKETS
-- ============================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('listing-images', 'listing-images', true, 5242880, array['image/jpeg','image/png','image/webp','image/gif']),
  ('exam-papers', 'exam-papers', false, 10485760, array['application/pdf']),
  ('avatars', 'avatars', true, 2097152, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update
set name = excluded.name,
    public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy "Listing images are public"
  on storage.objects for select
  using (bucket_id = 'listing-images');

create policy "Authenticated users can upload listing images"
  on storage.objects for insert
  with check (
    bucket_id = 'listing-images'
    and auth.role() = 'authenticated'
  );

create policy "Users can delete their own listing images"
  on storage.objects for delete
  using (
    bucket_id = 'listing-images'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "Avatars are public"
  on storage.objects for select
  using (bucket_id = 'avatars');

create policy "Authenticated users can upload avatars"
  on storage.objects for insert
  with check (
    bucket_id = 'avatars'
    and auth.role() = 'authenticated'
  );

create policy "Authenticated users can download exam papers"
  on storage.objects for select
  using (
    bucket_id = 'exam-papers'
    and auth.role() = 'authenticated'
  );

create policy "Authenticated users can upload exam papers"
  on storage.objects for insert
  with check (
    bucket_id = 'exam-papers'
    and auth.role() = 'authenticated'
  );

select id, public, file_size_limit, allowed_mime_types
from storage.buckets
where id in ('listing-images', 'exam-papers', 'avatars')
order by id;

do $$
declare
  bucket_count integer;
  storage_policy_count integer;
begin
  select count(*) into bucket_count
  from storage.buckets
  where id in ('listing-images', 'exam-papers', 'avatars');

  select count(*) into storage_policy_count
  from pg_policies
  where schemaname = 'storage'
    and tablename = 'objects'
    and policyname in (
      'Listing images are public',
      'Authenticated users can upload listing images',
      'Users can delete their own listing images',
      'Avatars are public',
      'Authenticated users can upload avatars',
      'Authenticated users can download exam papers',
      'Authenticated users can upload exam papers'
    );

  if bucket_count <> 3 then
    raise exception 'PHASE 7 verification failed: expected 3 storage buckets, found %', bucket_count;
  end if;

  if storage_policy_count <> 7 then
    raise exception 'PHASE 7 verification failed: expected 7 storage policies, found %', storage_policy_count;
  end if;
end;
$$;

select '✅ PHASE 7 COMPLETE — 3 storage buckets + policies created' as status;

-- ============================================================
-- PHASE 8 - SEED DATA
-- ============================================================

update public.profiles
set is_admin = true,
    is_verified = true,
    role = 'both'
where email = 'billyelcie7@gmail.com';

insert into public.exam_papers (
  uploader_id,
  uploader_name,
  title,
  course_code,
  course_name,
  institution,
  year,
  semester,
  file_url,
  is_free,
  is_approved,
  download_count
)
values
  (
    null,
    'Admin',
    'Introduction to Computing Final Exam',
    'ICT 101',
    'Introduction to Computing',
    'MNUC',
    2023,
    '1',
    'https://placeholder.pdf',
    true,
    true,
    42
  ),
  (
    null,
    'Admin',
    'Business Mathematics CAT 1',
    'BMA 111',
    'Business Mathematics',
    'MNUC',
    2023,
    'CAT1',
    'https://placeholder.pdf',
    true,
    true,
    38
  ),
  (
    null,
    'Admin',
    'Communication Skills Final',
    'COM 101',
    'Communication Skills',
    'KU',
    2022,
    '2',
    'https://placeholder.pdf',
    true,
    true,
    67
  );

insert into public.announcements (title, body, type, is_active)
values (
  '🎉 Welcome to MNUC Market!',
  'The first campus marketplace built for MNUC students. Buy, sell, and access past papers — all in one place.',
  'celebration',
  true
);

select 'admin_profile' as check_type,
       coalesce(max(email), 'not_found') as email,
       coalesce(bool_or(is_admin and is_verified and role = 'both'), false)::text as flagged
from public.profiles
where email = 'billyelcie7@gmail.com';

select 'seed_exam_papers' as check_type,
       count(*)::text as result
from public.exam_papers
where uploader_name = 'Admin'
  and file_url = 'https://placeholder.pdf';

select 'seed_announcements' as check_type,
       count(*)::text as result
from public.announcements
where title = '🎉 Welcome to MNUC Market!';

select '✅ PHASE 8 COMPLETE — seed data inserted' as status;

-- ============================================================
-- PHASE 9 - FINAL VERIFICATION
-- ============================================================

select 'Tables' as check_type, count(*)::text as result
from pg_tables
where schemaname = 'public'
  and tablename in (
    'announcements',
    'deal_of_day',
    'exam_papers',
    'listings',
    'messages',
    'notifications',
    'payments',
    'profiles',
    'reports',
    'reviews',
    'saved_listings'
  )

union all

select 'Indexes', count(*)::text
from pg_indexes
where schemaname = 'public'

union all

select 'Functions', count(*)::text
from pg_proc p
join pg_namespace n on p.pronamespace = n.oid
where n.nspname = 'public'

union all

select 'Triggers', count(*)::text
from pg_trigger t
join pg_class c on t.tgrelid = c.oid
join pg_namespace n on c.relnamespace = n.oid
where (n.nspname = 'public' or n.nspname = 'auth')
  and not t.tgisinternal

union all

select 'RLS Enabled', count(*)::text
from pg_tables
where schemaname = 'public'
  and rowsecurity = true
  and tablename in (
    'announcements',
    'deal_of_day',
    'exam_papers',
    'listings',
    'messages',
    'notifications',
    'payments',
    'profiles',
    'reports',
    'reviews',
    'saved_listings'
  )

union all

select 'RLS Policies', count(*)::text
from pg_policies
where (schemaname = 'public' and tablename in (
    'announcements',
    'deal_of_day',
    'exam_papers',
    'listings',
    'messages',
    'notifications',
    'payments',
    'profiles',
    'reports',
    'reviews',
    'saved_listings'
  ))
  or (schemaname = 'storage' and tablename = 'objects')

union all

select 'Storage Buckets', count(*)::text
from storage.buckets
where id in ('listing-images', 'exam-papers', 'avatars');

do $$
declare
  table_count integer;
  index_count integer;
  function_count integer;
  trigger_count integer;
  rls_count integer;
  policy_count integer;
  bucket_count integer;
  seed_paper_count integer;
begin
  select count(*) into table_count
  from pg_tables
  where schemaname = 'public'
    and tablename in (
      'announcements',
      'deal_of_day',
      'exam_papers',
      'listings',
      'messages',
      'notifications',
      'payments',
      'profiles',
      'reports',
      'reviews',
      'saved_listings'
    );

  select count(*) into index_count
  from pg_indexes
  where schemaname = 'public';

  select count(*) into function_count
  from pg_proc p
  join pg_namespace n on p.pronamespace = n.oid
  where n.nspname = 'public';

  select count(*) into trigger_count
  from pg_trigger t
  join pg_class c on t.tgrelid = c.oid
  join pg_namespace n on c.relnamespace = n.oid
  where (n.nspname = 'public' or n.nspname = 'auth')
    and not t.tgisinternal;

  select count(*) into rls_count
  from pg_tables
  where schemaname = 'public'
    and rowsecurity = true
    and tablename in (
      'announcements',
      'deal_of_day',
      'exam_papers',
      'listings',
      'messages',
      'notifications',
      'payments',
      'profiles',
      'reports',
      'reviews',
      'saved_listings'
    );

  select count(*) into policy_count
  from pg_policies
  where (schemaname = 'public' and tablename in (
      'announcements',
      'deal_of_day',
      'exam_papers',
      'listings',
      'messages',
      'notifications',
      'payments',
      'profiles',
      'reports',
      'reviews',
      'saved_listings'
    ))
    or (schemaname = 'storage' and tablename = 'objects');

  select count(*) into bucket_count
  from storage.buckets
  where id in ('listing-images', 'exam-papers', 'avatars');

  select count(*) into seed_paper_count
  from public.exam_papers
  where uploader_name = 'Admin'
    and file_url = 'https://placeholder.pdf';

  if table_count <> 11 then
    raise exception 'PHASE 9 verification failed: expected 11 tables, found %', table_count;
  end if;

  if index_count < 22 then
    raise exception 'PHASE 9 verification failed: expected 22+ indexes, found %', index_count;
  end if;

  if function_count < 6 then
    raise exception 'PHASE 9 verification failed: expected 6+ functions, found %', function_count;
  end if;

  if trigger_count < 3 then
    raise exception 'PHASE 9 verification failed: expected 3+ triggers, found %', trigger_count;
  end if;

  if rls_count <> 11 then
    raise exception 'PHASE 9 verification failed: expected RLS on 11 tables, found %', rls_count;
  end if;

  if policy_count < 30 then
    raise exception 'PHASE 9 verification failed: expected 30+ policies, found %', policy_count;
  end if;

  if bucket_count <> 3 then
    raise exception 'PHASE 9 verification failed: expected 3 storage buckets, found %', bucket_count;
  end if;

  if seed_paper_count < 3 then
    raise exception 'PHASE 9 verification failed: expected seed exam papers, found %', seed_paper_count;
  end if;
end;
$$;

select '✅ PHASE 9 COMPLETE — final verification passed' as status;

-- ============================================================
-- PHASE 10 - FINAL SUMMARY QUERY
-- ============================================================

select 'MNUC MARKETPLACE — SCHEMA COMPLETE' as summary;

select 'Tables' as item,
       count(*)::text || ' / 11' as result
from pg_tables
where schemaname = 'public'
  and tablename in (
    'announcements',
    'deal_of_day',
    'exam_papers',
    'listings',
    'messages',
    'notifications',
    'payments',
    'profiles',
    'reports',
    'reviews',
    'saved_listings'
  )

union all

select 'Indexes',
       count(*)::text || ' / 22+'
from pg_indexes
where schemaname = 'public'

union all

select 'Functions',
       count(*)::text || ' / 6+'
from pg_proc p
join pg_namespace n on p.pronamespace = n.oid
where n.nspname = 'public'

union all

select 'Triggers',
       count(*)::text || ' / 3+'
from pg_trigger t
join pg_class c on t.tgrelid = c.oid
join pg_namespace n on c.relnamespace = n.oid
where (n.nspname = 'public' or n.nspname = 'auth')
  and not t.tgisinternal

union all

select 'RLS Policies',
       count(*)::text || ' / 30+'
from pg_policies
where (schemaname = 'public' and tablename in (
    'announcements',
    'deal_of_day',
    'exam_papers',
    'listings',
    'messages',
    'notifications',
    'payments',
    'profiles',
    'reports',
    'reviews',
    'saved_listings'
  ))
  or (schemaname = 'storage' and tablename = 'objects')

union all

select 'Storage Buckets',
       count(*)::text || ' / 3'
from storage.buckets
where id in ('listing-images', 'exam-papers', 'avatars')

union all

select 'Seed Data',
       case when count(*) >= 3 then 'Inserted' else 'Missing' end
from public.exam_papers
where uploader_name = 'Admin'
  and file_url = 'https://placeholder.pdf'

union all

select 'Admin Account',
       case
         when exists (
           select 1
           from public.profiles
           where email = 'billyelcie7@gmail.com'
             and is_admin = true
             and is_verified = true
             and role = 'both'
         )
         then 'billyelcie7@gmail.com flagged'
         else 'billyelcie7@gmail.com not found - sign up, then rerun PHASE 8 admin update'
       end;

select '✅ PHASE 10 COMPLETE — environment template is in .env.local.example' as status;
