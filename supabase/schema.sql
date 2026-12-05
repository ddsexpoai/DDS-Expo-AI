-- DDS Expo AI — tables in Supabase (Postgres).
-- The website creates these by itself when SUPABASE_DB_URL is set in .env.
-- Otherwise: Supabase → SQL Editor → New query → paste this whole file → Run. Running it again is safe.
--
-- Every table has readable columns for browsing in the Table Editor, plus "data" with the full record.
-- Row Level Security is ON with no policies: browsers (anon / publishable key) can read nothing.
-- Only the website's server, using the secret key, reads and writes these tables.
-- Passwords are NOT stored here: Supabase Auth keeps them (Authentication → Users).

create table if not exists public.accounts (
  id text primary key,
  email text,
  full_name text,
  phone text,
  role text,
  status text,
  created_at timestamptz,
  updated_at timestamptz,
  data jsonb not null default '{}'::jsonb
);

create table if not exists public.customer_profiles (
  id text primary key,
  user_id text,
  business_name text,
  industry text,
  location text,
  updated_at timestamptz,
  data jsonb not null default '{}'::jsonb
);

create table if not exists public.freelancer_profiles (
  id text primary key,
  user_id text,
  title text,
  location text,
  availability text,
  updated_at timestamptz,
  data jsonb not null default '{}'::jsonb
);

create table if not exists public.freelancer_verifications (
  user_id text primary key,
  full_name text,
  phone text,
  city text,
  status text,
  submitted_at timestamptz,
  updated_at timestamptz,
  data jsonb not null default '{}'::jsonb
);

create table if not exists public.service_packages (
  id text primary key,
  slug text,
  title text,
  category text,
  is_active boolean,
  updated_at timestamptz,
  data jsonb not null default '{}'::jsonb
);

create table if not exists public.orders (
  id text primary key,
  order_number text,
  status text,
  category text,
  title text,
  customer_id text,
  contact_name text,
  contact_phone text,
  business_name text,
  freelancer_id text,
  team_contact_status text,
  created_at timestamptz,
  updated_at timestamptz,
  data jsonb not null default '{}'::jsonb
);

create table if not exists public.order_updates (
  id text primary key,
  order_id text,
  order_number text,
  kind text,
  title text,
  detail text,
  by_role text,
  by_name text,
  created_at timestamptz,
  data jsonb not null default '{}'::jsonb
);

create table if not exists public.files (
  id text primary key,
  owner_id text,
  scope text,
  order_id text,
  original_name text,
  mime_type text,
  size_bytes bigint,
  storage_backend text,
  storage_path text,
  created_at timestamptz,
  data jsonb not null default '{}'::jsonb
);

create table if not exists public.notifications (
  id text primary key,
  user_id text,
  type text,
  title text,
  message text,
  is_read boolean,
  created_at timestamptz,
  data jsonb not null default '{}'::jsonb
);

create table if not exists public.audit_logs (
  id text primary key,
  user_id text,
  user_email text,
  action text,
  created_at timestamptz,
  data jsonb not null default '{}'::jsonb
);

-- Everything else the website keeps (settings, reviews, support tickets, …), one row per record.
create table if not exists public.app_records (
  collection text not null,
  id text not null,
  updated_at timestamptz,
  data jsonb not null default '{}'::jsonb,
  primary key (collection, id)
);

create index if not exists orders_status_idx on public.orders (status);
create index if not exists orders_customer_idx on public.orders (customer_id);
create index if not exists order_updates_order_idx on public.order_updates (order_id);
create index if not exists accounts_email_idx on public.accounts (lower(email));
create index if not exists notifications_user_idx on public.notifications (user_id);

-- Lock the tables: RLS on, no policies, no access for browser keys; full access for the server's secret key.
do $$
declare t text;
begin
  foreach t in array array['accounts','customer_profiles','freelancer_profiles','freelancer_verifications','service_packages',
                           'orders','order_updates','files','notifications','audit_logs','app_records']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on table public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on table public.%I to service_role', t);
  end loop;
end $$;

-- Let the Data API see the new tables straight away.
notify pgrst, 'reload schema';
