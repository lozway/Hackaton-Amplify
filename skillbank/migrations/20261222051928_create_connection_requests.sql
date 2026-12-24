-- create connection requests
-- Una persona solicita conectar con otra para intercambiar habilidades.
-- requester = quien envia la solicitud, recipient = quien la recibe.
create table public.connection_requests (
  id           bigint generated always as identity primary key,
  requester_id text not null default auth.uid() references auth."user"(id) on delete cascade,
  recipient_id text not null references auth."user"(id) on delete cascade,
  message      text,                                -- nota opcional al proponer el intercambio
  status       text not null default 'pending',     -- 'pending' | 'accepted' | 'declined'
  created_at   timestamptz not null default now(),
  constraint connection_status_check check (status in ('pending', 'accepted', 'declined')),
  constraint connection_not_self check (requester_id <> recipient_id),
  constraint connection_unique_pair unique (requester_id, recipient_id)
);

create index connection_requester_idx on public.connection_requests (requester_id);
create index connection_recipient_idx on public.connection_requests (recipient_id);

alter table public.connection_requests enable row level security;

-- Solo el emisor y el receptor ven la solicitud.
create policy "connection_select_involved" on public.connection_requests for select
  to authenticated using (
    (select auth.uid()) = requester_id or (select auth.uid()) = recipient_id
  );

-- El emisor crea la solicitud (y solo a nombre propio).
create policy "connection_insert_as_requester" on public.connection_requests for insert
  to authenticated with check ((select auth.uid()) = requester_id);

-- El receptor puede actualizar el estado (aceptar/rechazar); el emisor tambien puede
-- editar su propia solicitud (ej. cambiar el mensaje). Ambos deben poder ver la fila.
create policy "connection_update_involved" on public.connection_requests for update
  to authenticated using (
    (select auth.uid()) = requester_id or (select auth.uid()) = recipient_id
  )
  with check (
    (select auth.uid()) = requester_id or (select auth.uid()) = recipient_id
  );

-- Solo el emisor puede cancelar (borrar) su solicitud.
create policy "connection_delete_own" on public.connection_requests for delete
  to authenticated using ((select auth.uid()) = requester_id);

grant select, insert, update, delete on public.connection_requests to authenticated;
