-- OSHub uses ownership-only authorization. There is no administrator bypass.

drop policy profiles_select_self_or_admin on public.profiles;
drop policy profiles_update_self_or_admin on public.profiles;
drop policy user_roles_select_self_or_admin on public.user_roles;
drop policy labs_select_owner_or_admin on public.labs;
drop policy lab_ownership_select_self_or_admin on public.lab_ownership;
drop policy user_preferences_select_self_or_admin on public.user_preferences;
drop policy user_preferences_update_self_or_admin on public.user_preferences;
drop policy activity_logs_select_self_or_admin on public.activity_logs;
drop policy resource_quotas_select_self_or_admin on public.resource_quotas;

create policy profiles_select_self on public.profiles
for select to authenticated using (id = auth.uid());

create policy profiles_update_self on public.profiles
for update to authenticated
using (id = auth.uid()) with check (id = auth.uid());

create policy user_roles_select_self on public.user_roles
for select to authenticated using (user_id = auth.uid());

create policy labs_select_owner on public.labs
for select to authenticated
using (
  exists (
    select 1 from public.lab_ownership
    where lab_id = labs.id and user_id = auth.uid()
  )
);

create policy lab_ownership_select_self on public.lab_ownership
for select to authenticated using (user_id = auth.uid());

create policy user_preferences_select_self on public.user_preferences
for select to authenticated using (user_id = auth.uid());

create policy user_preferences_update_self on public.user_preferences
for update to authenticated
using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy activity_logs_select_self on public.activity_logs
for select to authenticated using (user_id = auth.uid());

create policy resource_quotas_select_self on public.resource_quotas
for select to authenticated using (user_id = auth.uid());

drop function public.is_admin();

create or replace function public.can_start_lab(actor_id uuid, target_lab_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    exists (
      select 1 from public.lab_ownership
      where lab_id = target_lab_id and user_id = actor_id and ownership = 'owner'
    )
    and (
      select count(*)
      from public.labs owned_lab
      join public.lab_ownership ownership on ownership.lab_id = owned_lab.id
      where ownership.user_id = actor_id
        and ownership.ownership = 'owner'
        and owned_lab.status = 'running'
        and owned_lab.id <> target_lab_id
    ) < coalesce((
      select max_running_labs from public.resource_quotas where user_id = actor_id
    ), 0);
$$;

revoke all on function public.can_start_lab(uuid, uuid) from public, anon, authenticated;
grant execute on function public.can_start_lab(uuid, uuid) to service_role;

delete from public.user_roles where role = 'admin';

alter type public.app_role rename to app_role_with_admin;
create type public.app_role as enum ('user');
alter table public.user_roles alter column role drop default;
alter table public.user_roles
  alter column role type public.app_role using role::text::public.app_role;
alter table public.user_roles alter column role set default 'user'::public.app_role;
drop type public.app_role_with_admin;
