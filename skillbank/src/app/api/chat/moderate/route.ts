import { NextRequest, NextResponse } from "next/server";
import { getRequestUser, adminBackend } from "@/lib/server-backend";
import { moderateImage, moderateText, type ModerationResult } from "@/lib/moderation";

// Modera un mensaje recien creado (texto y/o imagen) y escribe su veredicto.
// La escritura usa service_role (bypassa RLS), por lo que el autor no puede
// aprobar su propio contenido: solo este handler decide.
export async function POST(request: NextRequest) {
  const user = await getRequestUser();
  if (!user) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const { messageId } = await request.json().catch(() => ({}));
  if (!messageId || typeof messageId !== "number") {
    return NextResponse.json({ error: "messageId requerido" }, { status: 400 });
  }

  const admin = adminBackend();

  // Leer el mensaje (service_role). Verificar que el solicitante es el autor y
  // que sigue pendiente (no re-moderar).
  const { data: msg } = await admin
    .from("messages")
    .select("id, sender_id, body, image_key, moderation_status")
    .eq("id", messageId)
    .maybeSingle();

  if (!msg) {
    return NextResponse.json({ error: "Mensaje no encontrado" }, { status: 404 });
  }
  if (msg.sender_id !== user.id) {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }
  if (msg.moderation_status !== "pending") {
    return NextResponse.json({ status: msg.moderation_status });
  }

  // Moderar imagen y texto. Basta con que uno falle para rechazar.
  // Si un servicio de moderacion lanza excepcion, se registra y el mensaje se
  // rechaza por precaucion (no se muestra contenido sin revisar), en vez de
  // quedar colgado en 'pending' para siempre.
  let verdict: ModerationResult = { approved: true };
  try {
    if (msg.image_key) {
      const img = await moderateImage(msg.image_key);
      if (!img.approved) verdict = img;
    }
    if (verdict.approved && msg.body) {
      const txt = await moderateText(msg.body);
      if (!txt.approved) verdict = txt;
    }
  } catch (e) {
    console.error("[moderate] fallo del servicio de moderación:", e);
    verdict = {
      approved: false,
      reason: "No se pudo verificar el contenido. Intenta de nuevo.",
    };
  }

  const status = verdict.approved ? "approved" : "rejected";
  const reason = verdict.approved ? null : verdict.reason;

  const { error } = await admin
    .from("messages")
    .update({ moderation_status: status, moderation_reason: reason })
    .eq("id", messageId)
    .select();

  if (error) {
    console.error("[moderate] fallo al actualizar el mensaje:", error.message);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ status, reason });
}
