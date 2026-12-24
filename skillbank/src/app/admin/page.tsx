"use client";

import { useEffect, useState } from "react";

type AdminUser = {
  id: string;
  email?: string;
  name?: string;
  emailVerified: boolean;
  createdAt?: string;
};

export default function AdminPage() {
  const [users, setUsers] = useState<AdminUser[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const res = await fetch("/api/admin/users");
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        setError(
          res.status === 403
            ? "Esta página es solo para el administrador."
            : (j.error ?? "No se pudo cargar la lista."),
        );
        return;
      }
      const j = await res.json();
      setUsers(j.users);
    })();
  }, []);

  return (
    <>
      <h1 style={{ marginTop: "1.5rem" }}>Usuarios y verificación de correo</h1>
      {error && <div className="notice error">{error}</div>}
      {!users && !error && <p className="muted">Cargando…</p>}
      {users && (
        <div className="card">
          <p className="muted">{users.length} usuario(s)</p>
          {users.map((u) => (
            <div
              key={u.id}
              className="row-between"
              style={{
                padding: "0.6rem 0",
                borderBottom: "1px solid var(--border)",
              }}
            >
              <div>
                <strong>{u.name || "—"}</strong>
                <div className="muted" style={{ fontSize: "0.85rem" }}>
                  {u.email}
                </div>
              </div>
              <span className={`badge ${u.emailVerified ? "teach" : "learn"}`}>
                {u.emailVerified ? "Verificado" : "Sin verificar"}
              </span>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
