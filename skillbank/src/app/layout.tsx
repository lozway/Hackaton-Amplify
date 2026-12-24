import type { Metadata } from "next";
import "./globals.css";
import { SessionProvider } from "@/lib/session";
import { NavBar } from "@/components/NavBar";

export const metadata: Metadata = {
  title: "SkillBank — Banco de Habilidades",
  description:
    "Publica lo que sabes hacer y conecta con alguien para enseñarse mutuamente.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es">
      <body>
        <SessionProvider>
          <NavBar />
          <main className="container">{children}</main>
        </SessionProvider>
      </body>
    </html>
  );
}
