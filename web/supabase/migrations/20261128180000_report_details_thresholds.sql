-- Reports keep the worker's own words and each field the helmet collected, not only a one-line summary.
alter table public.reports
  add column if not exists helmet_id text not null default '',
  add column if not exists joint text,
  add column if not exists defect text,
  add column if not exists size text,
  add column if not exists leak boolean,
  add column if not exists said_local text,
  add column if not exists said_en text,
  add column if not exists lang text check (lang in ('ta', 'hi'));

-- Site safety thresholds edited in Settings, per sensor: {"h2s": {"highWarn": 10, "highDanger": 15}, ...}.
-- Empty means the built-in demo values.
alter table public.settings
  add column if not exists thresholds jsonb not null default '{}'::jsonb;
