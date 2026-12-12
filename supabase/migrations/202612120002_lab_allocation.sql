-- Trusted backend helpers for atomic lab allocation.
-- These functions are unavailable to browser roles and are called only with
-- the server-side Supabase secret key after Express verifies the user.

create function public.allocate_lab(
  owner_id uuid,
  lab_template text,
  lab_name text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  quota public.resource_quotas%rowtype;
  current_lab_count integer;
  new_lab_id uuid := gen_random_uuid();
begin
  if owner_id is null or lab_template !~ '^[a-z0-9][a-z0-9-]{0,39}$'
    or char_length(btrim(lab_name)) not between 1 and 80 then
    raise exception 'INVALID_LAB_ALLOCATION' using errcode = '22023';
  end if;

  select * into quota
  from public.resource_quotas
  where user_id = owner_id
  for update;

  if not found then
    raise exception 'RESOURCE_QUOTA_NOT_FOUND' using errcode = 'P0002';
  end if;

  select count(*) into current_lab_count
  from public.lab_ownership
  where user_id = owner_id and ownership = 'owner';

  if current_lab_count >= quota.max_labs then
    raise exception 'LAB_QUOTA_EXCEEDED' using errcode = 'P0001';
  end if;

  insert into public.labs (id, name, template, status, created_by)
  values (new_lab_id, btrim(lab_name), lab_template, 'created', owner_id);

  insert into public.lab_ownership (lab_id, user_id, ownership)
  values (new_lab_id, owner_id, 'owner');

  insert into public.activity_logs (user_id, lab_id, action)
  values (owner_id, new_lab_id, 'lab.allocated');

  return new_lab_id;
end;
$$;

revoke all on function public.allocate_lab(uuid, text, text) from public, anon, authenticated;
grant execute on function public.allocate_lab(uuid, text, text) to service_role;

create function public.can_start_lab(actor_id uuid, target_lab_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    exists (
      select 1 from public.user_roles
      where user_id = actor_id and role = 'admin'
    )
    or (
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
      ), 0)
    );
$$;

revoke all on function public.can_start_lab(uuid, uuid) from public, anon, authenticated;
grant execute on function public.can_start_lab(uuid, uuid) to service_role;

