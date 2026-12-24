-- create chat rooms
-- Una sala de chat por conexion aceptada entre dos personas.
-- Mecanismo de "dos llaves": el chat se cierra solo cuando AMBOS confirman
-- (requester_closed y recipient_closed en true). Mientras una sola llave este
-- girada, el chat sigue abierto y esa persona puede revocar su confirmacion.
create table public.chat_rooms (
  id            bigint generated always as identity primary key,
  connection_id bigint not null unique references public.connection_requests(id) on delete cascade,
  requester_id  text not null references auth."user"(id) on delete cascade,
  recipient_id  text not null references auth."user"(id) on delete cascade,
  -- Las dos llaves:
  requester_closed boolean not null default false,
  recipient_closed boolean not null default false,
  -- 'open' mientras falte una llave; 'closed' cuando ambas estan giradas.
  status        text not null default 'open',
  created_at    timestamptz not null default now(),
  closed_at     timestamptz,
  constraint chat_rooms_status_check check (status in ('open', 'closed'))
);

create index chat_rooms_requester_idx on public.chat_rooms (requester_id);
create index chat_rooms_recipient_idx on public.chat_rooms (recipient_id);

alter table public.chat_rooms enable row level security;

-- Solo los dos participantes ven la sala.
create policy "chat_rooms_select_involved" on public.chat_rooms for select
  to authenticated using (
    (select auth.uid()) = requester_id or (select auth.uid()) = recipient_id
  );

-- La sala la crea el emisor de la conexion (al aceptarse). with check ata la
-- fila al usuario actual para que nadie cree salas a nombre de otros.
create policy "chat_rooms_insert_involved" on public.chat_rooms for insert
  to authenticated with check (
    (select auth.uid()) = requester_id or (select auth.uid()) = recipient_id
  );

-- Ambos pueden actualizar la sala (girar o revocar su llave, marcar cierre).
create policy "chat_rooms_update_involved" on public.chat_rooms for update
  to authenticated using (
    (select auth.uid()) = requester_id or (select auth.uid()) = recipient_id
  )
  with check (
    (select auth.uid()) = requester_id or (select auth.uid()) = recipient_id
  );

grant select, insert, update on public.chat_rooms to authenticated;
