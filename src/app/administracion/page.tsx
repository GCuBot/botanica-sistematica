"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowLeft, RefreshCw, Search, ShieldCheck } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { adminRequest } from "@/lib/adminRequest";
import type { AdminSummary } from "@/lib/adminSummary";
import { effectiveLimit, STORAGE_BUDGET, type PhotoLimits } from "@/lib/photoLimits";

const actions = { admin: "Abrir el panel", testEmail: "Probar correo", pause: "Cambiar pausa", setLimit: "Cambiar cupo" };
const reasons = { anonymous: "Sin sesión", invalid: "Sesión inválida o vencida", forbidden: "Cuenta sin permiso" };
const day = 86400000;
const mb = (n: number) => (n / 1e6).toLocaleString("es-AR", { maximumFractionDigits: 2 }) + " MB";
const stamp = (value: string | null) => value ? new Date(value).toLocaleString("es-AR", {
  dateStyle: "short", timeStyle: "short", timeZone: "America/Argentina/Buenos_Aires",
}) : "Sin datos";
const elapsed = (value: string | null, now: number) => value ? Math.max(0, Math.floor((now - Date.parse(value)) / day)) : null;
function ago(value: string | null, now: number) {
  const days = elapsed(value, now);
  return days === null ? "Sin datos" : days === 0 ? "Últimas 24 h" : "Hace " + days + (days === 1 ? " día" : " días");
}
const card = "rounded-2xl border border-stone-200 bg-white p-5 shadow-sm";
const button = "rounded-lg border border-stone-300 px-3 py-2 text-sm font-semibold hover:bg-stone-100 disabled:opacity-50";

function LimitEditor({ limits, userId, onSaved }: {
  limits: PhotoLimits; userId: string | null; onSaved: (limits: PhotoLimits) => void;
}) {
  const current = userId ? effectiveLimit(limits, userId) : limits.general;
  const custom = userId !== null && limits.individual[userId] !== undefined;
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState("");
  const [input, setInput] = useState<string | null>(null);
  const value = input ?? String(current);
  async function save(limit: number | null) {
    if (limit !== null && (!Number.isSafeInteger(limit) || limit < 1)) {
      setStatus("Ingresá un número entero mayor que cero.");
      return;
    }
    setSaving(true);
    setStatus("");
    try {
      const updated = await adminRequest<PhotoLimits>({ action: "setLimit", userId, limit });
      onSaved(updated);
      setInput(null);
      setStatus(limit === null ? "Se restableció el cupo general." : "Cupo guardado.");
    } catch {
      setStatus("No se pudo guardar el cupo. Actualizá el panel y reintentá.");
    } finally { setSaving(false); }
  }
  return <form className="space-y-2 sm:col-span-2" onSubmit={e => { e.preventDefault(); void save(Number(value)); }}>
    <div className="flex flex-wrap items-center gap-2">
      <label className="flex items-center gap-2 text-sm font-semibold">
        {userId ? (custom ? "Cupo personalizado" : "Cupo del alumno") : "Cupo general por alumno"}
        <input type="number" min={1} step={1} required disabled={saving}
          className="w-24 rounded-lg border border-stone-300 bg-white px-2 py-2 text-stone-900"
          value={value} onChange={e => { setInput(e.target.value); setStatus(""); }} />
      </label>
      <button type="submit" className={button} disabled={saving || (Number(value) === current && (!userId || custom))}>
        {saving ? "Guardando…" : userId ? "Fijar cupo" : "Guardar"}
      </button>
      {custom && <button type="button" disabled={saving} className={button} onClick={() => save(null)}>
        Usar general ({limits.general})
      </button>}
    </div>
    {status && <p role="status" className="text-sm">{status}</p>}
  </form>;
}

export default function AdminPage() {
  const [data, setData] = useState<AdminSummary>();
  const [now, setNow] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [revision, setRevision] = useState(0);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("");
  const [term, setTerm] = useState("");
  const [sort, setSort] = useState("bytes");
  useEffect(() => {
    let active = true;
    let viewer: string | undefined;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT" || (viewer && session?.user.id !== viewer)) {
        active = false;
        setData(undefined);
        window.location.replace("/");
      }
      viewer = session?.user.id;
    });
    adminRequest<AdminSummary>({ action: "admin" }).then(summary => {
      if (!active) return;
      setData(summary);
      setNow(Date.now());
      setError("");
    }).catch(() => {
      if (active) { setData(undefined); setError("No se pudo abrir el panel. Verificá tu sesión de administrador y la conexión."); }
    });
    return () => { active = false; subscription.unsubscribe(); };
  }, [revision]);

  async function action(kind: "testEmail" | "pause") {
    if (!data) return;
    if (kind === "pause" && !window.confirm(data.paused ? "¿Reanudar las subidas?" : "¿Pausar las subidas para todas las cuentas?")) return;
    setBusy(true);
    setNotice("");
    try {
      await adminRequest({ action: kind, paused: !data.paused });
      if (kind === "testEmail") setNotice("Resend aceptó la prueba. Revisá tu bandeja y spam. Una prueba cada 10 minutos.");
      else setRevision(n => n + 1);
    } catch {
      setNotice(kind === "testEmail" ? "Resend no confirmó el envío. Revisá la clave, el remitente y el destinatario." : "No se pudo cambiar la pausa.");
    } finally { setBusy(false); }
  }

  function updateLimits(limits: PhotoLimits) {
    setData(previous => previous && { ...previous, limits });
  }

  const users = data?.users ?? [];
  const active = (days: number) => users.filter(u => u.seen && (elapsed(u.seen, now) ?? Infinity) < days).length;
  const semester = (value: string | null) => {
    if (!value) return "Sin fecha";
    const date = new Date(Date.parse(value) - 3 * 3600000);
    return date.getUTCFullYear() + (date.getUTCMonth() < 6 ? " · enero a junio" : " · julio a diciembre");
  };
  const matches = users.filter(u => (!term || semester(u.created) === term) &&
    (u.name + " " + (u.email || "")).toLowerCase().includes(query.trim().toLowerCase()) &&
    (!filter || (filter === "complete" ? u.plants >= 60 : filter === "unknown" ? !u.seen :
      u.seen && (elapsed(u.seen, now) ?? 0) >= Number(filter))));
  matches.sort((a,b) => sort === "name" ? a.name.localeCompare(b.name, "es") :
    sort === "seen" ? (b.seen || "").localeCompare(a.seen || "") :
    sort === "created" ? (a.created || "").localeCompare(b.created || "") :
    sort === "plants" ? b.plants - a.plants : sort === "photos" ? b.photos - a.photos : b.bytes - a.bytes);

  if (!data) return <main className="mx-auto max-w-lg p-8 text-center">
    {error ? <><p role="alert">{error}</p>
      <button className={button} onClick={() => { setError(""); setRevision(n => n + 1); }}>Reintentar</button>
      <Link href="/" className="ml-4 underline">Volver al inicio</Link></> :
      <p role="status">Verificando acceso…</p>}
  </main>;

  return <main className="min-h-screen bg-stone-50 px-4 py-8 text-stone-800">
    <div className="mx-auto max-w-6xl space-y-5">
      <Link href="/" className="inline-flex items-center gap-2 text-sm font-medium text-emerald-900"><ArrowLeft size={16}/>Volver al herbario</Link>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="flex items-center gap-2 text-2xl font-bold text-emerald-950"><ShieldCheck/> Administración</h1>
        <button className={button + " flex items-center gap-2"} onClick={() => setRevision(n => n + 1)}><RefreshCw size={15}/>Actualizar</button>
      </header>

        {!data.complete && <p role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-4">Vista parcial. Solo se muestran tus registros y el almacenamiento total. Falta habilitar o revisar la consulta privada en Supabase.</p>}
        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            [data.complete ? "Cuentas" : "Cuentas visibles", users.length],
            ["Plantas", users.reduce((s,u) => s + u.plants, 0)],
            ["Fichas con foto", users.reduce((s,u) => s + u.photos, 0)],
            ["Con 60 plantas o más", users.filter(u => u.plants >= 60).length],
          ].map(([label,value]) => <div key={label} className={card}><p className="text-sm text-stone-600">{label}</p><p className="mt-1 text-3xl font-semibold tabular-nums text-emerald-900">{value}</p></div>)}
        </section>
        <div className="grid gap-4 md:grid-cols-2">
          <section className={card}>
            <h2 className="font-bold">Fotos y miniaturas en R2</h2>
            <p className="mt-3 text-xl tabular-nums">{mb(data.totalBytes)} de 10 GB</p>
            <progress value={data.totalBytes} max={STORAGE_BUDGET} className="my-3 block w-full accent-emerald-700"/>
            <p className="text-sm">{(100 * data.totalBytes / STORAGE_BUDGET).toLocaleString("es-AR", { maximumFractionDigits: 3 })} % utilizado · pausa preventiva en 9 GB</p>
            {data.complete && <p className="mt-2 text-sm">Fotos sin ficha asociada · {data.unlinked} ({mb(data.unlinkedBytes)}). Puede haber cargas en curso.</p>}
            {data.warnings.map(w => <p key={w} role="alert" className="mt-2 font-medium text-amber-800">{w}</p>)}
          </section>
          <section className={card + " space-y-3"}>
            <h2 className="font-bold">Alertas y controles</h2>
            <p className="text-sm">Resend · {data.email}. Avisos al 50 %, 75 % y 90 % y por exceso de subidas.</p>
            <LimitEditor limits={data.limits} userId={null} onSaved={updateLimits} />
            <p className="text-xs text-stone-600">El cupo general se aplica a las cuentas sin excepción. Bajar el cupo conserva las fotos existentes. Se admiten 10 subidas por minuto y 120 por día.</p>
            <div className="flex flex-wrap gap-2">
              <button disabled={busy || data.email === "Sin configurar"} onClick={() => action("testEmail")} className={button}>Enviar correo de prueba</button>
              <button disabled={busy} onClick={() => action("pause")} className={button}>{data.paused ? "Reanudar subidas" : "Pausar subidas"}</button>
            </div>
            <p role="status" className="text-sm">{notice}</p>
          </section>
        </div>
        {data.complete && <section className={card}>
          <h2 className="font-bold">Cuentas con actividad registrada</h2>
          {[1,7,30].map(n => <div key={n} className="mt-3 flex items-center gap-3 text-sm">
            <span className="w-32">{n === 1 ? "Últimas 24 h" : "Últimos " + n + " días"}</span>
            <progress className="h-2 flex-1 accent-emerald-700" max={Math.max(users.length,1)} value={active(n)}/><span>{active(n)}</span>
          </div>)}
          <p className="mt-3 text-xs text-stone-600">La actividad se registra desde la activación del panel, con intervalos de diez minutos. Una sesión abierta puede seguir en uso sin volver a iniciar sesión.</p>
        </section>}
        <section className={card}>
          <h2 className="font-bold">Usuarios · {matches.length} de {users.length}</h2>
          <div className="my-4 flex flex-wrap items-center gap-2">
            <label className={button + " flex flex-1 items-center gap-2"}><Search size={16}/><input aria-label="Buscar usuario" placeholder="Nombre o correo" className="min-w-0 flex-1 font-normal" value={query} onChange={e=>setQuery(e.target.value)}/></label>
            <select aria-label="Período de alta" className={button} value={term} onChange={e=>setTerm(e.target.value)}><option value="">Todas las altas</option>{[...new Set(users.map(u=>semester(u.created)))].sort().reverse().map(s=><option key={s}>{s}</option>)}</select>
            <select aria-label="Filtrar usuarios" className={button} value={filter} onChange={e=>setFilter(e.target.value)}>
              <option value="">Todos</option><option value="complete">60 plantas o más</option><option value="unknown">Sin actividad registrada</option>
              {[180,365,730].map(n=><option key={n} value={n}>Inactivos hace {n} días o más</option>)}
            </select>
            <select aria-label="Ordenar por" className={button} value={sort} onChange={e=>setSort(e.target.value)}>
              <option value="bytes">Mayor consumo</option><option value="plants">Más plantas</option><option value="photos">Más fotos</option><option value="seen">Actividad reciente</option><option value="created">Mayor antigüedad</option><option value="name">Nombre</option>
            </select>
          </div>
          <p className="mb-2 text-xs text-stone-600">Selección · {mb(matches.reduce((n,u)=>n+u.bytes,0))} · {matches.filter(u=>u.plants>=60).length} con al menos 60 plantas</p>
          <div className="divide-y divide-stone-200">
            {matches.map(u=><details key={u.id} className="py-3">
              <summary className="cursor-pointer text-sm"><strong>{u.name}</strong>
                <span className="ml-2 inline-flex flex-wrap gap-x-4 text-stone-600"><span>{u.plants} plantas</span><span>{u.photos} de {effectiveLimit(data.limits, u.id)} fotos{data.limits.individual[u.id] !== undefined ? " · personalizado" : ""}</span><span>{mb(u.bytes)}</span><span>Actividad · {ago(u.seen,now)}</span></span>
              </summary>
              <div className="mt-3 grid gap-2 rounded-lg bg-stone-50 p-3 text-sm sm:grid-cols-2">
                <p className="break-all">{u.email}</p><p>Alta · {stamp(u.created)} ({ago(u.created,now)})</p>
                <p>Último inicio de sesión · {stamp(u.login)}</p><p>Última actividad · {stamp(u.seen)}</p>
                <p>Última planta · {stamp(u.latest)}</p><p>{u.confirmed} confirmadas</p>
                <LimitEditor limits={data.limits} userId={u.id} onSaved={updateLimits} />
                {u.photos >= effectiveLimit(data.limits, u.id) && <p className="text-amber-800 sm:col-span-2">Sin cupo para fotos nuevas. Puede reemplazar las que ya tiene.</p>}
                {u.incomplete > 0 && <p className="text-amber-800">Fichas con archivos faltantes en R2 · {u.incomplete}</p>}
              </div>
            </details>)}
            {!matches.length && <p className="py-4 text-sm">No hay cuentas con estos filtros.</p>}
          </div>
        </section>
        <details className={card}>
          <summary className="cursor-pointer font-semibold">Accesos denegados a Administración</summary>
          <p className="my-3 text-xs text-stone-600">Últimos 50 registros, en horario argentino. Se agrupan los intentos de la misma acción y motivo durante un minuto. Una sesión vencida también puede generar un aviso.</p>
          {data.denials === null ? <p>El registro no está disponible en este momento.</p> :
            !data.denials.length ? <p>Todavía no se registraron rechazos.</p> :
            <ul className="divide-y divide-stone-200">
              {data.denials.map(entry => <li key={[entry.at, entry.action, entry.reason].join("-")}
                className="grid gap-1 py-2 text-sm sm:grid-cols-3">
                <time dateTime={new Date(entry.at).toISOString()}>{stamp(new Date(entry.at).toISOString())}</time>
                <span>{actions[entry.action]}</span><span>{reasons[entry.reason]}</span>
              </li>)}
            </ul>}
        </details>
    </div>
  </main>;
}
