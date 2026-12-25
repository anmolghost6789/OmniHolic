-- Only the server's service role can read credentials or modify privileges.
create table public.omniholic_admins (
  id uuid primary key default gen_random_uuid(),
  email text unique not null check (email = lower(email)),
  full_name text not null default 'Omniholic Administrator',
  password_hash text not null,
  is_active boolean not null default true,
  role_name text not null,
  permissions text[] not null default '{}',
  mfa_enabled boolean not null default false,
  mfa_secret_encrypted text,
  agent_available boolean not null default true,
  last_login_at timestamptz,
  created_at timestamptz not null default now(),
  check (not mfa_enabled or mfa_secret_encrypted is not null)
);
alter table public.omniholic_admins enable row level security;
revoke all on public.omniholic_admins from public, anon, authenticated;
grant select, insert, update on public.omniholic_admins to service_role;
