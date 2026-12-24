"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { backend } from "@/lib/backend";
import type { Skill, SkillKind } from "@/lib/types";

export function MySkills({ userId }: { userId: string }) {
  const [skills, setSkills] = useState<Skill[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("");
  const [kind, setKind] = useState<SkillKind>("teach");
  const [description, setDescription] = useState("");
  const [adding, setAdding] = useState(false);

  const load = useCallback(async () => {
    const { data, error: err } = await backend()
      .from("skills")
      .select("*")
      .eq("owner_id", userId)
      .order("created_at", { ascending: false });
    if (err) setError(err.message);
    else setSkills((data ?? []) as Skill[]);
    setLoading(false);
  }, [userId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function add(e: FormEvent) {
    e.preventDefault();
    setAdding(true);
    setError(null);
    const { error: err } = await backend()
      .from("skills")
      .insert({
        title,
        category: category || null,
        kind,
        description: description || null,
      })
      .select();
    setAdding(false);
    if (err) {
      setError(err.message);
      return;
    }
    setTitle("");
    setCategory("");
    setDescription("");
    setKind("teach");
    await load();
  }

  async function remove(id: number) {
    const { error: err } = await backend().from("skills").delete().eq("id", id).select();
    if (err) {
      setError(err.message);
      return;
    }
    setSkills((prev) => prev.filter((s) => s.id !== id));
  }

  return (
    <>
      <div className="card">
        <h3 style={{ marginTop: 0 }}>Publicar una habilidad</h3>
        {error && <div className="notice error">{error}</div>}
        <form onSubmit={add}>
          <label htmlFor="skill-title">¿Qué habilidad?</label>
          <input
            id="skill-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            placeholder="Ej. Guitarra acústica"
          />
          <div style={{ display: "flex", gap: "0.75rem" }}>
            <div style={{ flex: 1 }}>
              <label htmlFor="skill-cat">Categoría</label>
              <input
                id="skill-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Música, Idiomas…"
              />
            </div>
            <div style={{ flex: 1 }}>
              <label htmlFor="skill-kind">Tipo</label>
              <select
                id="skill-kind"
                value={kind}
                onChange={(e) => setKind(e.target.value as SkillKind)}
              >
                <option value="teach">La ofrezco (enseño)</option>
                <option value="learn">La busco (aprendo)</option>
              </select>
            </div>
          </div>
          <label htmlFor="skill-desc">Descripción</label>
          <textarea
            id="skill-desc"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Nivel, enfoque, qué esperas del intercambio…"
          />
          <button className="btn" type="submit" disabled={adding}>
            {adding ? "Publicando…" : "Publicar habilidad"}
          </button>
        </form>
      </div>

      {loading ? (
        <div className="card muted">Cargando tus habilidades…</div>
      ) : skills.length === 0 ? (
        <div className="card muted">
          Aún no has publicado habilidades. Agrega la primera arriba.
        </div>
      ) : (
        skills.map((s) => (
          <div className="card" key={s.id}>
            <div className="row-between">
              <div className="stack">
                <div>
                  <span className={`badge ${s.kind}`}>
                    {s.kind === "teach" ? "Enseño" : "Aprendo"}
                  </span>{" "}
                  <strong>{s.title}</strong>
                </div>
                {s.category && <div className="muted">{s.category}</div>}
                {s.description && <div>{s.description}</div>}
              </div>
              <button className="btn danger" onClick={() => remove(s.id)}>
                Eliminar
              </button>
            </div>
          </div>
        ))
      )}
    </>
  );
}
