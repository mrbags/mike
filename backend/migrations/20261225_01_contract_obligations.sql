-- Migration date: 2026-12-25
--
-- Contract obligations register. A register is one signed contract in a
-- matter (project): its parties, term and the dates events happened. Its
-- obligations hold who must do what, the quoted clause, and the rule the due
-- date follows. Due dates are computed when read (modules/obligations), never
-- stored, so changing the term or an event's date moves every dependent date.
--
-- Like the other backend-owned tables, these are reached only through the
-- service role: RLS is on with no policies, and anon/authenticated have no
-- grants. Authorization is the project access check in the obligations
-- module. Safe to re-run.

create table if not exists public.contract_registers (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  -- The contract that was read. Kept without it when the document is deleted.
  document_id uuid references public.documents(id) on delete set null,
  title text not null check (char_length(title) between 1 and 300),
  state text not null default 'reading'
    check (state in ('reading', 'ready', 'failed')),
  -- One reading attempt. A job writes only while its own id is still here.
  read_id uuid not null default gen_random_uuid(),
  read_started_at timestamptz not null default now(),
  error text check (error is null or char_length(error) <= 500),
  model text check (model is null or char_length(model) <= 200),
  parties jsonb not null default '[]'::jsonb
    check (jsonb_typeof(parties) = 'array'),
  effective_date date,
  expiry_date date,
  renewal_months integer
    check (renewal_months is null or renewal_months between 1 and 1200),
  term_quote text check (term_quote is null or char_length(term_quote) <= 4000),
  governing_law text check (governing_law is null or char_length(governing_law) <= 200),
  -- Dates of events that obligations run from: { "termination": "2027-01-31" }.
  events jsonb not null default '{}'::jsonb
    check (jsonb_typeof(events) = 'object'),
  business_day_calendar text not null default 'federal'
    check (business_day_calendar in ('federal', 'weekdays')),
  business_day_quote text
    check (business_day_quote is null or char_length(business_day_quote) <= 4000),
  notice_quote text check (notice_quote is null or char_length(notice_quote) <= 4000),
  warnings jsonb not null default '[]'::jsonb
    check (jsonb_typeof(warnings) = 'array'),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint contract_registers_project_document_key unique (project_id, document_id)
);
create index if not exists contract_registers_document_idx
  on public.contract_registers(document_id) where document_id is not null;
create index if not exists contract_registers_created_by_idx
  on public.contract_registers(created_by) where created_by is not null;

create table if not exists public.contract_obligations (
  id uuid primary key default gen_random_uuid(),
  register_id uuid not null
    references public.contract_registers(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  -- What other obligations in the register call this one in their trigger.
  key text not null check (char_length(key) between 1 and 80),
  position integer not null default 0,
  obligor text not null check (char_length(obligor) between 1 and 300),
  obligee text check (obligee is null or char_length(obligee) <= 300),
  category text not null
    check (category in (
      'payment', 'delivery', 'notice', 'reporting', 'renewal', 'termination',
      'insurance', 'compliance', 'confidentiality', 'data', 'ip', 'other'
    )),
  description text not null check (char_length(description) between 1 and 500),
  clause_ref text check (clause_ref is null or char_length(clause_ref) <= 100),
  quote text not null check (char_length(quote) between 1 and 4000),
  quote_found boolean not null default false,
  trigger jsonb not null check (jsonb_typeof(trigger) = 'object'),
  condition text check (condition is null or char_length(condition) <= 1000),
  consequence text check (consequence is null or char_length(consequence) <= 1000),
  lead_days integer not null default 14 check (lead_days between 0 and 365),
  note text check (note is null or char_length(note) <= 1000),
  override_date date,
  override_reason text
    check (override_reason is null or char_length(override_reason) <= 1000),
  status text not null default 'proposed'
    check (status in ('proposed', 'verified', 'done', 'dismissed')),
  verified_by uuid references auth.users(id) on delete set null,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint contract_obligations_override_has_reason
    check (override_date is null or override_reason is not null),
  constraint contract_obligations_verified_check
    check (status <> 'verified' or verified_at is not null),
  constraint contract_obligations_register_key unique (register_id, key)
);
create index if not exists contract_obligations_project_idx
  on public.contract_obligations(project_id);
create index if not exists contract_obligations_verified_by_idx
  on public.contract_obligations(verified_by) where verified_by is not null;

alter table public.contract_registers enable row level security;
alter table public.contract_obligations enable row level security;
revoke all on public.contract_registers from anon, authenticated;
revoke all on public.contract_obligations from anon, authenticated;
