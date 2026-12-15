-- PAYGO Admin Dashboard — Supabase Schema & RLS
-- Jalankan SQL ini di Supabase SQL Editor

create extension if not exists "pgcrypto";

-- 1. Admin Profiles (terhubung ke Supabase Auth)
create table if not exists public.admin_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null default 'Admin',
  role text not null default 'admin' check (role in ('admin', 'superadmin')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- 2. Categories
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  icon_key text not null default 'grid',
  icon_color text not null default '#38bdf8',
  sort_order integer not null default 0,
  status text not null default 'ACTIVE' check (status in ('ACTIVE', 'INACTIVE')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. Services
create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references public.categories(id) on delete set null,
  name text not null,
  slug text not null unique,
  type text not null default 'PRABAYAR' check (type in ('PRABAYAR', 'PASCABAYAR')),
  description text not null default '',
  status text not null default 'ACTIVE' check (status in ('ACTIVE', 'INACTIVE')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Products
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  service_id uuid references public.services(id) on delete cascade,
  sku_code text not null unique,
  name text not null,
  group_name text not null default 'Reguler',
  base_price integer not null default 0,
  selling_price integer not null default 0,
  admin_fee integer not null default 0,
  status text not null default 'ACTIVE' check (status in ('ACTIVE', 'DISRUPTED', 'INACTIVE')),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5. Customers
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text,
  phone text not null,
  total_orders integer not null default 0,
  total_spent bigint not null default 0,
  status text not null default 'ACTIVE' check (status in ('ACTIVE', 'BLOCKED')),
  created_at timestamptz not null default now()
);

-- 6. Orders
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_code text not null unique,
  customer_id uuid references public.customers(id) on delete set null,
  customer_name text not null default 'Guest',
  customer_phone text not null default '',
  product_id uuid references public.products(id) on delete set null,
  product_name text not null,
  target_number text not null,
  amount integer not null default 0,
  status text not null default 'MENUNGGU_KONFIRMASI' check (
    status in (
      'MENUNGGU_KONFIRMASI',
      'DIBAYAR',
      'DIPROSES',
      'SUKSES',
      'GAGAL',
      'PERLU_REFUND',
      'REFUND_SELESAI',
      'EXPIRED',
      'DIBATALKAN'
    )
  ),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 7. App Settings (key-value)
create table if not exists public.app_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- Helper function: cek apakah user saat ini adalah admin aktif
create or replace function public.is_active_admin()
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1
    from public.admin_profiles
    where id = auth.uid()
      and is_active = true
  );
$$;

-- Enable RLS
alter table public.admin_profiles enable row level security;
alter table public.categories enable row level security;
alter table public.services enable row level security;
alter table public.products enable row level security;
alter table public.customers enable row level security;
alter table public.orders enable row level security;
alter table public.app_settings enable row level security;

-- Policies: hanya admin aktif yang bisa akses (idempotent)
drop policy if exists "Admin can read own profile" on public.admin_profiles;
create policy "Admin can read own profile" on public.admin_profiles
  for select using (id = auth.uid());

drop policy if exists "Admin full access categories" on public.categories;
create policy "Admin full access categories" on public.categories
  for all using (public.is_active_admin()) with check (public.is_active_admin());

drop policy if exists "Admin full access services" on public.services;
create policy "Admin full access services" on public.services
  for all using (public.is_active_admin()) with check (public.is_active_admin());

drop policy if exists "Admin full access products" on public.products;
create policy "Admin full access products" on public.products
  for all using (public.is_active_admin()) with check (public.is_active_admin());

drop policy if exists "Admin full access customers" on public.customers;
create policy "Admin full access customers" on public.customers
  for all using (public.is_active_admin()) with check (public.is_active_admin());

drop policy if exists "Admin full access orders" on public.orders;
create policy "Admin full access orders" on public.orders
  for all using (public.is_active_admin()) with check (public.is_active_admin());

drop policy if exists "Public can create orders" on public.orders;
create policy "Public can create orders" on public.orders
  for insert to anon, authenticated with check (true);

grant usage on schema public to anon, authenticated;
grant insert on public.orders to anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant execute on function public.is_active_admin() to authenticated;

drop policy if exists "Admin full access app_settings" on public.app_settings;
create policy "Admin full access app_settings" on public.app_settings
  for all using (public.is_active_admin()) with check (public.is_active_admin());
