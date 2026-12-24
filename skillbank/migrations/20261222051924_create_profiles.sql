-- create profiles
-- Un perfil por usuario. Se crea en el primer inicio de sesion (upsert desde la app).
create table public.profiles (
  id          text primary key default auth.uid() references auth."user"(id) on delete cascade,
  display_name text not null,
  headline    text,                                 -- titular corto, ej. "Disenador y profe de guitarra"
  bio         text,
  location    text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

alter table public.profiles enable row level security;

-- Todos los usuarios autenticados pueden ver los perfiles (necesario para conectar personas).
create policy "profiles_select_all_authenticated" on public.profiles for select
  to authenticated using (true);

-- Cada quien solo crea/edita/borra su propio perfil.
create policy "profiles_insert_own" on public.profiles for insert
  to authenticated with check ((select auth.uid()) = id);
create policy "profiles_update_own" on public.profiles for update
  to authenticated using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);
create policy "profiles_delete_own" on public.profiles for delete
  to authenticated using ((select auth.uid()) = id);

grant select, insert, update, delete on public.profiles to authenticated;
