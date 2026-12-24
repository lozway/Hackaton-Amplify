"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { backend } from "@/lib/backend";
import { useSession } from "@/lib/session";
import type { Profile, Skill, SkillKind } from "@/lib/types";

type Filter = "all" | SkillKind;

export default function ExplorePage() {
  const { user, loading: sessionLoading } = useSession();
  const [skills, setSkills] = useState<Skill[]>([]);
  const [profiles, setProfiles] = useState<Record<string, Profile>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");
  const [sentTo, setSentTo] = useState<Record<string, boolean>>({});

  const load = useCallback(async () => {
    setLoading(true);
    const { data: skillData, error: skillErr } = await backend()
      .from("skills")
      .select("*")
      .order("created_at", { ascending: false });
    if (skillErr) {
      setError(skillErr.message);
      setLoading(false);
      return;
    }
    const list = (skillData ?? []) as Skill[];
    setSkills(list);

    const { data: profData } = await backend().from("profiles").select("*");
    const map: Record<string, Profile> = {};
    for (const p of (profData ?? []) as Profile[]) map[p.id] = p;
    setProfiles(map);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!sessionLoading) void load();
  }, [sessionLoading, load]);

  const visible = useMemo(() => {
    return skills.filter((s) => {
      if (user && s.owner_id === user.id) return false; // ocultar las propias
      if (filter !== "all" && s.kind !== filter) return false;
      if (query) {
        const q = query.toLowerCase();
        const hay = `${s.title} ${s.category ?? ""} ${s.description ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [skills, user, filter, query]);

  async function connect(ownerId: string) {
    setError(null);
    const { error: err } = await backend()
      .from("connection_requests")
      .insert({
        recipient_id: ownerId,
        message: "Me interesa intercambiar habilidades contigo.",
      })
      .select();
    if (err) {
      // 409 por par duplicado = ya existe una solicitud
      if (err.code === "WRITE_CONFLICT") {
        setSentTo((p) => ({ ...p, [ownerId]: true }));
        return;
      }
      setError(err.message);
      return;
    }
    setSentTo((p) => ({ ...p, [ownerId]: true }));
  }

  if (sessionLoading || loading)
    return <p className="muted" style={{ marginTop: "2rem" }}>Cargando habilidades…</p>;

  return (
    <>
      <h1 style={{ marginTop: "1.5rem" }}>Explorar habilidades</h1>
      {!user && (
        <div className="notice ok">
          <Link href="/signin">Entra o regístrate</Link> para enviar solicitudes
          de conexión.
        </div>
      )}
      {error && <div className="notice error">{error}</div>}

      <div className="card">
        <div style={{ display: "flex", gap: "0.75rem", alignItems: "flex-end" }}>
          <div style={{ flex: 2 }}>
            <label htmlFor="q">Buscar</label>
            <input
              id="q"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Guitarra, inglés, Python…"
              style={{ marginBottom: 0 }}
            />
          </div>
          <div style={{ flex: 1 }}>
            <label htmlFor="f">Tipo</label>
            <select
              id="f"
              value={filter}
              onChange={(e) => setFilter(e.target.value as Filter)}
              style={{ marginBottom: 0 }}
            >
              <option value="all">Todas</option>
              <option value="teach">Que enseñan</option>
              <option value="learn">Que buscan aprender</option>
            </select>
          </div>
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="card muted">No hay habilidades que coincidan.</div>
      ) : (
        visible.map((s) => {
          const owner = profiles[s.owner_id];
          const already = sentTo[s.owner_id];
          return (
            <div className="card" key={s.id}>
              <div className="row-between">
                <div className="stack">
                  <div>
                    <span className={`badge ${s.kind}`}>
                      {s.kind === "teach" ? "Enseña" : "Busca aprender"}
                    </span>{" "}
                    <strong>{s.title}</strong>
                  </div>
                  {s.category && <div className="muted">{s.category}</div>}
                  {s.description && <div>{s.description}</div>}
                  <div className="muted" style={{ fontSize: "0.85rem" }}>
                    Por {owner?.display_name ?? "Usuario"}
                    {owner?.headline ? ` — ${owner.headline}` : ""}
                  </div>
                </div>
                {user && (
                  <button
                    className="btn"
                    disabled={already}
                    onClick={() => connect(s.owner_id)}
                  >
                    {already ? "Solicitud enviada" : "Conectar"}
                  </button>
                )}
              </div>
            </div>
          );
        })
      )}
    </>
  );
}
