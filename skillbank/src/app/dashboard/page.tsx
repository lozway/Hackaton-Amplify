"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/session";
import { ProfileCard } from "@/components/ProfileCard";
import { MySkills } from "@/components/MySkills";

export default function DashboardPage() {
  const { user, loading } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) router.replace("/signin");
  }, [loading, user, router]);

  if (loading) return <p className="muted" style={{ marginTop: "2rem" }}>Cargando…</p>;
  if (!user) return null;

  return (
    <>
      <h1 style={{ marginTop: "1.5rem" }}>Mi panel</h1>
      <p className="muted">Hola{user.name ? `, ${user.name}` : ""}. Gestiona tu perfil y tus habilidades.</p>

      <h2 className="section">Tu perfil</h2>
      <ProfileCard userId={user.id} defaultName={user.name ?? ""} />

      <h2 className="section">Tus habilidades</h2>
      <MySkills userId={user.id} />
    </>
  );
}
