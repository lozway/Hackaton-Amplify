import { NextRequest, NextResponse } from "next/server";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { getRequestUser, adminBackend } from "@/lib/server-backend";

const region = process.env.BUCKET_REGION ?? "us-east-1";
const bucket = process.env.BUCKET_NAME!;
const s3 = new S3Client({ region });

const ALLOWED = ["image/jpeg", "image/png", "image/webp", "image/gif"];

// Devuelve una URL prefirmada para subir una imagen a S3, solo si el usuario
// esta autenticado y pertenece a la sala de chat indicada.
export async function POST(request: NextRequest) {
  const user = await getRequestUser();
  if (!user) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const { roomId, contentType } = await request.json().catch(() => ({}));
  if (!roomId || typeof roomId !== "number") {
    return NextResponse.json({ error: "roomId requerido" }, { status: 400 });
  }
  if (!ALLOWED.includes(contentType)) {
    return NextResponse.json(
      { error: "Tipo de imagen no permitido" },
      { status: 400 },
    );
  }

  // Verificar que el usuario participa en la sala (service_role, lectura confiable).
  const { data: room } = await adminBackend()
    .from("chat_rooms")
    .select("id, requester_id, recipient_id, status")
    .eq("id", roomId)
    .maybeSingle();

  if (
    !room ||
    (room.requester_id !== user.id && room.recipient_id !== user.id)
  ) {
    return NextResponse.json({ error: "Sala no encontrada" }, { status: 404 });
  }
  if (room.status !== "open") {
    return NextResponse.json({ error: "El chat está cerrado" }, { status: 409 });
  }

  const ext = contentType.split("/")[1];
  const key = `chat/${roomId}/${crypto.randomUUID()}.${ext}`;

  const url = await getSignedUrl(
    s3,
    new PutObjectCommand({ Bucket: bucket, Key: key, ContentType: contentType }),
    { expiresIn: 120 },
  );

  return NextResponse.json({ url, key });
}
