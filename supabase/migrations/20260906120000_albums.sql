-- Álbumes del portafolio (panel escondido /admin). Ejecutar en el SQL editor de Supabase o con `supabase db push`.
create table if not exists public.albums (
  id uuid primary key,
  slug text unique not null,
  sort integer not null default 0,
  published boolean not null default false,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.albums enable row level security;
-- La web y el panel leen/escriben con la service key (servidor). Lectura pública opcional de los publicados:
drop policy if exists "public read published albums" on public.albums;
create policy "public read published albums" on public.albums for select using (published);

-- Bucket público para las fotos (grande + miniatura por foto)
insert into storage.buckets (id, name, public) values ('albums', 'albums', true) on conflict (id) do nothing;
drop policy if exists "public read albums bucket" on storage.objects;
create policy "public read albums bucket" on storage.objects for select using (bucket_id = 'albums');
