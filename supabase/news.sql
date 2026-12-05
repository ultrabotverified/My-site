begin;
create table if not exists public.city_news (
  id uuid primary key,
  title text not null check (char_length(title) between 1 and 100),
  summary text not null check (char_length(summary) between 1 and 600),
  link text check (char_length(link) <= 300),
  published boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists city_news_recent on public.city_news (created_at desc, id desc);
create index if not exists city_news_public on public.city_news (created_at desc, id desc) where published;
alter table public.city_news enable row level security;
revoke all on public.city_news from public, anon, authenticated;
grant select, insert, update, delete on public.city_news to service_role;

create table if not exists public.city_news_images (
  id uuid primary key,
  news_id uuid not null references public.city_news(id) on delete cascade,
  slot smallint not null check (slot between 0 and 3),
  object_path text not null unique,
  unique (news_id, slot)
);
alter table public.city_news_images enable row level security;
revoke all on public.city_news_images from public, anon, authenticated;
grant select, insert, delete on public.city_news_images to service_role;

insert into public.city_news (id, title, summary, link, created_at) values
  ('865da90e-8899-454b-a35a-4411293b47d1', 'City Exchange is live',
   'Play the property board game with up to four players and browse shared results in Match History.',
   '/games/business/', '2026-12-04T00:00:00Z'),
  ('c86ec786-febd-4803-81f8-04fe805ebec4', 'Pika Pika Pikachu',
   'Browse photos from student life in the gallery.', '#gallery', '2026-08-10T00:00:00Z')
on conflict (id) do nothing;
commit;
