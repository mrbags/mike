-- Migration date: 2026-12-26
-- The backend's role needs data access to every table it reads. These were
-- created after the one-time grant on all tables, without grants of their own,
-- so a database that adds no default grants refused the backend.
grant select, insert, update, delete
  on public.matter_deadline_triggers,
     public.matter_deadlines,
     public.matter_deadline_calendar_events,
     public.client_intakes,
     public.client_intake_parties,
     public.matter_parties,
     public.contract_registers,
     public.contract_obligations
  to service_role;
