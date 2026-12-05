begin;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('city-gallery', 'city-gallery', false, 3145728, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create table if not exists public.city_gallery (
  id uuid primary key,
  caption text not null check (char_length(caption) between 1 and 120),
  object_path text not null unique,
  created_at timestamptz not null default now()
);

create index if not exists city_gallery_recent on public.city_gallery (created_at desc, id desc);
alter table public.city_gallery enable row level security;
revoke all on public.city_gallery from public, anon, authenticated;
grant select, insert, delete on public.city_gallery to service_role;

commit;
