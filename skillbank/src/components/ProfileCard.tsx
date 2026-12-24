"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { backend } from "@/lib/backend";
import type { Profile } from "@/lib/types";

export function ProfileCard({
  userId,
  defaultName,
}: {
  userId: string;
  defaultName: string;
}) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [displayName, setDisplayName] = useState(defaultName);
  const [headline, setHeadline] = useState("");
  const [bio, setBio] = useState("");
  const [location, setLocation] = useState("");

  const load = useCallback(async () => {
    const { data, error: err } = await backend()
      .from("profiles")
      .select("*")
      .eq("id", userId)
      .maybeSingle();
    if (err) setError(err.message);
    if (data) {
      const p = data as Profile;
      setDisplayName(p.display_name ?? defaultName);
      setHeadline(p.headline ?? "");
      setBio(p.bio ?? "");
      setLocation(p.location ?? "");
    }
    setLoading(false);
  }, [userId, defaultName]);

  useEffect(() => {
    void load();
  }, [load]);

  async function save(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    setError(null);
    const { error: err } = await backend()
      .from("profiles")
      .upsert(
        {
          id: userId,
          display_name: displayName,
          headline: headline || null,
          bio: bio || null,
          location: location || null,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "id" },
      )
      .select();
    setSaving(false);
    if (err) {
      setError(err.message);
      return;
    }
    setSaved(true);
  }

  if (loading) return <div className="card muted">Cargando perfil…</div>;

  return (
    <div className="card">
      {error && <div className="notice error">{error}</div>}
      {saved && <div className="notice ok">Perfil guardado.</div>}
      <form onSubmit={save}>
        <label htmlFor="dn">Nombre para mostrar</label>
        <input
          id="dn"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          required
        />
        <label htmlFor="hl">Titular</label>
        <input
          id="hl"
          value={headline}
          onChange={(e) => setHeadline(e.target.value)}
          placeholder="Ej. Diseñadora y profe de guitarra"
        />
        <label htmlFor="loc">Ubicación</label>
        <input
          id="loc"
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          placeholder="Ej. Bogotá, remoto"
        />
        <label htmlFor="bio">Sobre ti</label>
        <textarea
          id="bio"
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          placeholder="Cuéntale a otros qué te apasiona enseñar y aprender."
        />
        <button className="btn" type="submit" disabled={saving}>
          {saving ? "Guardando…" : "Guardar perfil"}
        </button>
      </form>
    </div>
  );
}
