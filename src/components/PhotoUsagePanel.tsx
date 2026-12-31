"use client";

import { useEffect, useState } from "react";
import { getPhotoUsage } from "@/lib/privatePhotos";
import { STORAGE_BUDGET, storageLevel, type PhotoUsage } from "@/lib/photoLimits";

export default function PhotoUsagePanel({ total }: { total: number }) {
  const [usage, setUsage] = useState<PhotoUsage>();
  const [failed, setFailed] = useState(false);
  const [reload, setReload] = useState(0);
  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      getPhotoUsage().then(result => {
        if (active) { setUsage(result); setFailed(false); }
      }).catch(() => { if (active) setFailed(true); });
    }, 250);
    return () => { active = false; clearTimeout(timer); };
  }, [total, reload]);

  const admin = usage?.admin;
  const percent = admin ? admin.bytes * 100 / STORAGE_BUDGET : 0;
  return (
    <aside aria-label="Cupo de fotos" className="mb-4 rounded-lg border border-gray-200 p-3 text-sm text-gray-700">
      <div className="flex items-center justify-between gap-2">
        <strong>{failed ? "Cupo no disponible" : usage ? usage.count + " de " + usage.limit + " fotos" : "Consultando cupo…"}</strong>
        <button type="button" onClick={() => setReload(n => n + 1)} className="text-xs font-medium underline">Actualizar</button>
      </div>
      {usage && !failed && <>
        <progress className="mt-2 block h-2 w-full accent-emerald-700" value={usage.count} max={usage.limit} />
        {usage.count >= usage.limit * 0.9 && <p role="status" className="mt-2 font-medium">
          {usage.count >= usage.limit ? "Cupo completo. Podés reemplazar fotos o guardar fichas sin foto." :
            "Te quedan " + (usage.limit - usage.count) + " fotos disponibles."}
        </p>}
        {admin && <section className="mt-3 border-t border-gray-200 pt-3">
          <h3 className="font-semibold">Almacenamiento de fotos</h3>
          <a className="font-semibold text-emerald-800 underline" href="/administracion">Abrir Administración</a>
          <p className="mt-1">{(admin.bytes / 1000000).toLocaleString("es-AR", { maximumFractionDigits: 2 })} MB de 10 GB · {percent.toLocaleString("es-AR", { maximumFractionDigits: 2 })} %</p>
          <progress className="my-2 block h-2 w-full accent-blue-700" value={Math.min(100, percent)} max={100} />
          <p className="text-xs">Estimación con reservas de subida. Último recuento en R2 el {new Date(admin.checked).toLocaleString("es-AR")}.</p>
          <p className="mt-1 text-xs">Alertas al 50 %, 75 % y 90 %. Pausa de nuevas subidas en 9 GB. Correo · {admin.email}.</p>
          {admin.warnings.length > 0 && <div role="alert" className="mt-2 rounded border border-amber-500 p-2">
            {admin.warnings.map(w => <p key={w}>{w}</p>)}
            {storageLevel(admin.bytes) === 90 && <strong>Subidas pausadas. Las fotos existentes siguen disponibles.</strong>}
          </div>}
        </section>}
      </>}
    </aside>
  );
}
