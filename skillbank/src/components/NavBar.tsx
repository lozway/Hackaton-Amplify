"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/session";

export function NavBar() {
  const { user, loading, signOut } = useSession();
  const router = useRouter();

  async function handleSignOut() {
    await signOut();
    router.push("/");
  }

  return (
    <header className="nav">
      <div className="inner">
        <Link href="/" className="brand">
          🤝 SkillBank
        </Link>
        <nav>
          <Link href="/explore">Explorar</Link>
          {loading ? null : user ? (
            <>
              <Link href="/dashboard">Mi panel</Link>
              <Link href="/connections">Conexiones</Link>
              <button className="btn secondary" onClick={handleSignOut}>
                Salir
              </button>
            </>
          ) : (
            <Link href="/signin" className="btn">
              Entrar
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
