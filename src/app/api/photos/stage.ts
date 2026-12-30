import { createHash } from "node:crypto";
import type { AwsClient } from "aws4fetch";

export class StageError extends Error {}

export async function stagePhoto(client: AwsClient, base: string, owner: string, source: string) {
  const url = URL.parse(source);
  const bucket = "/storage/v1/object/public/plant-photos/";
  if (!url || url.origin !== new URL(process.env.NEXT_PUBLIC_SUPABASE_URL!).origin ||
      !url.pathname.startsWith(bucket) || url.username || url.password) {
    throw new StageError("El enlace no pertenece al almacenamiento de fotos de Supabase.");
  }
  // Older public uploads used photos/<timestamp>-<original filename>.
  const [folder, file, ...rest] = url.pathname.slice(bucket.length).split("/");
  let name = "";
  try { name = decodeURIComponent(file || ""); } catch { /* invalid filename */ }
  if ((folder !== owner && !(folder === "photos" && /^\d+-/.test(name))) ||
      rest.length || !name || /[\/\\%\x00-\x1f]/.test(name) || name === "." || name === "..") {
    throw new StageError("La carpeta o el nombre de la foto no coinciden con los formatos del herbario.");
  }
  const original = await fetch(url.origin + url.pathname, { redirect: "error", cache: "no-store" })
    .catch(() => { throw new StageError("No se pudo conectar con Supabase Storage."); });
  if (!original.ok) throw new StageError("Supabase no pudo entregar la foto (HTTP " + original.status + ").");
  const input = Buffer.from(await original.arrayBuffer());
  // Stable key per source version, distinct from random UUID v4 uploads.
  const id = createHash("sha256").update(url.pathname).update(input).digest("hex");
  const path = "/foto/" + owner + "/" + [
    id.slice(0, 8), id.slice(8, 12), "8" + id.slice(13, 16), "a" + id.slice(17, 20), id.slice(20, 32),
  ].join("-");
  const { default: sharp } = await import("sharp").catch(() => {
    throw new StageError("No se pudo cargar Sharp en el servidor local.");
  });
  let thumb: Buffer;
  let full: Buffer | undefined;
  try {
    const image = sharp(input, { limitInputPixels: 60000000 }).rotate();
    thumb = await image.clone().resize(160, 160).webp({ quality: 75 }).toBuffer();
    for (const quality of [84, 75, 65, 55]) {
      full = await image.clone().resize(1600, 1600, { fit: "inside", withoutEnlargement: true })
        .webp({ quality }).toBuffer();
      if (full.length <= 180000) break;
    }
  } catch {
    throw new StageError("No se pudo convertir el archivo a WebP. Revisá el formato de la foto.");
  }
  if (!full || full.length > 500000 || thumb.length > 50000) throw new StageError("La foto supera el límite de tamaño después de comprimirla.");

  await storePhotoPair(client, base + path, full, thumb);
  return { path, original: input.length, copied: full.length + thumb.length };
}

export async function storePhotoPair(client: AwsClient, key: string, full: Buffer, thumb: Buffer) {
  for (const [suffix, bytes] of [[".webp", full], [".thumb.webp", thumb]] as const) {
    const target = key + suffix;
    const put = await client.fetch(target, {
      method: "PUT", body: new Uint8Array(bytes),
      // Next.js can forward the signed Request as a stream without its inferred length.
      headers: {
        "Content-Type": "image/webp",
        "Content-Length": String(bytes.byteLength),
        "If-None-Match": "*",
      },
    });
    if (!put.ok && put.status !== 412) throw new StageError("R2 rechazó la copia (HTTP " + put.status + ").");
    const check = await client.fetch(target, { cache: "no-store" });
    if (!check.ok || !bytes.equals(Buffer.from(await check.arrayBuffer()))) {
      throw new StageError("No se pudo verificar la copia en R2 (HTTP " + check.status + ").");
    }
  }
}
