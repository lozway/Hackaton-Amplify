import { NextRequest, NextResponse } from "next/server";
import { S3Client, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { getRequestUser, adminBackend } from "@/lib/server-backend";

const region = process.env.BUCKET_REGION ?? "us-east-1";
const bucket = process.env.BUCKET_NAME!;
const s3 = new S3Client({ region });

// Devuelve una URL prefirmada de lectura para una imagen de un mensaje APROBADO,
// solo si el usuario participa en la sala de ese mensaje.
export async function GET(request: NextRequest) {
  const user = await getRequestUser();
  if (!user) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const key = request.nextUrl.searchParams.get("key");
  if (!key) {
    return NextResponse.json({ error: "key requerido" }, { status: 400 });
  }

  // Buscar el mensaje por su image_key y validar aprobacion + pertenencia a sala.
  const { data: msg } = await adminBackend()
    .from("messages")
    .select("id, room_id, image_key, moderation_status")
    .eq("image_key", key)
    .maybeSingle();

  if (!msg || msg.moderation_status !== "approved") {
    return NextResponse.json({ error: "No disponible" }, { status: 404 });
  }

  const { data: room } = await adminBackend()
    .from("chat_rooms")
    .select("requester_id, recipient_id")
    .eq("id", msg.room_id)
    .maybeSingle();

  if (
    !room ||
    (room.requester_id !== user.id && room.recipient_id !== user.id)
  ) {
    return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  }

  const url = await getSignedUrl(
    s3,
    new GetObjectCommand({ Bucket: bucket, Key: key }),
    { expiresIn: 300 },
  );

  return NextResponse.json({ url });
}
