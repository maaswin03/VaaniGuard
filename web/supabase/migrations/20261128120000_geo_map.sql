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
