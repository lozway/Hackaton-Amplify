import Link from "next/link";

export default function Home() {
  return (
    <>
      <section className="hero">
        <h1>Enseña lo que sabes. Aprende lo que quieres.</h1>
        <p>
          SkillBank es un banco de habilidades: publica una habilidad que
          dominas y conéctate con alguien que quiera aprenderla, mientras tú
          aprendes algo nuevo a cambio. Un intercambio, sin dinero de por medio.
        </p>
        <div style={{ display: "flex", gap: "0.75rem", justifyContent: "center" }}>
          <Link href="/signin" className="btn">
            Empezar gratis
          </Link>
          <Link href="/explore" className="btn secondary">
            Ver habilidades
          </Link>
        </div>
      </section>

      <section className="grid">
        <div className="card">
          <h3>1. Crea tu perfil</h3>
          <p className="muted">
            Cuenta quién eres en una línea. Tardas menos de un minuto.
          </p>
        </div>
        <div className="card">
          <h3>2. Publica habilidades</h3>
          <p className="muted">
            Marca lo que <strong>ofreces enseñar</strong> y lo que{" "}
            <strong>quieres aprender</strong>.
          </p>
        </div>
        <div className="card">
          <h3>3. Conecta e intercambia</h3>
          <p className="muted">
            Encuentra a alguien compatible y envía una solicitud para
            enseñarse mutuamente.
          </p>
        </div>
      </section>
    </>
  );
}
