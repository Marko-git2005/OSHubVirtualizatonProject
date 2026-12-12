-- OSHub application schema for Supabase PostgreSQL.
-- Supabase Auth remains the only password and identity store.

create extension if not exists pgcrypto;

create type public.app_role as enum ('user', 'admin');
create type public.lab_status as enum ('created', 'running', 'stopped', 'error');
create type public.lab_ownership_kind as enum ('owner');

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_display_name_length check (char_length(display_name) <= 80)
);

create table public.user_roles (
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.app_role not null default 'user',
  created_at timestamptz not null default now(),
  primary key (user_id, role)
);

create table public.labs (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  template text not null,
  status public.lab_status not null default 'created',
  created_by uuid not null references public.profiles (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_activity_at timestamptz,
  constraint labs_name_length check (char_length(name) between 1 and 80),
  constraint labs_template_format check (template ~ '^[a-z0-9][a-z0-9-]{0,39}$')
);

create table public.lab_ownership (
  lab_id uuid not null references public.labs (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  ownership public.lab_ownership_kind not null default 'owner',
  created_at timestamptz not null default now(),
  primary key (lab_id, user_id)
);

create table public.user_preferences (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  theme text not null default 'hacker',
  terminal_font_size smallint not null default 14,
  reduced_motion boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint user_preferences_theme check (theme in ('hacker', 'dark', 'light')),
  constraint user_preferences_font_size check (terminal_font_size between 10 and 24)
);

create table public.activity_logs (
  id bigint generated always as identity primary key,
  user_id uuid references public.profiles (id) on delete set null,
  lab_id uuid references public.labs (id) on delete set null,
  action text not null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  constraint activity_logs_action_length check (char_length(action) between 1 and 100),
  constraint activity_logs_details_object check (jsonb_typeof(details) = 'object')
);

create table public.resource_quotas (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  max_labs smallint not null default 3,
  max_running_labs smallint not null default 1,
  cpu_cores_per_lab numeric(4, 2) not null default 1,
  memory_mib_per_lab integer not null default 512,
  pids_per_lab integer not null default 128,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint resource_quotas_max_labs check (max_labs between 0 and 50),
  constraint resource_quotas_max_running_labs check (
    max_running_labs between 0 and max_labs
  ),
  constraint resource_quotas_cpu check (cpu_cores_per_lab > 0 and cpu_cores_per_lab <= 16),
  constraint resource_quotas_memory check (memory_mib_per_lab between 128 and 32768),
  constraint resource_quotas_pids check (pids_per_lab between 16 and 4096)
);

create index user_roles_role_idx on public.user_roles (role, user_id);
create index labs_created_by_idx on public.labs (created_by, created_at desc);
create index labs_status_idx on public.labs (status);
create index lab_ownership_user_idx on public.lab_ownership (user_id, lab_id);
create index activity_logs_user_created_idx on public.activity_logs (user_id, created_at desc);
create index activity_logs_lab_created_idx on public.activity_logs (lab_id, created_at desc);

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create trigger labs_set_updated_at
before update on public.labs
for each row execute function public.set_updated_at();

create trigger user_preferences_set_updated_at
before update on public.user_preferences
for each row execute function public.set_updated_at();

create trigger resource_quotas_set_updated_at
before update on public.resource_quotas
for each row execute function public.set_updated_at();

create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_roles
    where user_id = auth.uid() and role = 'admin'
  );
$$;

create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'display_name', ''), 80)
  );

  insert into public.user_roles (user_id, role) values (new.id, 'user');
  insert into public.user_preferences (user_id) values (new.id);
  insert into public.resource_quotas (user_id) values (new.id);
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.labs enable row level security;
alter table public.lab_ownership enable row level security;
alter table public.user_preferences enable row level security;
alter table public.activity_logs enable row level security;
alter table public.resource_quotas enable row level security;

create policy profiles_select_self_or_admin on public.profiles
for select to authenticated
using (id = auth.uid() or public.is_admin());

create policy profiles_update_self_or_admin on public.profiles
for update to authenticated
using (id = auth.uid() or public.is_admin())
with check (id = auth.uid() or public.is_admin());

create policy user_roles_select_self_or_admin on public.user_roles
for select to authenticated
using (user_id = auth.uid() or public.is_admin());

create policy labs_select_owner_or_admin on public.labs
for select to authenticated
using (
  public.is_admin()
  or exists (
    select 1 from public.lab_ownership
    where lab_id = labs.id and user_id = auth.uid()
  )
);

create policy lab_ownership_select_self_or_admin on public.lab_ownership
for select to authenticated
using (user_id = auth.uid() or public.is_admin());

create policy user_preferences_select_self_or_admin on public.user_preferences
for select to authenticated
using (user_id = auth.uid() or public.is_admin());

create policy user_preferences_update_self_or_admin on public.user_preferences
for update to authenticated
using (user_id = auth.uid() or public.is_admin())
with check (user_id = auth.uid() or public.is_admin());

create policy activity_logs_select_self_or_admin on public.activity_logs
for select to authenticated
using (user_id = auth.uid() or public.is_admin());

create policy resource_quotas_select_self_or_admin on public.resource_quotas
for select to authenticated
using (user_id = auth.uid() or public.is_admin());

-- Browser clients receive only the operations required by the UI. Lab state,
-- ownership, audit logs, roles, and quotas are mutated only by trusted backend
-- code using the server-only Supabase secret key.
revoke all on public.profiles from anon, authenticated;
revoke all on public.user_roles from anon, authenticated;
revoke all on public.labs from anon, authenticated;
revoke all on public.lab_ownership from anon, authenticated;
revoke all on public.user_preferences from anon, authenticated;
revoke all on public.activity_logs from anon, authenticated;
revoke all on public.resource_quotas from anon, authenticated;

grant select, update (display_name) on public.profiles to authenticated;
grant select on public.user_roles to authenticated;
grant select on public.labs to authenticated;
grant select on public.lab_ownership to authenticated;
grant select, update (theme, terminal_font_size, reduced_motion)
  on public.user_preferences to authenticated;
grant select on public.activity_logs to authenticated;
grant select on public.resource_quotas to authenticated;

revoke all on function public.set_updated_at() from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

