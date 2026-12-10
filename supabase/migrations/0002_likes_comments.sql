-- Sendero: me gusta y comentarios en rutas
-- Ejecutar en el SQL Editor de Supabase después de 0001_init.sql

-- ---------------------------------------------------------------
-- Me gusta
-- ---------------------------------------------------------------
create table if not exists public.route_likes (
  route_id   uuid not null references public.routes(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (route_id, user_id)
);

create index if not exists route_likes_route_idx on public.route_likes (route_id);

-- ---------------------------------------------------------------
-- Comentarios
-- ---------------------------------------------------------------
create table if not exists public.route_comments (
  id         uuid primary key default gen_random_uuid(),
  route_id   uuid not null references public.routes(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  body       text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now()
);

create index if not exists route_comments_route_idx on public.route_comments (route_id, created_at);

-- ---------------------------------------------------------------
-- RLS: solo se puede interactuar con rutas que la persona puede ver.
-- La subconsulta sobre routes aplica las mismas reglas de visibilidad.
-- ---------------------------------------------------------------
alter table public.route_likes    enable row level security;
alter table public.route_comments enable row level security;

create policy "likes_select_visible" on public.route_likes
  for select using (
    exists (select 1 from public.routes r where r.id = route_likes.route_id)
  );
create policy "likes_insert_own" on public.route_likes
  for insert with check (
    user_id = auth.uid()
    and exists (select 1 from public.routes r where r.id = route_likes.route_id)
  );
create policy "likes_delete_own" on public.route_likes
  for delete using (user_id = auth.uid());

create policy "comments_select_visible" on public.route_comments
  for select using (
    exists (select 1 from public.routes r where r.id = route_comments.route_id)
  );
create policy "comments_insert_own" on public.route_comments
  for insert with check (
    user_id = auth.uid()
    and exists (select 1 from public.routes r where r.id = route_comments.route_id)
  );
create policy "comments_delete_own" on public.route_comments
  for delete using (user_id = auth.uid());
