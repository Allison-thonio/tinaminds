-- Admin Authentication & Self-Service Password Reset Migration
-- Run in Supabase SQL Editor. Safe to re-run (idempotent).

-- =============================================================================
-- 1. ADMIN USERS
-- =============================================================================

create table if not exists public.admin_users (
  id                   uuid primary key default gen_random_uuid(),
  email                text unique not null,
  password_hash        text not null,
  must_change          boolean not null default true,
  security_question    text not null default 'When was the website created?',
  security_answer_hash text not null,
  security_answer_type text not null default 'date'
                       check (security_answer_type in ('date', 'text')),
  updated_at           timestamptz default now()
);

-- =============================================================================
-- 2. ADMIN PASSWORD RESETS
-- =============================================================================

create table if not exists public.admin_password_resets (
  id              uuid primary key default gen_random_uuid(),
  admin_id        uuid not null references public.admin_users(id) on delete cascade,
  token_hash      text not null,
  expires_at      timestamptz not null,
  verified        boolean not null default false,
  failed_attempts int not null default 0,
  used            boolean not null default false,
  created_at      timestamptz default now()
);

create index if not exists admin_password_resets_token_hash_idx
  on public.admin_password_resets (token_hash);

create index if not exists admin_password_resets_admin_id_idx
  on public.admin_password_resets (admin_id);

-- =============================================================================
-- 3. LOGIN ATTEMPTS (rate limiting by IP + email)
-- =============================================================================

create table if not exists public.login_attempts (
  id         uuid primary key default gen_random_uuid(),
  key        text not null,
  created_at timestamptz default now()
);

create index if not exists login_attempts_key_created_idx
  on public.login_attempts (key, created_at desc);

-- =============================================================================
-- 4. UPDATED_AT TRIGGER FOR ADMIN_USERS
-- =============================================================================

create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = public as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

revoke all on function public.set_updated_at() from public, anon, authenticated;

drop trigger if exists admin_users_set_updated_at on public.admin_users;
create trigger admin_users_set_updated_at
  before update on public.admin_users
  for each row execute function public.set_updated_at();

-- =============================================================================
-- 5. ROW LEVEL SECURITY (RLS enabled, NO policies, service_role only)
-- =============================================================================

alter table public.admin_users enable row level security;
alter table public.admin_password_resets enable row level security;
alter table public.login_attempts enable row level security;

revoke all on public.admin_users from public, anon, authenticated;
revoke all on public.admin_password_resets from public, anon, authenticated;
revoke all on public.login_attempts from public, anon, authenticated;

grant select, insert, update, delete on public.admin_users to service_role;
grant select, insert, update, delete on public.admin_password_resets to service_role;
grant select, insert, update, delete on public.login_attempts to service_role;
