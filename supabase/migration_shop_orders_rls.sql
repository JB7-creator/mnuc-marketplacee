-- ============================================================
-- MNUC MARKET / JBEE ONLINE SHOP — ORDERS & PRODUCTS RLS MIGRATION
-- Run this in Supabase SQL Editor: https://supabase.com/dashboard/project/cyocqtxfmkdlrxtxdvyf/sql
-- ============================================================

-- 1. Ensure `products` table exists with all necessary columns
create table if not exists public.products (
  id uuid default gen_random_uuid() primary key,
  title text not null,
  description text,
  price numeric not null,
  category text not null,
  badge text,
  images text[] default '{}',
  stock integer default 1,
  active boolean default true,
  delivery_info text default 'Delivered around school & hostels · Same-day handover',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 2. Ensure `orders` table exists with all necessary columns
create table if not exists public.orders (
  id uuid default gen_random_uuid() primary key,
  product_id uuid references public.products(id) on delete set null,
  buyer_id uuid references auth.users(id) on delete set null,
  buyer_name text not null,
  buyer_phone text not null,
  quantity integer default 1,
  total_kes numeric not null,
  status text default 'pending', -- pending, confirmed, delivered, cancelled
  payment_method text default 'mpesa', -- mpesa (till), on_delivery, whatsapp, stk
  notes text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 3. Indexes for fast lookups
create index if not exists idx_products_active on public.products(active);
create index if not exists idx_products_category on public.products(category);
create index if not exists idx_orders_status on public.orders(status);
create index if not exists idx_orders_buyer_id on public.orders(buyer_id);
create index if not exists idx_orders_created_at on public.orders(created_at desc);

-- 4. Enable Row Level Security (RLS)
alter table public.products enable row level security;
alter table public.orders enable row level security;

-- Drop previous policies to avoid collisions
drop policy if exists "Products are publicly readable" on public.products;
drop policy if exists "Admins can insert products" on public.products;
drop policy if exists "Admins can update products" on public.products;
drop policy if exists "Admins can delete products" on public.products;

drop policy if exists "Anyone can insert orders" on public.orders;
drop policy if exists "Admins can view all orders" on public.orders;
drop policy if exists "Buyers can view own orders" on public.orders;
drop policy if exists "Admins can update orders" on public.orders;
drop policy if exists "Admins can delete orders" on public.orders;

-- 5. Products Policies
-- Any visitor can view active products (or admins can view all)
create policy "Products are publicly readable"
  on public.products for select
  using (
    active = true
    or exists (
      select 1 from public.profiles
      where id = auth.uid() and is_admin = true
    )
  );

-- Admins can insert, update, delete products
create policy "Admins can insert products"
  on public.products for insert
  with check (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and is_admin = true
    )
  );

create policy "Admins can update products"
  on public.products for update
  using (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and is_admin = true
    )
  );

create policy "Admins can delete products"
  on public.products for delete
  using (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and is_admin = true
    )
  );

-- 6. Orders Policies
-- CRUCIAL: Anyone (guest or authenticated student) can place an order!
create policy "Anyone can insert orders"
  on public.orders for insert
  with check (true);

-- Admins can view all orders; customers can view their own orders
create policy "Admins can view all orders"
  on public.orders for select
  using (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and is_admin = true
    )
    or (auth.uid() is not null and buyer_id = auth.uid())
  );

-- Admins can update order status (pending -> confirmed -> delivered -> cancelled)
create policy "Admins can update orders"
  on public.orders for update
  using (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and is_admin = true
    )
  );

-- Admins can delete orders if needed
create policy "Admins can delete orders"
  on public.orders for delete
  using (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and is_admin = true
    )
  );

-- 7. Grant Table Permissions to Supabase Roles
grant usage on schema public to anon, authenticated;
grant select on public.products to anon, authenticated;
grant all on public.products to authenticated;
grant insert, select on public.orders to anon, authenticated;
grant all on public.orders to authenticated;
grant usage, select on all sequences in schema public to anon, authenticated;

-- Ensure Bildad is marked as admin
update public.profiles
set is_admin = true,
    is_verified = true,
    role = 'both'
where email = 'billyelcie7@gmail.com';
