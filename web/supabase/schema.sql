-- VaaniGuard Saathi database schema (Supabase / Postgres).
--
-- Run this whole file once in the Supabase SQL editor to set up a new project.
-- Running it again WIPES every VaaniGuard table and all its data and rebuilds them empty.
-- Site Control then opens empty; Demo → Load sample site fills in the sample data.

drop table if exists
  public.incidents,
  public.points,
  public.paths,
  public.reports,
  public.alerts,
  public.transcript,
  public.workers,
  public.helmets,
  public.locations,
  public.areas,
  public.settings
cascade;

-- ===================== Site Control: settings, locations, helmets, workers, conversation, alerts, reports =====================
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
  lang text not null check (lang in ('ta', 'hi', 'kn', 'te')),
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

-- ===================== Live map: areas, paths, inspection points, GPS positions =====================
-- Geo map: named work areas, GPS-pinned locations, paths between them (pipes, tunnels),
-- and inspection points inside a location (by depth) or along a path (by distance).

create table public.areas (
  id text primary key,
  name text not null,
  kind text not null default 'Work zone' check (kind in ('Work zone', 'Mine block', 'Restricted')),
  -- outline as [[lng, lat], ...]
  outline jsonb not null,
  created_at timestamptz not null default now()
);

alter table public.locations
  add column lat double precision check (lat between -90 and 90),
  add column lng double precision check (lng between -180 and 180),
  add column ground_m numeric not null default 0,
  add column area_id text references public.areas (id) on delete set null;

create table public.paths (
  id text primary key,
  from_id text not null references public.locations (id) on delete cascade,
  to_id text not null references public.locations (id) on delete cascade,
  kind text not null check (kind in ('Sewer pipe', 'Tunnel', 'Drift', 'Cable duct')),
  diameter_mm int check (diameter_mm > 0),
  material text not null default '',
  notes text not null default '',
  created_at timestamptz not null default now(),
  constraint path_ends_differ check (from_id <> to_id)
);

create table public.points (
  id text primary key,
  location_id text references public.locations (id) on delete cascade,
  path_id text references public.paths (id) on delete cascade,
  label text not null,
  kind text not null check (kind in ('Joint', 'Inlet', 'Ladder', 'Landing', 'Level', 'Defect', 'Gas pocket', 'Refuge', 'Other')),
  -- depth below ground for points in a location; distance from the path start for points on a path
  depth_m numeric check (depth_m >= 0),
  chainage_m numeric check (chainage_m >= 0),
  notes text not null default '',
  created_at timestamptz not null default now(),
  constraint point_on_one_place check ((location_id is null) <> (path_id is null)),
  constraint point_position check ((location_id is null or depth_m is not null) and (path_id is null or chainage_m is not null))
);

alter table public.reports add column point_id text references public.points (id) on delete set null;

-- Same demo access as the other tables (no login yet).
do $$
declare t text;
begin
  foreach t in array array['areas', 'paths', 'points'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "demo open access" on public.%I for all to anon, authenticated using (true) with check (true)', t);
    execute format('alter publication supabase_realtime add table public.%I', t);
    execute format('grant select, insert, update, delete on public.%I to anon, authenticated', t);
  end loop;
end $$;

-- ===================== Report details and safety thresholds =====================
-- Reports keep the worker's own words and each field the helmet collected, not only a one-line summary.
alter table public.reports
  add column if not exists helmet_id text not null default '',
  add column if not exists joint text,
  add column if not exists defect text,
  add column if not exists size text,
  add column if not exists leak boolean,
  add column if not exists said_local text,
  add column if not exists said_en text,
  add column if not exists lang text check (lang in ('ta', 'hi', 'kn', 'te'));

-- Site safety thresholds edited in Settings, per sensor: {"h2s": {"highWarn": 10, "highDanger": 15}, ...}.
-- Empty means the built-in demo values.
alter table public.settings
  add column if not exists thresholds jsonb not null default '{}'::jsonb;

-- ===================== Default settings row =====================
-- A new site starts with one settings row, so helmets and Site Control work before anything is configured.
insert into public.settings (id, site_name, shift, supervisor, role_title, checkin_interval_sec)
values (1, 'New site', '', 'Supervisor', 'Shift in-charge', 120)
on conflict (id) do nothing;

-- ===================== SOS incidents =====================
-- SOS incidents, kept after they close so Site Control can show the history.
create table if not exists public.incidents (
  id text primary key,
  worker_id text references public.workers (id) on delete set null,
  -- Copied at the time, so the history still reads correctly if the worker is later removed.
  worker_name text not null default '',
  helmet_id text not null default '',
  location_id text not null default '',
  -- Who raised it: the worker, the helmet's automatic rules, the supervisor, or the demo scenario.
  source text not null check (source in ('worker', 'automatic', 'supervisor', 'demo')),
  trigger text not null,
  raised_at timestamptz not null default now(),
  ack_at timestamptz,
  ack_by text,
  rescue_at timestamptz,
  rescue_by text,
  closed_at timestamptz,
  closed_by text,
  -- out: the worker is out of the space; false_alarm: they carry on; cancelled: the worker cancelled it.
  outcome text check (outcome in ('out', 'false_alarm', 'cancelled')),
  note text not null default ''
);
create index if not exists incidents_raised_at on public.incidents (raised_at desc);

alter table public.incidents enable row level security;
drop policy if exists "demo open access" on public.incidents;
create policy "demo open access" on public.incidents for all to anon, authenticated using (true) with check (true);
do $$ begin
  alter publication supabase_realtime add table public.incidents;
exception when duplicate_object then null;
end $$;
grant select, insert, update, delete on public.incidents to anon, authenticated;

