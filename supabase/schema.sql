begin;

create table if not exists public.city_matches (
  id uuid primary key,
  finished_at bigint not null,
  result jsonb not null,
  visible boolean not null default true
);
create index if not exists city_matches_recent
  on public.city_matches (finished_at desc, id desc);
create index if not exists city_matches_public
  on public.city_matches (finished_at desc, id desc) where visible;

create table if not exists public.city_admin_credentials (
  id smallint primary key check (id = 1),
  salt text not null,
  password_hash text not null
);
create table if not exists public.city_request_limits (
  bucket text primary key,
  count integer not null,
  expires_at bigint not null
);
create index if not exists city_request_limits_expiry
  on public.city_request_limits (expires_at);

alter table public.city_matches enable row level security;
alter table public.city_admin_credentials enable row level security;
alter table public.city_request_limits enable row level security;

revoke all on public.city_matches, public.city_admin_credentials, public.city_request_limits
  from public, anon, authenticated;
grant select, insert, update, delete
  on public.city_matches, public.city_admin_credentials, public.city_request_limits to service_role;

create or replace function public.city_consume_limit(
  p_bucket text, p_expiry bigint, p_limit integer, p_now bigint
) returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  usage integer;
begin
  insert into public.city_request_limits as limits (bucket, count, expires_at)
    values (p_bucket, 1, p_expiry)
  on conflict (bucket) do update set count = limits.count + 1
    where limits.count < p_limit
  returning count into usage;
  if usage = 1 then
    delete from public.city_request_limits where expires_at < p_now;
  end if;
  return usage is not null;
end;
$$;

create or replace function public.city_update_match(p_id uuid, p_names text[], p_visible boolean)
returns uuid
language sql
security invoker
set search_path = ''
as $$
  update public.city_matches
     set visible = p_visible,
         result = jsonb_set(
           jsonb_set(
             jsonb_set(
               jsonb_set(result, '{players,0,name}', to_jsonb(p_names[1])),
               '{players,1,name}', to_jsonb(p_names[2])),
             '{players,2,name}', to_jsonb(p_names[3])),
           '{players,3,name}', to_jsonb(p_names[4]))
   where id = p_id
   returning id;
$$;

revoke all on function public.city_consume_limit(text, bigint, integer, bigint),
  public.city_update_match(uuid, text[], boolean) from public, anon, authenticated;
grant execute on function public.city_consume_limit(text, bigint, integer, bigint),
  public.city_update_match(uuid, text[], boolean) to service_role;

commit;
