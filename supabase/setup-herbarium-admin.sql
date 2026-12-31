-- Ejecutar una vez en el proyecto del herbario. No modifica las fichas existentes.
begin;
create table if not exists public.herbarium_activity (
  user_id uuid primary key references auth.users(id) on delete cascade,
  last_seen timestamptz not null default now()
);
alter table public.herbarium_activity enable row level security;
revoke all on public.herbarium_activity from public, anon, authenticated;

create or replace function public.herbarium_visit()
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  viewer uuid := auth.uid();
begin
  if viewer is null or not exists (
    select 1 from auth.users where id = viewer and email_confirmed_at is not null
      and lower(email) like '%@agro.uba.ar'
  ) then raise insufficient_privilege; end if;
  insert into public.herbarium_activity (user_id) values (viewer)
  on conflict (user_id) do update set last_seen = now()
    where public.herbarium_activity.last_seen < now() - interval '10 minutes';
  return encode(sha256(convert_to(viewer::text, 'UTF8')), 'hex') =
    '3713b8d7a5fc52c4384b26a1288520e43fb60076b292e09cd0a973164225559b';
end;
$$;

create or replace function public.herbarium_admin_summary()
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if not coalesce(public.herbarium_visit(), false) then raise insufficient_privilege; end if;
  return (
    with totals as (
      select user_id, count(*) as plants,
        count(*) filter (where is_confirmed) as confirmed,
        max(created_at) as latest,
        coalesce(jsonb_agg(photo_url) filter (where photo_url is not null), '[]'::jsonb) as paths
      from public.photo_records group by user_id
    )
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', u.id, 'name', coalesce(p.display_name, split_part(u.email, '@', 1)),
      'email', u.email, 'created', u.created_at, 'login', u.last_sign_in_at,
      'seen', a.last_seen, 'latest', t.latest, 'plants', coalesce(t.plants,0),
      'confirmed', coalesce(t.confirmed,0), 'paths', coalesce(t.paths,'[]'::jsonb)
    ) order by u.created_at desc), '[]'::jsonb)
    from auth.users u
    left join public.user_profiles p on p.user_id=u.id
    left join public.herbarium_activity a on a.user_id=u.id
    left join totals t on t.user_id=u.id
    where lower(u.email) like '%@agro.uba.ar' and u.deleted_at is null
  );
end;
$$;
revoke execute on function public.herbarium_visit() from public, anon;
revoke execute on function public.herbarium_admin_summary() from public, anon;
grant execute on function public.herbarium_visit() to authenticated;
grant execute on function public.herbarium_admin_summary() to authenticated;
notify pgrst, 'reload schema';
commit;
