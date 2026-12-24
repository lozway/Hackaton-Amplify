-- create messages
-- Mensajes de una sala de chat. Pueden ser texto, imagen (image_key en S3) o ambos.
-- La moderacion (Rekognition para imagen, Comprehend para texto) marca cada mensaje
-- como 'approved' o 'rejected'; el chat solo muestra los 'approved' a la otra persona.
create table public.messages (
  id            bigint generated always as identity primary key,
  room_id       bigint not null references public.chat_rooms(id) on delete cascade,
  sender_id     text not null default auth.uid() references auth."user"(id) on delete cascade,
  body          text,                                 -- texto del mensaje (opcional si hay imagen)
  image_key     text,                                 -- clave del objeto en S3 (opcional)
  moderation_status text not null default 'pending',  -- 'pending' | 'approved' | 'rejected'
  moderation_reason text,                             -- etiqueta/motivo si fue rechazado
  created_at    timestamptz not null default now(),
  constraint messages_moderation_check check (moderation_status in ('pending', 'approved', 'rejected')),
  constraint messages_has_content check (body is not null or image_key is not null)
);

create index messages_room_idx on public.messages (room_id, created_at);

alter table public.messages enable row level security;

-- Lectura: eres participante de la sala Y (el mensaje esta aprobado O eres el autor).
-- Asi cada quien ve sus propios mensajes mientras se moderan, pero a la contraparte
-- solo le llegan los aprobados.
create policy "messages_select_room_members" on public.messages for select
  to authenticated using (
    exists (
      select 1 from public.chat_rooms r
      where r.id = messages.room_id
        and ((select auth.uid()) = r.requester_id or (select auth.uid()) = r.recipient_id)
    )
    and (moderation_status = 'approved' or sender_id = (select auth.uid()))
  );

-- Insercion: solo el autor, solo en una sala donde participa y que sigue ABIERTA.
-- Cuando las dos llaves cierran la sala (status='closed'), nadie puede enviar mas.
create policy "messages_insert_in_open_room" on public.messages for insert
  to authenticated with check (
    sender_id = (select auth.uid())
    and exists (
      select 1 from public.chat_rooms r
      where r.id = messages.room_id
        and r.status = 'open'
        and ((select auth.uid()) = r.requester_id or (select auth.uid()) = r.recipient_id)
    )
  );

-- El autor puede borrar su propio mensaje.
create policy "messages_delete_own" on public.messages for delete
  to authenticated using (sender_id = (select auth.uid()));

grant select, insert, delete on public.messages to authenticated;
