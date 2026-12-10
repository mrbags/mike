-- Migration date: 2026-12-10
-- Settings > Features > Redact client details: when on, names and other
-- identifying details are replaced with placeholders before text is sent to
-- an AI provider, and restored in the answer. Off by default.
alter table public.user_profiles
  add column if not exists redact_client_details boolean not null default false;
