"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { backend } from "@/lib/backend";
import { useSession } from "@/lib/session";

type Mode = "signin" | "signup";

export default function SignInPage() {
  const router = useRouter();
  const { refresh } = useSession();
  const [mode, setMode] = useState<Mode>("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  // Cuando el login falla por correo sin verificar, mostramos reenviar.
  const [needsVerify, setNeedsVerify] = useState(false);

  // El enlace del correo de verificacion vuelve a la app (origen de confianza).
  const callbackURL =
    typeof window !== "undefined" ? `${window.location.origin}/signin` : undefined;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setNeedsVerify(false);
    setBusy(true);
    try {
      if (mode === "signup") {
        const { error: upErr } = await backend().auth.signUp.email({
          email,
          password,
          name,
          callbackURL,
        });
        if (upErr) {
          setError(mapError(upErr.code, upErr.message));
          return;
        }
        // Con verificacion activa, el signup NO inicia sesion: hay que confirmar
        // el correo primero. Avisamos y cambiamos a modo entrar.
        setInfo(
          `Te enviamos un correo de verificación a ${email}. Ábrelo y confirma tu cuenta antes de entrar.`,
        );
        setMode("signin");
        setPassword("");
        return;
      }

      const { error: inErr } = await backend().auth.signIn.email({
        email,
        password,
      });
      if (inErr) {
        if (inErr.code === "EMAIL_NOT_VERIFIED") {
          setNeedsVerify(true);
          setError(
            "Tu correo aún no está verificado. Revisa tu bandeja o reenvía el enlace.",
          );
          return;
        }
        setError(mapError(inErr.code, inErr.message));
        return;
      }
      await refresh();
      router.push("/dashboard");
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    setError(null);
    setInfo(null);
    setBusy(true);
    try {
      const { error: rErr } = await backend().auth.resendVerificationEmail({
        email,
        callbackURL,
      });
      if (rErr) {
        setError(mapError(rErr.code, rErr.message));
        return;
      }
      setNeedsVerify(false);
      setInfo(`Reenviamos el correo de verificación a ${email}.`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="center-narrow">
      <div className="card">
        <h1>{mode === "signin" ? "Entrar" : "Crear cuenta"}</h1>
        <p className="muted">
          {mode === "signin"
            ? "Accede para gestionar tus habilidades y conexiones."
            : "Regístrate para publicar habilidades y conectar con otros."}
        </p>

        {info && <div className="notice ok">{info}</div>}
        {error && <div className="notice error">{error}</div>}
        {needsVerify && (
          <button
            className="btn secondary"
            onClick={resend}
            disabled={busy || !email}
            style={{ marginBottom: "0.9rem" }}
          >
            Reenviar correo de verificación
          </button>
        )}

        <form onSubmit={handleSubmit}>
          {mode === "signup" && (
            <>
              <label htmlFor="name">Nombre para mostrar</label>
              <input
                id="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                placeholder="Ej. Ana Pérez"
              />
            </>
          )}
          <label htmlFor="email">Correo</label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            placeholder="tu@correo.com"
          />
          <label htmlFor="password">Contraseña</label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={8}
            placeholder="Mínimo 8 caracteres"
          />
          <button className="btn" type="submit" disabled={busy} style={{ width: "100%" }}>
            {busy
              ? "Procesando…"
              : mode === "signin"
                ? "Entrar"
                : "Crear cuenta"}
          </button>
        </form>

        <p className="muted" style={{ marginTop: "1rem", textAlign: "center" }}>
          {mode === "signin" ? "¿No tienes cuenta?" : "¿Ya tienes cuenta?"}{" "}
          <button
            onClick={() => {
              setMode(mode === "signin" ? "signup" : "signin");
              setError(null);
              setInfo(null);
              setNeedsVerify(false);
            }}
            style={{
              background: "none",
              border: "none",
              color: "var(--accent)",
              cursor: "pointer",
              padding: 0,
              font: "inherit",
            }}
          >
            {mode === "signin" ? "Regístrate" : "Entra"}
          </button>
        </p>
      </div>
    </div>
  );
}

function mapError(code: string | undefined, message: string): string {
  switch (code) {
    case "INVALID_EMAIL_OR_PASSWORD":
      return "Correo o contraseña incorrectos.";
    case "PASSWORD_TOO_SHORT":
      return "La contraseña debe tener al menos 8 caracteres.";
    case "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL":
      return "Ya existe una cuenta con ese correo. Intenta entrar.";
    case "EMAIL_NOT_VERIFIED":
      return "Tu correo aún no está verificado. Revisa tu bandeja.";
    case "over_request_rate_limit":
      return "Demasiados intentos. Espera un minuto e intenta de nuevo.";
    default:
      return message || "Ocurrió un error. Intenta de nuevo.";
  }
}
