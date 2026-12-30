"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { isR2Photo } from "@/lib/photoPath";

const expectedPhotos = 65;

export default function MigrationPage() {
  const [busy, setBusy] = useState(false);
  const [summary, setSummary] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  if (process.env.NODE_ENV !== "development") return <p>Disponible solo en desarrollo.</p>;

  async function copy() {
    setBusy(true);
    setErrors([]);
    setSummary("Revisando tu herbario…");
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Iniciá sesión en el herbario y volvé a esta página.");
      const { data, error } = await supabase.from("photo_records")
        .select("id,plant_number,photo_url").eq("user_id", user.id)
        .gte("plant_number", 1).lte("plant_number", 66).order("plant_number");
      if (error) throw new Error("No se pudo consultar tu herbario.");
      const photos = data.filter(row => row.photo_url && !isR2Photo(row.photo_url));
      if (photos.length !== expectedPhotos || new Set(photos.map(row => row.plant_number)).size !== expectedPhotos) {
        throw new Error("Se esperaban " + expectedPhotos + " plantas distintas con foto en Supabase. Encontramos " +
          photos.length + ". No se inició la copia.");
      }
      let count = 0, bytes = 0, original = 0;
      const report = () => count + " de " + photos.length + " verificadas · " +
        (original / 1000000).toFixed(2) + " MB en Supabase · " + (bytes / 1000000).toFixed(2) + " MB en R2";
      let consecutiveFailures = 0;
      for (const row of photos) {
        setSummary("Procesando planta " + row.plant_number + "… " + report());
        const { data: { session } } = await supabase.auth.getSession();
        if (session?.user.id !== user.id) throw new Error("La sesión cambió. Volvé a iniciar la copia.");
        try {
          const response = await fetch("/api/photos", {
            method: "POST",
            headers: { Authorization: "Bearer " + session.access_token, "Content-Type": "application/json" },
            body: JSON.stringify({ action: "stage", id: row.id, number: row.plant_number }),
          });
          const result = await response.json().catch(() => null);
          if (!response.ok) {
            const reasons: Record<number, string> = {
              401: "Volvé a iniciar sesión.", 403: "La migración local está desactivada.",
              409: "No se encontró la foto original en tu ficha.", 503: "Falta configurar R2.",
            };
            throw new Error(result?.message || reasons[response.status] || "Error HTTP " + response.status);
          }
          if (!isR2Photo(result?.path)) throw new Error("Respuesta de copia incompleta.");
          bytes += result.copied;
          original += result.original;
          count++;
          consecutiveFailures = 0;
        } catch (cause) {
          const reason = cause instanceof Error ? cause.message : "No se pudo completar la copia.";
          setErrors(current => [...current, "Planta " + row.plant_number + " · " + reason]);
          if (++consecutiveFailures >= 3) throw new Error("Copia pausada tras tres fallos seguidos. " + report());
        }
      }
      setSummary("Proceso terminado. " + report());
    } catch (error) {
      setSummary(error instanceof Error ? error.message : "No se pudo completar la copia.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto my-10 max-w-xl space-y-5 rounded-xl border border-emerald-200 bg-white p-6 text-gray-900">
      <h1 className="text-2xl font-bold text-emerald-900">Copiar fotos a Cloudflare R2</h1>
      <p>Se copiarán {expectedPhotos} fotos de Supabase y se verificará cada imagen y su miniatura.
        Se conservan los originales y los enlaces de tus fichas. La planta 67 queda afuera.</p>
      <p>Dejá esta pestaña abierta hasta que termine. Podés repetir la copia sin duplicar las fotos.</p>
      <button type="button" disabled={busy} onClick={copy}
        className="rounded-lg bg-emerald-800 px-4 py-3 font-semibold text-white disabled:opacity-60">
        {busy ? "Copiando…" : "Copiar y verificar " + expectedPhotos + " fotos"}
      </button>
      <p role="status">{summary}</p>
      {errors.length > 0 && <ul role="alert" className="space-y-2 text-red-800">{errors.map(error => <li key={error}>{error}</li>)}</ul>}
    </main>
  );
}
