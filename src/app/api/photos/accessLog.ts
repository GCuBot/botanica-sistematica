import type { AwsClient } from "aws4fetch";
import type { DeniedAccess } from "../../../lib/adminSummary";

type Store = { client: Pick<AwsClient, "fetch">; base: string };
const key = "/_internal/admin-denials-" + (process.env.NODE_ENV === "production" ? "prod" : "dev") + ".json";
const recent = new Map<string, number>();
const minute = 60000;
const maxEntries = 50;

async function load({ client, base }: Store) {
  const result = await client.fetch(base + key, {
    cache: "no-store", headers: { "Accept-Encoding": "identity" },
  });
  if (result.status === 404 && (await result.text()).includes("<Code>NoSuchKey</Code>")) {
    return { entries: [] as DeniedAccess[], tag: null };
  }
  const tag = result.headers.get("etag");
  if (!result.ok || !tag || tag.startsWith("W/")) throw new Error("Access log unavailable");
  const entries: DeniedAccess[] = await result.json();
  if (!Array.isArray(entries)) throw new Error("Invalid access log");
  return { entries, tag };
}

export async function readDenials(store: Store) {
  try {
    return (await load(store)).entries;
  } catch {
    return null;
  }
}

// Never include headers, tokens or untrusted request fields in the audit trail.
export async function recordDenial(store: Store, entry: DeniedAccess) {
  const group = entry.action + "/" + entry.reason;
  const previous = recent.get(group);
  if (previous !== undefined && entry.at - previous < minute) return;
  recent.set(group, entry.at);
  try {
    for (let i = 0; i < 3; i++) {
      const { entries, tag } = await load(store);
      if (entries.some(e => e.action === entry.action && e.reason === entry.reason &&
          entry.at - e.at < minute)) return;
      const body = JSON.stringify([entry, ...entries].sort((a,b) => b.at - a.at).slice(0, maxEntries));
      const result = await store.client.fetch(store.base + key, {
        method: "PUT", body,
        headers: {
          "Content-Type": "application/json", "Content-Length": String(Buffer.byteLength(body)),
          ...(tag ? { "If-Match": tag } : { "If-None-Match": "*" }),
        },
      });
      if (result.ok) return;
      if (result.status !== 412) break;
    }
  } catch {
    // Audit storage must never affect the authorization result.
  }
  console.warn("No se pudo guardar un acceso administrativo denegado.");
}
