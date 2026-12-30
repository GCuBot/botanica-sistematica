"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { isR2Photo } from "@/lib/photoPath";
import { usePhotoUrl } from "@/lib/privatePhotos";

export default function PhotoPage() {
  const path = usePathname();
  const url = usePhotoUrl(isR2Photo(path) ? path : null);
  return (
    <main className="grid min-h-screen place-items-center bg-neutral-950 text-white">
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt="Foto del herbario" className="max-h-screen max-w-full object-contain" />
      ) : url === undefined ? (
        <p>Cargando foto…</p>
      ) : (
        <p>Foto no disponible. <Link href="/" className="underline">Ingresá al herbario</Link> y verificá tus permisos.</p>
      )}
    </main>
  );
}