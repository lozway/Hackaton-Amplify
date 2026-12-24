import { NextRequest, NextResponse } from "next/server";
import { createServerAdmin } from "@aws-amplifygen3/auth-js/server";
import { getRequestUser } from "@/lib/server-backend";

const backendUrl = process.env.AMPLIFY_BACKEND_URL!;

// Correo del administrador (tu cuenta). Solo este usuario puede ver la lista.
const ADMIN_EMAIL = "juandiegolozada123@gmail.com";

// Lista los usuarios con su estado de verificacion de correo. Protegido: solo
// el administrador (por correo) puede consultarlo.
export async function GET(request: NextRequest) {
  request.headers.get("x-noop"); // hace el handler dinamico

  const me = await getRequestUser();
  if (!me) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }
  if (me.email?.toLowerCase() !== ADMIN_EMAIL.toLowerCase()) {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }

  const admin = createServerAdmin({ baseUrl: `${backendUrl}/auth` });
  const { data, error } = await admin.listUsers({ limit: 100, offset: 0 });
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Normalizamos solo los campos de interes (sin exponer datos sensibles).
  type RawUser = {
    id: string;
    email?: string;
    name?: string;
    emailVerified?: boolean;
    email_verified?: boolean;
    createdAt?: string;
    created_at?: string;
  };
  const users = (data?.users ?? []).map((u: RawUser) => ({
    id: u.id,
    email: u.email,
    name: u.name,
    emailVerified: u.emailVerified ?? u.email_verified ?? false,
    createdAt: u.createdAt ?? u.created_at,
  }));

  return NextResponse.json({ total: data?.total ?? users.length, users });
}
