import type { PhotoFiles } from "../../../lib/adminSummary";
import type { AwsClient } from "aws4fetch";
import { PHOTO_LIMIT, STORAGE_STOP, storageLevel, effectiveLimit, validChange, type PhotoLimits, type LimitChange } from "../../../lib/photoLimits";
import { sendAlert, emailReady } from "./email";

const MINUTE = 60_000;
const DAY = 1440 * MINUTE;
const stateKey = "/_internal/photo-usage-v1.json";
type Booking = { path: string; at: number; size: number };
type Activity = { day: number; total: number; recent: Booking[] };
type State = {
  bytes: number; checked: number; users: Record<string, Activity>;
  warnings: Record<string, { at: number; text: string }>;
  notified: Record<string, number>;
  limits?: PhotoLimits;
  lastFailure?: number; paused?: boolean;
};
type Storage = { client: Pick<AwsClient, "fetch">; base: string };
type RequestInfo = { owner: string; path: string; size: number; count?: number; replace?: string };

export class PhotoLimitError extends Error {}

// Read the S3 listing page by page. A partial inventory must never reset the budget.
export async function inventory({ client, base }: Storage, prefix = "", files?: PhotoFiles) {
  const paths = new Set<string>();
  let bytes = 0, token = "";
  do {
    const query = new URLSearchParams({ "list-type": "2", prefix });
    if (token) query.set("continuation-token", token);
    const response = await client.fetch(base + "?" + query.toString(), { cache: "no-store" });
    if (!response.ok) throw new Error("R2 inventory unavailable");
    const xml = await response.text();
    const entries = [...xml.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g)];
    if (Number(xml.match(/<KeyCount>(\d+)<\/KeyCount>/)?.[1]) !== entries.length ||
        !/<IsTruncated>(true|false)<\/IsTruncated>/.test(xml)) throw new Error("Incomplete R2 inventory");
    for (const [, entry] of entries) {
      const key = entry.match(/<Key>([^<]+)<\/Key>/)?.[1];
      const size = Number(entry.match(/<Size>(\d+)<\/Size>/)?.[1]);
      if (!key || !Number.isSafeInteger(size)) throw new Error("Bad R2 entry");
      if ("/" + key !== stateKey) bytes += size;
      if (files && key.startsWith("foto/") && key.endsWith(".webp")) {
        const path = "/" + key.replace(/(\.thumb)?\.webp$/, "");
        const file = files.get(path) ?? { bytes: 0, full: false, thumb: false };
        file.bytes += size;
        if (key.endsWith(".thumb.webp")) file.thumb = true;
        else file.full = true;
        files.set(path, file);
      }
      if (prefix && key.endsWith(".webp")) paths.add("/" + key.replace(/(\.thumb)?\.webp$/, ""));
    }
    if (!xml.includes("<IsTruncated>true")) break;
    const next = xml.match(/<NextContinuationToken>([^<]+)<\/NextContinuationToken>/)?.[1];
    if (!next || next === token) throw new Error("Missing R2 continuation");
    token = next;
  } while (token);
  return { bytes, paths };
}

async function load(store: Storage) {
  // R2 compression produces a weak ETag that cannot be used with If-Match.
  const res = await store.client.fetch(store.base + stateKey, {
    cache: "no-store", headers: { "Accept-Encoding": "identity" },
  });
  if (res.status === 404 && (await res.text()).includes("<Code>NoSuchKey</Code>")) return null;
  const tag = res.headers.get("etag");
  if (!res.ok || !tag || tag.startsWith("W/")) throw new Error("Cannot read photo usage");
  const state: State = await res.json();
  if (!Number.isSafeInteger(state.bytes) || state.bytes < 0 || !state.checked ||
      !state.users || !state.warnings || !state.notified) throw new Error("Invalid photo usage");
  return { state, tag };
}

async function commit(store: Storage, state: State, tag?: string) {
  const body = JSON.stringify(state);
  const result = await store.client.fetch(store.base + stateKey, {
    method: "PUT", body,
    headers: {
      "Content-Type": "application/json", "Content-Length": String(Buffer.byteLength(body)),
      ...(tag ? { "If-Match": tag } : { "If-None-Match": "*" }),
    },
  });
  if (result.status === 412) return false;
  if (!result.ok) throw new Error("Usage storage unavailable");
  return true;
}

function limitsOf(state?: State): PhotoLimits {
  return state?.limits ?? { general: PHOTO_LIMIT, individual: {} };
}

export async function readLimits(store: Storage) {
  return limitsOf((await load(store))?.state);
}

function report(state: State, now: number) {
  const level = storageLevel(state.bytes);
  const warnings = Object.values(state.warnings).filter(w => now - w.at < DAY).map(w => w.text);
  if (state.paused) warnings.unshift("Las subidas están pausadas por administración.");
  if (level) warnings.unshift("Se alcanzó el " + level + " % del presupuesto de almacenamiento.");
  return {
    limits: limitsOf(state), paused: !!state.paused, bytes: state.bytes, checked: state.checked, warnings,
    email: !emailReady() ? "Sin configurar" :
      state.lastFailure && now - state.lastFailure < DAY ? "Falló un envío" : "Configurado",
  };
}

// Serialize reservations across serverless instances via R2 conditional writes.
// Sign only after the reservation succeeds. Failed uploads expire from the personal
// quota after the URL expires; the global estimate stays conservative until recount.
export async function photoBudget(store: Storage, request?: RequestInfo, change?: boolean | LimitChange) {
  for (let attempt = 0; attempt < 6; attempt++) {
    const loaded = await load(store);
    const now = Date.now();
    const state: State = loaded?.state ?? { bytes: 0, checked: 0, users: {}, warnings: {}, notified: {} };
    const refresh = !loaded || now - state.checked >= DAY;
    const day = Math.floor((now - 3 * 3600000) / DAY);
    let reserved = 0;
    for (const [id, activity] of Object.entries(state.users)) {
      activity.recent = activity.recent.filter(item => now - item.at < 4 * MINUTE);
      if (activity.day !== day) { activity.day = day; activity.total = 0; }
      if (!activity.total && !activity.recent.length) delete state.users[id];
      for (const item of activity.recent) reserved += item.size;
    }
    if (refresh) {
      state.bytes = (await inventory(store)).bytes + reserved;
      state.checked = now;
    }
    if (typeof change === "boolean") state.paused = change;
    else if (change) {
      if (!validChange(change)) throw new Error("Invalid limit");
      const limits = limitsOf(state);
      if (change.userId === null) limits.general = change.limit!;
      else if (change.limit === null) delete limits.individual[change.userId];
      else limits.individual[change.userId] = change.limit;
      state.limits = limits;
    }
    if (!request && !refresh && change === undefined) return report(state, now);

    let reason = "", event = "";
    if (request) {
      if (state.paused) throw new PhotoLimitError("Las subidas están pausadas temporalmente por administración.");
      const { owner, path, size, replace } = request;
      const activity = state.users[owner] ??= { day, total: 0, recent: [] };
      if (activity.recent.filter(item => now - item.at < MINUTE).length >= 10) {
        event = "burst";
        reason = "Llegaste a 10 subidas en un minuto. Esperá un minuto y volvé a intentar.";
      } else if (activity.total >= 120) {
        event = "daily";
        reason = "Alcanzaste las 120 subidas de hoy. Podés volver a subir mañana.";
      } else if (state.bytes + size >= STORAGE_STOP) {
        event = "storage";
        reason = "Las subidas están pausadas por el límite general de almacenamiento.";
      } else {
        const limit = effectiveLimit(limitsOf(state), owner);
        const count = request.count ?? 0;
        if (!replace && count >= limit) {
          throw new PhotoLimitError("Tu cupo es de " + limit + " fotos. Podés reemplazar fotos o liberar espacio.");
        }
        const { paths } = await inventory(store, "foto/" + owner + "/");
        const canReplace = replace && paths.has(replace);
        for (const item of activity.recent) paths.add(item.path);
        if (paths.size >= limit && !(canReplace && paths.size === Math.max(limit, count))) {
          throw new PhotoLimitError("Tu cupo es de " + limit + " fotos. Reemplazá una foto o liberá espacio. Si una carga falló, esperá 4 minutos.");
        }
        activity.recent.push({ path, size, at: now });
        activity.total++;
        state.bytes += size;
      }
    }

    const level = storageLevel(state.bytes);
    const notice = event || (level ? "usage" + level : "");
    const message = event === "burst" ? "Una cuenta superó 10 solicitudes de subida en un minuto." :
      event === "daily" ? "Una cuenta superó 120 solicitudes de subida en el día." :
      event === "storage" ? "Se pausaron subidas por el límite preventivo de 9 GB." :
      "El herbario alcanzó el " + level + " % del presupuesto de 10 GB.";
    if (event) {
      if (now - (state.warnings[event]?.at ?? 0) < DAY && !refresh) throw new PhotoLimitError(reason);
      state.warnings[event] = { at: now, text: message };
    }
    const notify = notice && emailReady() && now - (state.notified[notice] ?? 0) >= DAY;
    if (notify) state.notified[notice] = now;
    if (!await commit(store, state, loaded?.tag)) {
      await new Promise(resolve => setTimeout(resolve, 40 + Math.random() * 100));
      continue;
    }
    if (notify && !await sendAlert(message, notice + "-" + day)) {
      // Keep the in-app alert even when email delivery fails.
      try {
        const fresh = await load(store);
        if (fresh) await commit(store, { ...fresh.state, lastFailure: now }, fresh.tag);
      } catch { console.warn("No se pudo registrar el fallo de Resend."); }
    }
    if (reason) throw new PhotoLimitError(reason);
    return report(state, now);
  }
  throw new PhotoLimitError("Hay varias subidas simultáneas. Esperá unos segundos y reintentá.");
}
