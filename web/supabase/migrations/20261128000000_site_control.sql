-- VaaniGuard Site Control schema.
-- Live sensor readings are not stored here: helmets publish them on the Realtime broadcast channel "site-live".

create table public.settings (
  id int primary key default 1 check (id = 1),
  site_name text not null,
  shift text not null,
  supervisor text not null,
  role_title text not null,
  checkin_interval_sec int not null default 120 check (checkin_interval_sec > 0)
);

create table public.locations (
  id text primary key,
  name text not null,
  type text not null check (type in ('Manhole', 'Mine section', 'Tunnel', 'Wet well')),
  zone text not null default '',
  depth_m numeric not null default 0 check (depth_m >= 0),
  x int not null default 0,
  y int not null default 0,
  notes text not null default '',
  created_at timestamptz not null default now()
);

create table public.helmets (
  id text primary key,
  serial text not null unique,
  firmware text not null default '',
  status text not null default 'in_service' check (status in ('in_service', 'maintenance', 'retired')),
  battery int not null default 100 check (battery between 0 and 100),
  calibration_due date not null,
  last_seen_at timestamptz not null default now()
);

create table public.workers (
  id text primary key,
  name text not null,
  phone text not null default '',
  crew text not null default '',
  lang text not null check (lang in ('ta', 'hi')),
  training_valid_until date not null,
  -- unique: a helmet is carried by at most one worker
  helmet_id text unique references public.helmets (id) on update cascade,
  location_id text references public.locations (id) on update cascade,
  position text check (position in ('entry', 'standby')),
  assigned_at timestamptz,
  -- last known helmet state: baseline readings, check-in and link status
  live jsonb not null default '{}'::jsonb,
  sos jsonb,
  created_at timestamptz not null default now(),
  constraint assignment_complete check ((location_id is null) = (position is null) and (location_id is null) = (assigned_at is null)),
  constraint on_shift_needs_helmet check (location_id is null or helmet_id is not null)
);

create table public.transcript (
  id bigint generated always as identity primary key,
  worker_id text not null references public.workers (id) on delete cascade,
  at timestamptz not null default now(),
  who text not null check (who in ('worker', 'helmet', 'supervisor')),
  local text,
  en text not null
);
create index transcript_worker_at on public.transcript (worker_id, at);

create table public.alerts (
  id text primary key,
  worker_id text references public.workers (id) on delete set null,
  helmet_id text not null default '',
  location_id text not null default '',
  at timestamptz not null default now(),
  level text not null check (level in ('safe', 'warning', 'danger', 'info')),
  kind text not null check (kind in ('sos', 'gas', 'vitals', 'checkin', 'link', 'report', 'incident')),
  title text not null,
  detail text not null default '',
  ack_at timestamptz,
  ack_by text
);
create index alerts_at on public.alerts (at desc);

create table public.reports (
  id text primary key,
  worker_id text references public.workers (id) on delete set null,
  location_id text not null,
  at timestamptz not null default now(),
  summary text not null,
  photo boolean not null default false,
  reviewed_at timestamptz,
  reviewed_by text
);

-- Hackathon demo: there is no login yet, so the browser key may read and write every table.
-- Replace these policies with role-based ones before using real worker data.
do $$
declare t text;
begin
  foreach t in array array['settings', 'locations', 'helmets', 'workers', 'transcript', 'alerts', 'reports'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "demo open access" on public.%I for all to anon, authenticated using (true) with check (true)', t);
    execute format('alter publication supabase_realtime add table public.%I', t);
    execute format('grant select, insert, update, delete on public.%I to anon, authenticated', t);
  end loop;
end $$;
grant usage, select on all sequences in schema public to anon, authenticated;
