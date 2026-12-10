-- Sendero: esquema inicial del MVP
-- Ejecutar en el SQL Editor de Supabase (o con la CLI: supabase db push)

-- ---------------------------------------------------------------
-- Perfiles (1 por usuario de auth)
-- ---------------------------------------------------------------
create table if not exists public.profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  username     text not null unique check (username ~ '^[a-z0-9_]{3,24}$'),
  display_name text,
  bio          text check (char_length(bio) <= 300),
  avatar_url   text,
  created_at   timestamptz not null default now()
);

-- Crea el perfil automáticamente al registrarse
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, username, display_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'username', 'user_' || substr(new.id::text, 1, 8)),
    new.raw_user_meta_data->>'display_name'
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------
-- Rutas (registradas o planificadas)
-- ---------------------------------------------------------------
create table if not exists public.routes (
  id               uuid primary key default gen_random_uuid(),
  owner_id         uuid not null references public.profiles(id) on delete cascade,
  title            text not null check (char_length(title) between 1 and 120),
  description      text check (char_length(description) <= 2000),
  kind             text not null default 'recorded' check (kind in ('recorded', 'planned')),
  difficulty       text check (difficulty in ('facil', 'moderada', 'dificil', 'muy_dificil')),
  visibility       text not null default 'public' check (visibility in ('public', 'followers', 'private')),
  distance_m       double precision not null default 0,
  elevation_gain_m double precision not null default 0,
  duration_s       integer not null default 0,
  start_lat        double precision,
  start_lng        double precision,
  -- Trazado: [{ "lat": .., "lng": .., "ele": .., "t": <epoch ms> }, ...]
  track            jsonb not null default '[]'::jsonb,
  planned_for      timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index if not exists routes_owner_idx on public.routes (owner_id, created_at desc);
create index if not exists routes_public_idx on public.routes (created_at desc) where visibility = 'public';

-- ---------------------------------------------------------------
-- Seguimientos
-- ---------------------------------------------------------------
create table if not exists public.follows (
  follower_id  uuid not null references public.profiles(id) on delete cascade,
  following_id uuid not null references public.profiles(id) on delete cascade,
  created_at   timestamptz not null default now(),
  primary key (follower_id, following_id),
  check (follower_id <> following_id)
);

create index if not exists follows_following_idx on public.follows (following_id);

-- ---------------------------------------------------------------
-- Seguridad a nivel de fila (RLS)
-- ---------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.routes   enable row level security;
alter table public.follows  enable row level security;

-- Perfiles: visibles para todo el mundo; cada uno edita el suyo
create policy "profiles_select_all" on public.profiles
  for select using (true);
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

-- Rutas: públicas, solo seguidores o privadas según visibilidad
create policy "routes_select" on public.routes
  for select using (
    owner_id = auth.uid()
    or visibility = 'public'
    or (
      visibility = 'followers'
      and exists (
        select 1 from public.follows f
        where f.follower_id = auth.uid() and f.following_id = routes.owner_id
      )
    )
  );
create policy "routes_insert_own" on public.routes
  for insert with check (owner_id = auth.uid());
create policy "routes_update_own" on public.routes
  for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "routes_delete_own" on public.routes
  for delete using (owner_id = auth.uid());

-- Seguimientos: cualquiera puede ver quién sigue a quién
create policy "follows_select_all" on public.follows
  for select using (true);
create policy "follows_insert_own" on public.follows
  for insert with check (follower_id = auth.uid());
create policy "follows_delete_own" on public.follows
  for delete using (follower_id = auth.uid());

-- Mantener updated_at
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists routes_touch_updated_at on public.routes;
create trigger routes_touch_updated_at
  before update on public.routes
  for each row execute function public.touch_updated_at();
