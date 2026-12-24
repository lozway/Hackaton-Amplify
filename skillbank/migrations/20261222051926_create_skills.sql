-- create skills
-- Habilidades que cada persona OFRECE (teach) o BUSCA aprender (learn).
create table public.skills (
  id          bigint generated always as identity primary key,
  owner_id    text not null default auth.uid() references auth."user"(id) on delete cascade,
  title       text not null,                        -- ej. "Guitarra acustica", "Ingles conversacional"
  category    text,                                 -- ej. "Musica", "Idiomas", "Programacion"
  kind        text not null default 'teach',        -- 'teach' = la ofrece, 'learn' = la busca
  description text,
  created_at  timestamptz not null default now(),
  constraint skills_kind_check check (kind in ('teach', 'learn'))
);

create index skills_owner_idx on public.skills (owner_id);
create index skills_kind_idx on public.skills (kind);

alter table public.skills enable row level security;

-- Todas las habilidades son visibles para los autenticados (asi se descubren intercambios).
create policy "skills_select_all_authenticated" on public.skills for select
  to authenticated using (true);

-- Cada quien gestiona solo sus propias habilidades.
create policy "skills_insert_own" on public.skills for insert
  to authenticated with check ((select auth.uid()) = owner_id);
create policy "skills_update_own" on public.skills for update
  to authenticated using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);
create policy "skills_delete_own" on public.skills for delete
  to authenticated using ((select auth.uid()) = owner_id);

grant select, insert, update, delete on public.skills to authenticated;
