-- Migration date: 2026-12-07
--
-- Court-rule deadline calendaring. A matter (project) records triggering
-- events; the backend computes the deadlines each one starts from a rule set
-- (src/lib/deadlines) and stores them for a person to verify, override or
-- dismiss. Verified deadlines can be synced to a member's own Google
-- Calendar; matter_deadline_calendar_events remembers each event so it can
-- be updated or removed when the deadline changes.
--
-- Like the other backend-owned tables, these are reached only through the
-- service role: RLS is on with no policies, and anon/authenticated have no
-- grants. Authorization is the project access check in the deadlines
-- module. Safe to re-run.

create table if not exists public.matter_deadline_triggers (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  rule_set_id text not null
    check (char_length(rule_set_id) between 1 and 64),
  trigger_id text not null
    check (char_length(trigger_id) between 1 and 64),
  trigger_date date not null,
  service_method text
    check (
      service_method is null
      or service_method in (
        'personal', 'electronic', 'mail', 'clerk', 'statutory_agent',
        'consented_other'
      )
    ),
  facts jsonb not null default '{}'::jsonb
    check (jsonb_typeof(facts) = 'object'),
  extra_closures jsonb not null default '[]'::jsonb
    check (jsonb_typeof(extra_closures) = 'array'),
  label text check (label is null or char_length(label) <= 200),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists matter_deadline_triggers_project_idx
  on public.matter_deadline_triggers(project_id, trigger_date);
create index if not exists matter_deadline_triggers_created_by_idx
  on public.matter_deadline_triggers(created_by) where created_by is not null;

create table if not exists public.matter_deadlines (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  trigger_row_id uuid not null
    references public.matter_deadline_triggers(id) on delete cascade,
  rule_id text not null check (char_length(rule_id) between 1 and 96),
  title text not null check (char_length(title) between 1 and 300),
  citation text not null check (char_length(citation) between 1 and 300),
  computed_date date not null,
  override_date date,
  override_reason text
    check (override_reason is null or char_length(override_reason) <= 1000),
  confidence text not null check (confidence in ('high', 'medium', 'low')),
  needs_verification boolean not null default true,
  explanation jsonb not null default '[]'::jsonb
    check (jsonb_typeof(explanation) = 'array'),
  note text check (note is null or char_length(note) <= 2000),
  status text not null default 'proposed'
    check (status in ('proposed', 'verified', 'dismissed')),
  verified_by uuid references auth.users(id) on delete set null,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint matter_deadlines_override_reason_check
    check (override_date is null or override_reason is not null),
  constraint matter_deadlines_verified_check
    check (status <> 'verified' or verified_at is not null),
  constraint matter_deadlines_trigger_rule_key unique (trigger_row_id, rule_id)
);
create index if not exists matter_deadlines_project_idx
  on public.matter_deadlines(project_id, computed_date);
create index if not exists matter_deadlines_verified_by_idx
  on public.matter_deadlines(verified_by) where verified_by is not null;

create table if not exists public.matter_deadline_calendar_events (
  deadline_id uuid not null
    references public.matter_deadlines(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  -- The workspace whose Google Calendar connection made the event: the
  -- project's organization, or null for Personal.
  org_id uuid references public.organizations(id) on delete cascade,
  calendar_id text not null check (char_length(calendar_id) between 1 and 300),
  google_event_id text not null
    check (char_length(google_event_id) between 1 and 1024),
  synced_date date not null,
  synced_at timestamptz not null default now(),
  constraint matter_deadline_calendar_events_pkey
    primary key (deadline_id, user_id)
);
create index if not exists matter_deadline_calendar_events_user_idx
  on public.matter_deadline_calendar_events(user_id);
create index if not exists matter_deadline_calendar_events_org_idx
  on public.matter_deadline_calendar_events(org_id) where org_id is not null;

alter table public.matter_deadline_triggers enable row level security;
alter table public.matter_deadlines enable row level security;
alter table public.matter_deadline_calendar_events enable row level security;
revoke all on public.matter_deadline_triggers from anon, authenticated;
revoke all on public.matter_deadlines from anon, authenticated;
revoke all on public.matter_deadline_calendar_events from anon, authenticated;
