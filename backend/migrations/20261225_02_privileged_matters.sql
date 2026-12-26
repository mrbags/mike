-- Migration date: 2026-12-25
-- Privileged matters: a project marked privileged only uses AI models that
-- run locally, or providers its workspace has approved as holding a
-- zero-retention agreement. Approvals belong to whoever's keys the work runs
-- on: the organization, or the person themselves in Personal.
alter table public.projects
  add column if not exists privileged boolean not null default false;

alter table public.organizations
  add column if not exists zero_retention_providers text[] not null default '{}'::text[];

alter table public.user_profiles
  add column if not exists zero_retention_providers text[] not null default '{}'::text[];
