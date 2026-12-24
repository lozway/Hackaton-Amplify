"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { backend } from "@/lib/backend";
import { openOrCreateRoom } from "@/lib/chat";
import { useSession } from "@/lib/session";
import type {
  ChatRoom,
  ConnectionRequest,
  ConnectionStatus,
  Profile,
} from "@/lib/types";

const STATUS_LABEL: Record<ConnectionStatus, string> = {
  pending: "Pendiente",
  accepted: "Aceptada",
  declined: "Rechazada",
};

export default function ConnectionsPage() {
  const { user, loading: sessionLoading } = useSession();
  const router = useRouter();
  const [requests, setRequests] = useState<ConnectionRequest[]>([]);
  const [profiles, setProfiles] = useState<Record<string, Profile>>({});
  // Mapa connection_id -> sala, para saber que conexiones estan archivadas (chat cerrado).
  const [rooms, setRooms] = useState<Record<number, ChatRoom>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!sessionLoading && !user) router.replace("/signin");
  }, [sessionLoading, user, router]);

  const load = useCallback(async () => {
    setLoading(true);
    // RLS ya limita a las solicitudes donde soy emisor o receptor.
    const { data, error: err } = await backend()
      .from("connection_requests")
      .select("*")
      .order("created_at", { ascending: false });
    if (err) {
      setError(err.message);
      setLoading(false);
      return;
    }
    setRequests((data ?? []) as ConnectionRequest[]);

    const { data: profData } = await backend().from("profiles").select("*");
    const pmap: Record<string, Profile> = {};
    for (const p of (profData ?? []) as Profile[]) pmap[p.id] = p;
    setProfiles(pmap);

    // Cargar salas para clasificar activas vs archivadas.
    const { data: roomData } = await backend().from("chat_rooms").select("*");
    const rmap: Record<number, ChatRoom> = {};
    for (const r of (roomData ?? []) as ChatRoom[]) rmap[r.connection_id] = r;
    setRooms(rmap);

    setLoading(false);
  }, []);

  useEffect(() => {
    if (!sessionLoading && user) void load();
  }, [sessionLoading, user, load]);

  async function respond(id: number, status: ConnectionStatus) {
    const { error: err } = await backend()
      .from("connection_requests")
      .update({ status })
      .eq("id", id)
      .select();
    if (err) {
      setError(err.message);
      return;
    }
    setRequests((prev) =>
      prev.map((r) => (r.id === id ? { ...r, status } : r)),
    );
  }

  async function cancel(id: number) {
    const { error: err } = await backend()
      .from("connection_requests")
      .delete()
      .eq("id", id)
      .select();
    if (err) {
      setError(err.message);
      return;
    }
    setRequests((prev) => prev.filter((r) => r.id !== id));
  }

  async function goToChat(r: ConnectionRequest) {
    const res = await openOrCreateRoom(r);
    if ("error" in res) {
      setError(res.error);
      return;
    }
    router.push(`/chat/${r.id}`);
  }

  if (sessionLoading || !user)
    return <p className="muted" style={{ marginTop: "2rem" }}>Cargando…</p>;

  // Una conexion esta archivada si su sala existe y esta cerrada (dos llaves giradas).
  const isArchived = (r: ConnectionRequest) =>
    rooms[r.id]?.status === "closed";

  const accepted = requests.filter((r) => r.status === "accepted");
  const received = requests.filter(
    (r) => r.recipient_id === user.id && r.status !== "accepted",
  );
  const sent = requests.filter(
    (r) => r.requester_id === user.id && r.status !== "accepted",
  );
  const active = accepted.filter((r) => !isArchived(r));
  const archived = accepted.filter((r) => isArchived(r));

  const otherOf = (r: ConnectionRequest) =>
    r.requester_id === user.id
      ? profiles[r.recipient_id]
      : profiles[r.requester_id];

  return (
    <>
      <h1 style={{ marginTop: "1.5rem" }}>Conexiones</h1>
      {error && <div className="notice error">{error}</div>}

      {/* Conexiones activas (chat abierto) */}
      <h2 className="section">Conexiones activas</h2>
      {loading ? (
        <div className="card muted">Cargando…</div>
      ) : active.length === 0 ? (
        <div className="card muted">
          No tienes conexiones activas. Acepta una solicitud o conéctate desde{" "}
          <strong>Explorar</strong>.
        </div>
      ) : (
        active.map((r) => {
          const who = otherOf(r);
          return (
            <div className="card" key={r.id}>
              <div className="row-between">
                <div className="stack">
                  <strong>{who?.display_name ?? "Usuario"}</strong>
                  {who?.headline && <div className="muted">{who.headline}</div>}
                </div>
                <button className="btn" onClick={() => goToChat(r)}>
                  Abrir chat
                </button>
              </div>
            </div>
          );
        })
      )}

      {/* Solicitudes recibidas pendientes/rechazadas */}
      <h2 className="section">Solicitudes recibidas</h2>
      {loading ? (
        <div className="card muted">Cargando…</div>
      ) : received.length === 0 ? (
        <div className="card muted">No tienes solicitudes pendientes.</div>
      ) : (
        received.map((r) => {
          const who = profiles[r.requester_id];
          return (
            <div className="card" key={r.id}>
              <div className="row-between">
                <div className="stack">
                  <strong>{who?.display_name ?? "Usuario"}</strong>
                  {who?.headline && <div className="muted">{who.headline}</div>}
                  {r.message && <div>“{r.message}”</div>}
                  <div className="muted" style={{ fontSize: "0.85rem" }}>
                    Estado: {STATUS_LABEL[r.status]}
                  </div>
                </div>
                {r.status === "pending" && (
                  <div style={{ display: "flex", gap: "0.5rem" }}>
                    <button className="btn" onClick={() => respond(r.id, "accepted")}>
                      Aceptar
                    </button>
                    <button
                      className="btn secondary"
                      onClick={() => respond(r.id, "declined")}
                    >
                      Rechazar
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })
      )}

      {/* Solicitudes enviadas pendientes/rechazadas */}
      <h2 className="section">Solicitudes enviadas</h2>
      {loading ? (
        <div className="card muted">Cargando…</div>
      ) : sent.length === 0 ? (
        <div className="card muted">
          No has enviado solicitudes. Ve a <strong>Explorar</strong> para conectar.
        </div>
      ) : (
        sent.map((r) => {
          const who = profiles[r.recipient_id];
          return (
            <div className="card" key={r.id}>
              <div className="row-between">
                <div className="stack">
                  <strong>Para: {who?.display_name ?? "Usuario"}</strong>
                  <div className="muted" style={{ fontSize: "0.85rem" }}>
                    Estado: {STATUS_LABEL[r.status]}
                  </div>
                </div>
                {r.status === "pending" && (
                  <button className="btn danger" onClick={() => cancel(r.id)}>
                    Cancelar
                  </button>
                )}
              </div>
            </div>
          );
        })
      )}

      {/* Archivados (chat cerrado por ambas partes) */}
      <h2 className="section">Archivados</h2>
      {loading ? (
        <div className="card muted">Cargando…</div>
      ) : archived.length === 0 ? (
        <div className="card muted">
          Aquí aparecerán los intercambios que ambos cerraron con las dos llaves.
        </div>
      ) : (
        archived.map((r) => {
          const who = otherOf(r);
          return (
            <div className="card" key={r.id}>
              <div className="row-between">
                <div className="stack">
                  <strong>🔒 {who?.display_name ?? "Usuario"}</strong>
                  <div className="muted" style={{ fontSize: "0.85rem" }}>
                    Intercambio finalizado
                  </div>
                </div>
                <button className="btn secondary" onClick={() => goToChat(r)}>
                  Ver historial
                </button>
              </div>
            </div>
          );
        })
      )}
    </>
  );
}
