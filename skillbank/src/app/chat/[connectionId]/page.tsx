"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { useParams, useRouter } from "next/navigation";
import { backend } from "@/lib/backend";
import { useSession } from "@/lib/session";
import { ChatImage } from "@/components/ChatImage";
import type { ChatRoom, Message } from "@/lib/types";

const POLL_MS = 2500;

export default function ChatPage() {
  return (
    <Suspense
      fallback={<p className="muted" style={{ marginTop: "2rem" }}>Cargando chat…</p>}
    >
      <ChatRoomView />
    </Suspense>
  );
}

function ChatRoomView() {
  const params = useParams<{ connectionId: string }>();
  const connectionId = Number(params.connectionId);
  const router = useRouter();
  const { user, loading: sessionLoading } = useSession();

  const [room, setRoom] = useState<ChatRoom | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [text, setText] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!sessionLoading && !user) router.replace("/signin");
  }, [sessionLoading, user, router]);

  // Carga inicial de la sala por connection_id.
  const loadRoom = useCallback(async () => {
    const { data, error: err } = await backend()
      .from("chat_rooms")
      .select("*")
      .eq("connection_id", connectionId)
      .maybeSingle();
    if (err) {
      setError(err.message);
      setLoading(false);
      return;
    }
    if (!data) {
      setError("No tienes acceso a este chat o no existe.");
      setLoading(false);
      return;
    }
    setRoom(data as ChatRoom);
    setLoading(false);
  }, [connectionId]);

  useEffect(() => {
    if (!sessionLoading && user) void loadRoom();
  }, [sessionLoading, user, loadRoom]);

  // Polling: mensajes + estado de la sala (para reflejar las dos llaves).
  useEffect(() => {
    if (!room) return;
    let active = true;

    async function tick() {
      const [{ data: msgs }, { data: freshRoom }] = await Promise.all([
        backend()
          .from("messages")
          .select("*")
          .eq("room_id", room!.id)
          .order("created_at", { ascending: true }),
        backend().from("chat_rooms").select("*").eq("id", room!.id).maybeSingle(),
      ]);
      if (!active) return;
      if (msgs) setMessages(msgs as Message[]);
      if (freshRoom) setRoom(freshRoom as ChatRoom);
    }

    void tick();
    const timer = setInterval(tick, POLL_MS);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [room?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  async function send(e: FormEvent) {
    e.preventDefault();
    if (!room || (!text.trim() && !file)) return;
    setSending(true);
    setError(null);

    try {
      let imageKey: string | null = null;

      // 1. Si hay imagen, pedir URL prefirmada y subir a S3.
      if (file) {
        const presign = await fetch("/api/chat/upload-url", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ roomId: room.id, contentType: file.type }),
        });
        if (!presign.ok) {
          const j = await presign.json().catch(() => ({}));
          setError(j.error ?? "No se pudo preparar la subida.");
          return;
        }
        const { url, key } = await presign.json();
        const put = await fetch(url, {
          method: "PUT",
          headers: { "content-type": file.type },
          body: file,
        });
        if (!put.ok) {
          setError("Falló la subida de la imagen.");
          return;
        }
        imageKey = key;
      }

      // 2. Crear el mensaje (pending). RLS: autor + sala abierta.
      const { data: created, error: insErr } = await backend()
        .from("messages")
        .insert({
          room_id: room.id,
          body: text.trim() || null,
          image_key: imageKey,
        })
        .select()
        .maybeSingle();
      if (insErr || !created) {
        setError(insErr?.message ?? "No se pudo enviar el mensaje.");
        return;
      }

      // 3. Disparar moderación (Rekognition + Comprehend).
      const modRes = await fetch("/api/chat/moderate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ messageId: (created as Message).id }),
      });
      if (!modRes.ok) {
        const j = await modRes.json().catch(() => ({}));
        setError(
          j.error ?? "No se pudo verificar el mensaje. Aparecerá cuando se revise.",
        );
      }

      setText("");
      setFile(null);
      // Refrescar de inmediato (sin esperar al siguiente poll).
      const { data: msgs } = await backend()
        .from("messages")
        .select("*")
        .eq("room_id", room.id)
        .order("created_at", { ascending: true });
      if (msgs) setMessages(msgs as Message[]);
    } finally {
      setSending(false);
    }
  }

  // Mecanismo de dos llaves: girar/revocar mi llave; cerrar cuando ambas estan.
  async function toggleMyKey() {
    if (!room || !user) return;
    const iAmRequester = user.id === room.requester_id;
    const myField = iAmRequester ? "requester_closed" : "recipient_closed";
    const otherClosed = iAmRequester
      ? room.recipient_closed
      : room.requester_closed;
    const myNewValue = !(iAmRequester
      ? room.requester_closed
      : room.recipient_closed);

    // Si con mi llave girada ambas quedan en true, la sala pasa a 'closed'.
    const bothClosed = myNewValue && otherClosed;
    const patch: Record<string, unknown> = { [myField]: myNewValue };
    if (bothClosed) {
      patch.status = "closed";
      patch.closed_at = new Date().toISOString();
    } else {
      // Si alguien revoca, reabrir por si estaba marcada de cierre.
      patch.status = "open";
      patch.closed_at = null;
    }

    const { data, error: err } = await backend()
      .from("chat_rooms")
      .update(patch)
      .eq("id", room.id)
      .select()
      .maybeSingle();
    if (err) {
      setError(err.message);
      return;
    }
    if (data) setRoom(data as ChatRoom);
  }

  if (sessionLoading || loading)
    return <p className="muted" style={{ marginTop: "2rem" }}>Cargando chat…</p>;
  if (error && !room)
    return (
      <div className="card" style={{ marginTop: "2rem" }}>
        <div className="notice error">{error}</div>
      </div>
    );
  if (!room || !user) return null;

  const iAmRequester = user.id === room.requester_id;
  const myKey = iAmRequester ? room.requester_closed : room.recipient_closed;
  const otherKey = iAmRequester ? room.recipient_closed : room.requester_closed;
  const closed = room.status === "closed";

  return (
    <div style={{ maxWidth: 680, margin: "1.5rem auto" }}>
      <div className="row-between" style={{ marginBottom: "1rem" }}>
        <h1 style={{ margin: 0 }}>Chat de intercambio</h1>
        <button className="btn secondary" onClick={() => router.push("/connections")}>
          Volver
        </button>
      </div>

      {/* Mecanismo de dos llaves */}
      <div className="card">
        <strong>Cerrar el chat (dos llaves)</strong>
        <p className="muted" style={{ fontSize: "0.9rem" }}>
          El chat se cierra solo cuando <em>ambos</em> confirman que terminaron de
          explicarse la habilidad. Puedes revocar tu confirmación mientras la otra
          persona no haya confirmado.
        </p>
        <div className="row-between">
          <div>
            🔑 Tu llave:{" "}
            <strong style={{ color: myKey ? "var(--teach)" : "var(--muted)" }}>
              {myKey ? "Confirmada" : "Sin confirmar"}
            </strong>
            {"   "}·{"   "}
            🔑 La otra persona:{" "}
            <strong style={{ color: otherKey ? "var(--teach)" : "var(--muted)" }}>
              {otherKey ? "Confirmada" : "Sin confirmar"}
            </strong>
          </div>
          {!closed && (
            <button
              className={myKey ? "btn secondary" : "btn"}
              onClick={toggleMyKey}
            >
              {myKey ? "Revocar mi llave" : "Confirmar cierre"}
            </button>
          )}
        </div>
        {closed && (
          <div className="notice ok" style={{ marginTop: "0.75rem" }}>
            🔒 Chat cerrado. Ambos confirmaron el fin del intercambio.
          </div>
        )}
      </div>

      {/* Mensajes */}
      <div className="card" style={{ minHeight: 280 }}>
        {messages.length === 0 ? (
          <p className="muted">Aún no hay mensajes. Saluda y empieza a explicar tu habilidad.</p>
        ) : (
          messages.map((m) => {
            const mine = m.sender_id === user.id;
            return (
              <div
                key={m.id}
                style={{
                  textAlign: mine ? "right" : "left",
                  marginBottom: "0.75rem",
                }}
              >
                <div
                  style={{
                    display: "inline-block",
                    maxWidth: "80%",
                    padding: "0.6rem 0.85rem",
                    borderRadius: 12,
                    background: mine ? "var(--accent-strong)" : "var(--surface-2)",
                    color: mine ? "#04121c" : "var(--text)",
                    textAlign: "left",
                  }}
                >
                  {m.moderation_status === "rejected" ? (
                    <em className="muted">
                      Mensaje bloqueado por moderación
                      {mine && m.moderation_reason ? `: ${m.moderation_reason}` : ""}
                    </em>
                  ) : m.moderation_status === "pending" ? (
                    <em style={{ opacity: 0.7 }}>
                      {m.body}
                      {m.image_key ? " [imagen] " : ""} · revisando…
                    </em>
                  ) : (
                    <>
                      {m.body && <div>{m.body}</div>}
                      {m.image_key && <ChatImage imageKey={m.image_key} />}
                    </>
                  )}
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {error && <div className="notice error">{error}</div>}

      {/* Envío */}
      {closed ? (
        <div className="card muted">
          El chat está cerrado. No se pueden enviar más mensajes.
        </div>
      ) : (
        <form className="card" onSubmit={send}>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Escribe un mensaje para explicar tu habilidad…"
            style={{ marginBottom: "0.6rem" }}
          />
          <div className="row-between">
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              style={{ marginBottom: 0, flex: 1 }}
            />
            <button className="btn" type="submit" disabled={sending}>
              {sending ? "Enviando…" : "Enviar"}
            </button>
          </div>
          {file && (
            <div className="muted" style={{ fontSize: "0.85rem", marginTop: "0.4rem" }}>
              Imagen: {file.name} (se moderará antes de mostrarse)
            </div>
          )}
        </form>
      )}
    </div>
  );
}
