create extension if not exists "pgcrypto";

create table if not exists public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.valuation_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.users(id) on delete cascade,
  status text not null default 'draft',
  category text,
  user_notes text,
  currency text not null default 'USD',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.product_images (
  id uuid primary key default gen_random_uuid(),
  valuation_session_id uuid not null references public.valuation_sessions(id) on delete cascade,
  storage_path text not null,
  sort_order integer not null default 0,
  image_type text,
  width integer,
  height integer,
  file_size integer not null,
  sha256_hash text not null,
  created_at timestamptz not null default now(),
  unique (valuation_session_id, sha256_hash)
);

create table if not exists public.product_identifications (
  id uuid primary key default gen_random_uuid(),
  valuation_session_id uuid not null unique references public.valuation_sessions(id) on delete cascade,
  brand text,
  product_name text,
  product_line text,
  model text,
  style_code text,
  sku text,
  upc text,
  masked_serial text,
  size text,
  color text,
  material text,
  approximate_year text,
  extraction_json jsonb not null default '{}'::jsonb,
  user_confirmed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.condition_assessments (
  id uuid primary key default gen_random_uuid(),
  valuation_session_id uuid not null unique references public.valuation_sessions(id) on delete cascade,
  overall_grade text not null,
  ai_proposed_grade text,
  user_confirmed_grade text,
  condition_score numeric(5,2),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.product_defects (
  id uuid primary key default gen_random_uuid(),
  condition_assessment_id uuid not null references public.condition_assessments(id) on delete cascade,
  product_image_id uuid references public.product_images(id) on delete set null,
  defect_type text not null,
  description text,
  severity text not null,
  location text,
  ai_confidence numeric(4,3),
  user_confirmed boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.comparable_sales (
  id uuid primary key default gen_random_uuid(),
  valuation_session_id uuid not null references public.valuation_sessions(id) on delete cascade,
  external_source text not null,
  external_id text,
  source_url text,
  listing_title text not null,
  sold_price numeric(12,2),
  shipping_price numeric(12,2) not null default 0,
  normalized_buyer_cost numeric(12,2),
  currency text not null default 'USD',
  converted_price numeric(12,2),
  exchange_rate numeric(12,6),
  exchange_rate_date date,
  sold_at date,
  condition text,
  size text,
  color text,
  model text,
  style_code text,
  accessories_json jsonb not null default '[]'::jsonb,
  match_score numeric(5,2) not null default 0,
  reliability_score numeric(5,2) not null default 0,
  exclusion_status text not null default 'included',
  exclusion_reason text,
  raw_data_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.valuations (
  id uuid primary key default gen_random_uuid(),
  valuation_session_id uuid not null references public.valuation_sessions(id) on delete cascade,
  quick_sale_low numeric(12,2) not null,
  quick_sale_high numeric(12,2) not null,
  market_value_low numeric(12,2) not null,
  market_value_high numeric(12,2) not null,
  recommended_list_price numeric(12,2) not null,
  optimistic_list_price numeric(12,2) not null,
  expected_net_low numeric(12,2) not null,
  expected_net_high numeric(12,2) not null,
  confidence_score numeric(5,2) not null,
  confidence_label text not null,
  algorithm_version text not null,
  assumptions_json jsonb not null default '{}'::jsonb,
  calculation_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.marketplace_fee_rules (
  id uuid primary key default gen_random_uuid(),
  marketplace text not null,
  category text not null default 'default',
  percentage_fee numeric(8,5) not null default 0,
  fixed_fee numeric(12,2) not null default 0,
  payment_processing_percentage numeric(8,5) not null default 0,
  payment_processing_fixed numeric(12,2) not null default 0,
  effective_date date not null default current_date,
  verified_at timestamptz,
  source_url text,
  active boolean not null default true,
  unique (marketplace, category, effective_date)
);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'product-images',
  'product-images',
  false,
  20971520,
  array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
)
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create index if not exists valuation_sessions_user_created_idx on public.valuation_sessions(user_id, created_at desc);
create index if not exists product_images_session_order_idx on public.product_images(valuation_session_id, sort_order);
create index if not exists comparable_sales_session_status_idx on public.comparable_sales(valuation_session_id, exclusion_status);
create index if not exists comparable_sales_sold_at_idx on public.comparable_sales(sold_at desc);
create index if not exists valuations_session_created_idx on public.valuations(valuation_session_id, created_at desc);

alter table public.users enable row level security;
alter table public.valuation_sessions enable row level security;
alter table public.product_images enable row level security;
alter table public.product_identifications enable row level security;
alter table public.condition_assessments enable row level security;
alter table public.product_defects enable row level security;
alter table public.comparable_sales enable row level security;
alter table public.valuations enable row level security;
alter table public.marketplace_fee_rules enable row level security;

create policy "users own profile" on public.users
  for all using (id = auth.uid()) with check (id = auth.uid());

create policy "sessions owned by user" on public.valuation_sessions
  for all using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "images via owned session" on public.product_images
  for all using (
    exists (
      select 1 from public.valuation_sessions s
      where s.id = valuation_session_id and s.user_id = auth.uid()
    )
  ) with check (
    exists (
      select 1 from public.valuation_sessions s
      where s.id = valuation_session_id and s.user_id = auth.uid()
    )
  );

create policy "identifications via owned session" on public.product_identifications
  for all using (
    exists (
      select 1 from public.valuation_sessions s
      where s.id = valuation_session_id and s.user_id = auth.uid()
    )
  ) with check (
    exists (
      select 1 from public.valuation_sessions s
      where s.id = valuation_session_id and s.user_id = auth.uid()
    )
  );

create policy "conditions via owned session" on public.condition_assessments
  for all using (
    exists (
      select 1 from public.valuation_sessions s
      where s.id = valuation_session_id and s.user_id = auth.uid()
    )
  ) with check (
    exists (
      select 1 from public.valuation_sessions s
      where s.id = valuation_session_id and s.user_id = auth.uid()
    )
  );

create policy "defects via owned condition" on public.product_defects
  for all using (
    exists (
      select 1
      from public.condition_assessments c
      join public.valuation_sessions s on s.id = c.valuation_session_id
      where c.id = condition_assessment_id and s.user_id = auth.uid()
    )
  ) with check (
    exists (
      select 1
      from public.condition_assessments c
      join public.valuation_sessions s on s.id = c.valuation_session_id
      where c.id = condition_assessment_id and s.user_id = auth.uid()
    )
  );

create policy "comparables via owned session" on public.comparable_sales
  for all using (
    exists (
      select 1 from public.valuation_sessions s
      where s.id = valuation_session_id and s.user_id = auth.uid()
    )
  ) with check (
    exists (
      select 1 from public.valuation_sessions s
      where s.id = valuation_session_id and s.user_id = auth.uid()
    )
  );

create policy "valuations via owned session" on public.valuations
  for all using (
    exists (
      select 1 from public.valuation_sessions s
      where s.id = valuation_session_id and s.user_id = auth.uid()
    )
  ) with check (
    exists (
      select 1 from public.valuation_sessions s
      where s.id = valuation_session_id and s.user_id = auth.uid()
    )
  );

create policy "fee rules readable by authenticated users" on public.marketplace_fee_rules
  for select using (auth.role() = 'authenticated');

create policy "users upload own product images" on storage.objects
  for insert with check (
    bucket_id = 'product-images'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "users read own product images" on storage.objects
  for select using (
    bucket_id = 'product-images'
    and auth.uid()::text = (storage.foldername(name))[1]
  );

create policy "users delete own product images" on storage.objects
  for delete using (
    bucket_id = 'product-images'
    and auth.uid()::text = (storage.foldername(name))[1]
  );
