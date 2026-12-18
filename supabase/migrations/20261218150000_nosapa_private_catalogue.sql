create schema nosapa;
revoke all on schema nosapa from public, anon, authenticated;
create table nosapa.catalogue_cache(
  slot text primary key check (slot='movies'),
  listings jsonb not null check(jsonb_typeof(listings)='array'),
  refreshed_at timestamptz not null default now()
);
create table nosapa.movie_links(
  tmdb_id bigint primary key check(tmdb_id>0),
  download_page text check(download_page ~ '^https://(www[.])?downloadwella[.]com/[^[:space:]]+$'),
  youtube_id text check(youtube_id ~ '^[A-Za-z0-9_-]{11}$'),
  published boolean not null default false,
  check (youtube_id is not null or download_page is not null)
);
alter table nosapa.catalogue_cache enable row level security;
alter table nosapa.movie_links enable row level security;
revoke all on all tables in schema nosapa from public, anon, authenticated;
