-- Migration date: 2026-12-11
--
-- Client intake and conflict checks. A prospective client's intake records
-- who is involved first; the backend checks those names against the parties
-- of the workspace's matters (matter_parties) and its earlier intakes before
-- the intake can take the client's account of the matter. Emergency
-- screening, sensitive-data removal and the no-legal-advice guard run in the
-- intake module (src/modules/intake), not in the database.
--
-- Like the other backend-owned tables, these are reached only through the
-- service role: RLS is on with no policies, and anon/authenticated have no
-- grants. Authorization is the workspace and project access check in the
-- intake module. Safe to re-run.

create table if not exists public.client_intakes (
  id uuid primary key default gen_random_uuid(),
  -- The firm workspace the intake belongs to, or null for Personal, where
  -- personal_user_id is its owner.
  org_id uuid references public.organizations(id) on delete cascade,
  personal_user_id uuid references auth.users(id) on delete cascade,
  created_by uuid references auth.users(id) on delete set null,
  prospect_name text not null
    check (char_length(prospect_name) between 1 and 200),
  prospect_email text check (prospect_email is null or char_length(prospect_email) <= 320),
  prospect_phone text check (prospect_phone is null or char_length(prospect_phone) <= 40),
  matter_type text check (matter_type is null or char_length(matter_type) <= 120),
  story text check (story is null or char_length(story) <= 20000),
  story_submitted_at timestamptz,
  urgency text not null default 'routine'
    check (urgency in ('routine', 'urgent', 'emergency')),
  urgency_reasons jsonb not null default '[]'::jsonb
    check (jsonb_typeof(urgency_reasons) = 'array'),
  sensitive_data_removed jsonb not null default '[]'::jsonb
    check (jsonb_typeof(sensitive_data_removed) = 'array'),
  conflict_status text not null default 'not_run'
    check (conflict_status in ('not_run', 'clear', 'possible', 'cleared')),
  conflict_hits jsonb not null default '[]'::jsonb
    check (jsonb_typeof(conflict_hits) = 'array'),
  conflict_checked_at timestamptz,
  conflict_cleared_by uuid references auth.users(id) on delete set null,
  conflict_cleared_at timestamptz,
  conflict_clearance_note text
    check (conflict_clearance_note is null or char_length(conflict_clearance_note) <= 2000),
  summary jsonb check (summary is null or jsonb_typeof(summary) = 'object'),
  client_message text check (client_message is null or char_length(client_message) <= 4000),
  summarized_at timestamptz,
  status text not null default 'open'
    check (status in ('open', 'accepted', 'declined')),
  project_id uuid references public.projects(id) on delete set null,
  decided_by uuid references auth.users(id) on delete set null,
  decided_at timestamptz,
  decline_reason text check (decline_reason is null or char_length(decline_reason) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint client_intakes_owner_check
    check ((org_id is null) = (personal_user_id is not null)),
  constraint client_intakes_cleared_check
    check (conflict_status <> 'cleared' or conflict_cleared_at is not null)
);
create index if not exists client_intakes_org_idx
  on public.client_intakes(org_id, created_at desc) where org_id is not null;
create index if not exists client_intakes_personal_idx
  on public.client_intakes(personal_user_id, created_at desc)
  where personal_user_id is not null;
create index if not exists client_intakes_created_by_idx
  on public.client_intakes(created_by) where created_by is not null;
create index if not exists client_intakes_cleared_by_idx
  on public.client_intakes(conflict_cleared_by) where conflict_cleared_by is not null;
create index if not exists client_intakes_decided_by_idx
  on public.client_intakes(decided_by) where decided_by is not null;
create index if not exists client_intakes_project_idx
  on public.client_intakes(project_id) where project_id is not null;

create table if not exists public.client_intake_parties (
  id uuid primary key default gen_random_uuid(),
  intake_id uuid not null references public.client_intakes(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 200),
  normalized_name text not null check (char_length(normalized_name) <= 200),
  role text not null check (role in ('prospect', 'adverse', 'related')),
  created_at timestamptz not null default now()
);
create index if not exists client_intake_parties_intake_idx
  on public.client_intake_parties(intake_id);

create table if not exists public.matter_parties (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 200),
  normalized_name text not null check (char_length(normalized_name) <= 200),
  role text not null check (role in ('client', 'adverse', 'related')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint matter_parties_project_name_role_key
    unique (project_id, normalized_name, role)
);
create index if not exists matter_parties_project_idx
  on public.matter_parties(project_id);
create index if not exists matter_parties_created_by_idx
  on public.matter_parties(created_by) where created_by is not null;

alter table public.client_intakes enable row level security;
alter table public.client_intake_parties enable row level security;
alter table public.matter_parties enable row level security;
revoke all on public.client_intakes from anon, authenticated;
revoke all on public.client_intake_parties from anon, authenticated;
revoke all on public.matter_parties from anon, authenticated;
