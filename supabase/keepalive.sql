-- The table the keep-alive writes to (POST /api/keepalive, called by the GitHub
-- Action in .github/workflows/supabase-keepalive.yml). Free-tier Supabase
-- projects pause after about a week without activity.
-- Run once in the Supabase SQL editor.

create table if not exists public.keepalive (
  id bigint generated always as identity primary key,
  pinged_at timestamptz not null default now(),
  source text not null default 'github-actions'
);

-- RLS on with no policies: only the server's secret key can read or write.
-- The public key used by the browser gets nothing.
alter table public.keepalive enable row level security;
