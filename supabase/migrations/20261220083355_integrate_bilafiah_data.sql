create table if not exists public.employees (
  id uuid primary key default gen_random_uuid(),
  employee_id text not null unique check (length(btrim(employee_id)) > 0),
  first_name text not null check (length(btrim(first_name)) > 0),
  last_name text not null check (length(btrim(last_name)) > 0),
  role_title text not null check (length(btrim(role_title)) > 0),
  division text not null default '',
  email text not null default '',
  phone text not null default '',
  qr_value text not null default '',
  photo_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists employees_created_at_idx
  on public.employees (created_at desc);
create index if not exists employees_division_idx
  on public.employees (division);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := pg_catalog.now();
  return new;
end;
$$;

drop trigger if exists employees_set_updated_at on public.employees;
create trigger employees_set_updated_at
before update on public.employees
for each row execute function public.set_updated_at();

create table if not exists public.company_settings (
  id integer primary key default 1 check (id = 1),
  company_name text not null default 'PT Junnah bil afiah',
  logo_url text,
  office_address text not null default '',
  emergency_hotline text not null default '',
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);

drop trigger if exists company_settings_set_updated_at on public.company_settings;
create trigger company_settings_set_updated_at
before update on public.company_settings
for each row execute function public.set_updated_at();

insert into public.company_settings (id, company_name, office_address, emergency_hotline)
values (1, 'PT Junnah bil afiah', '', '')
on conflict (id) do nothing;

create table if not exists public.print_logs (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete restrict,
  employee_ids uuid[] not null default '{}',
  format text not null check (format in ('png', 'pdf', 'a4_pdf')),
  file_name text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists print_logs_created_at_idx
  on public.print_logs (created_at desc);
create index if not exists print_logs_user_created_at_idx
  on public.print_logs (user_id, created_at desc);

alter table public.employees enable row level security;
alter table public.company_settings enable row level security;
alter table public.print_logs enable row level security;

revoke all on table public.employees, public.company_settings, public.print_logs from anon;
grant select, insert, update, delete on table public.employees to authenticated;
grant select, insert, update on table public.company_settings to authenticated;
grant select, insert on table public.print_logs to authenticated;
grant usage, select on sequence public.print_logs_id_seq to authenticated;

drop policy if exists "Authenticated users manage employees" on public.employees;
create policy "Authenticated users manage employees"
  on public.employees for all to authenticated
  using (true) with check (true);

drop policy if exists "Authenticated users read company settings" on public.company_settings;
create policy "Authenticated users read company settings"
  on public.company_settings for select to authenticated
  using (true);

drop policy if exists "Authenticated users insert company settings" on public.company_settings;
create policy "Authenticated users insert company settings"
  on public.company_settings for insert to authenticated
  with check (true);

drop policy if exists "Authenticated users update company settings" on public.company_settings;
create policy "Authenticated users update company settings"
  on public.company_settings for update to authenticated
  using (true) with check (true);

drop policy if exists "Authenticated users view print logs" on public.print_logs;
create policy "Authenticated users view print logs"
  on public.print_logs for select to authenticated
  using (true);

drop policy if exists "Authenticated users create print logs" on public.print_logs;
create policy "Authenticated users create print logs"
  on public.print_logs for insert to authenticated
  with check ((select auth.uid()) = user_id);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'bilafiah-assets',
  'bilafiah-assets',
  false,
  5242880,
  array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Authenticated users read Bilafiah assets" on storage.objects;
create policy "Authenticated users read Bilafiah assets"
  on storage.objects for select to authenticated
  using (bucket_id = 'bilafiah-assets');

drop policy if exists "Authenticated users upload Bilafiah assets" on storage.objects;
create policy "Authenticated users upload Bilafiah assets"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'bilafiah-assets');

drop policy if exists "Authenticated users update Bilafiah assets" on storage.objects;
create policy "Authenticated users update Bilafiah assets"
  on storage.objects for update to authenticated
  using (bucket_id = 'bilafiah-assets')
  with check (bucket_id = 'bilafiah-assets');

drop policy if exists "Authenticated users delete Bilafiah assets" on storage.objects;
create policy "Authenticated users delete Bilafiah assets"
  on storage.objects for delete to authenticated
  using (bucket_id = 'bilafiah-assets');

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'employees'
    ) then
      alter publication supabase_realtime add table public.employees;
    end if;
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'company_settings'
    ) then
      alter publication supabase_realtime add table public.company_settings;
    end if;
  end if;
end;
$$;