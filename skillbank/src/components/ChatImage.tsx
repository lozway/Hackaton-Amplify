"use client";

import { useEffect, useState } from "react";

// Resuelve la URL prefirmada de lectura para una imagen aprobada y la muestra.
export function ChatImage({ imageKey }: { imageKey: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      const res = await fetch(
        `/api/chat/image?key=${encodeURIComponent(imageKey)}`,
      );
      if (!active) return;
      if (!res.ok) {
        setFailed(true);
        return;
      }
      const { url } = await res.json();
      setUrl(url);
    })();
    return () => {
      active = false;
    };
  }, [imageKey]);

  if (failed) return <div className="muted">No se pudo cargar la imagen.</div>;
  if (!url) return <div className="muted">Cargando imagen…</div>;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={url}
      alt="Imagen del chat"
      style={{ maxWidth: "100%", borderRadius: 8, marginTop: 6 }}
    />
  );
}
