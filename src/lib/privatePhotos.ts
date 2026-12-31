import { useEffect, useState } from "react";
import { supabase } from "./supabase";
import type { PhotoUsage } from "./photoLimits";
import { isR2Photo } from "./photoPath";

export async function requestPhotos<T>(body: object): Promise<T> {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) throw new Error("Iniciá sesión para acceder a las fotos.");
  const response = await fetch("/api/photos", {
    method: "POST",
    headers: { Authorization: "Bearer " + session.access_token, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (response.status === 429) {
    const { message } = await response.json();
    throw new Error(message || "Límite de fotos alcanzado.");
  }
  if (!response.ok) throw new Error("No se pudo acceder a las fotos (" + response.status + ").");
  return response.json();
}

export function getPhotoUsage() {
  return requestPhotos<PhotoUsage>({ action: "usage" });
}

export async function removePrivatePhoto(path: string) {
  try {
    await requestPhotos({ action: "remove", path });
  } catch {
    console.warn("Quedó una foto pendiente de limpieza en R2.");
  }
}

async function encode(source: ImageBitmap, thumbnail: boolean) {
  const canvas = document.createElement("canvas");
  const { width, height } = source;
  const side = Math.min(width, height);
  const scale = Math.min(1, 1600 / Math.max(width, height));
  canvas.width = thumbnail ? 160 : Math.max(1, Math.round(width * scale));
  canvas.height = thumbnail ? 160 : Math.max(1, Math.round(height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No se pudo preparar la imagen.");
  if (thumbnail) {
    ctx.drawImage(source, (width - side) / 2, (height - side) / 2, side, side, 0, 0, 160, 160);
  } else {
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  }
  for (const quality of thumbnail ? [0.75, 0.6] : [0.84, 0.75, 0.65, 0.55]) {
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/webp", quality));
    if (blob?.type !== "image/webp") throw new Error("El navegador no pudo generar una foto WebP.");
    if (blob.size <= (thumbnail ? 50000 : quality === 0.55 ? 500000 : 180000)) return blob;
  }
  throw new Error("La foto es demasiado grande. Probá con una de menor resolución.");
}

export async function uploadPrivatePhoto(file: File, owner: string, replace?: string) {
  const image = await createImageBitmap(file);
  let full: Blob, small: Blob;
  try {
    full = await encode(image, false);
    small = await encode(image, true);
  } finally {
    image.close();
  }
  const { path, urls } = await requestPhotos<{ path: string; urls: string[] }>({
    action: "upload", owner, replace, size: full.size, thumb: small.size,
  });
  const results = await Promise.allSettled([full, small].map((body, i) =>
    fetch(urls[i], { method: "PUT", headers: { "Content-Type": body.type }, body })
  ));
  if (results.some(r => r.status === "rejected" || !r.value.ok)) {
    await removePrivatePhoto(path);
    throw new Error("No se pudo subir la foto y su miniatura. Volvé a intentar.");
  }
  return path;
}

export async function readPhotos(paths: string[], thumbnail = false) {
  const unique = [...new Set(paths.filter(isR2Photo))];
  const urls: Record<string, string> = {};
  for (let i = 0; i < unique.length; i += 40) {
    Object.assign(urls, await requestPhotos<Record<string, string>>({
      action: "read", paths: unique.slice(i, i + 40), thumbnail,
    }));
  }
  return urls;
}

// Group thumbnails mounted in the same render into one authorization request.
type Pending = { path: string; resolve: (url: string | null) => void };
const queues: Pending[][] = [[], []];

function enqueue(path: string, thumbnail: boolean) {
  const queue = queues[Number(thumbnail)];
  return new Promise<string | null>(resolve => {
    queue.push({ path, resolve });
    if (queue.length > 1) return;
    setTimeout(async () => {
      const group = queue.splice(0);
      const urls = await readPhotos(group.map(item => item.path), thumbnail).catch(() => null);
      for (const item of group) item.resolve(urls?.[item.path] ?? null);
    }, 0);
  });
}

export function usePhotoUrl(path: string | null, thumbnail = false) {
  const [result, setResult] = useState<{ path: string; url: string | null }>();
  useEffect(() => {
    if (!path || !isR2Photo(path)) return;
    let active = true;
    const update = () => enqueue(path, thumbnail).then(url => {
      if (active) setResult({ path, url });
    });
    void update();
    return () => { active = false; };
  }, [path, thumbnail]);
  if (!isR2Photo(path)) return path;
  return result?.path === path ? result?.url : undefined;
}
