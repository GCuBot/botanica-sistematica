import { after } from "next/server";
import { readDenials, recordDenial } from "./accessLog";
import { createClient } from "@supabase/supabase-js";
import { AwsClient } from "aws4fetch";
import { inventory, photoBudget, PhotoLimitError, readLimits } from "./quota";
import { effectiveLimit, validChange } from "@/lib/photoLimits";
import { emailReady, sendAlert } from "./email";
import { summarize, type PhotoFiles, type ProfileStats, type DeniedAccess } from "@/lib/adminSummary";
import { isR2Photo } from "@/lib/photoPath";

function fail(status: number) {
  return Response.json({ error: true }, { status });
}

function validSize(size: number, max: number) {
  return Number.isInteger(size) && size > 0 && size <= max;
}

function photoStore() {
  const { R2_ACCOUNT_ID, R2_BUCKET_NAME, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY } = process.env;
  if (!R2_ACCOUNT_ID || !R2_BUCKET_NAME || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY) return null;

  const client = new AwsClient({
    accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY,
    service: "s3", region: "auto", retries: 1,
  });
  const base = "https://" + R2_ACCOUNT_ID + ".r2.cloudflarestorage.com/" + R2_BUCKET_NAME;
  return { client, base };
}

export async function POST(request: Request) {
  const authorization = request.headers.get("authorization");
  const body = await request.json().catch(() => null);
  if (!body) return fail(400);
  const administrative = ["admin", "testEmail", "pause", "setLimit"].includes(body.action);
  function deny(reason: DeniedAccess["reason"]) {
    if (administrative) {
      const entry: DeniedAccess = { at: Date.now(), action: body.action, reason };
      console.warn("Acceso administrativo denegado", entry);
      after(async () => {
        const store = photoStore();
        if (store) await recordDenial(store, entry);
      });
    }
    return fail(reason === "forbidden" ? 403 : 401);
  }
  if (!authorization) return deny("anonymous");
  if (!authorization.startsWith("Bearer ")) return deny("invalid");

  const db = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { global: { headers: { Authorization: authorization } },
      auth: { persistSession: false, autoRefreshToken: false } }
  );
  const { data: { user }, error: authError } = await db.auth.getUser(authorization.slice(7));
  if (authError && (!authError.status || authError.status >= 500 || authError.status === 429)) return fail(503);
  if (!user) return deny("invalid");
  if (!user.email_confirmed_at || !user.email?.toLowerCase().endsWith("@agro.uba.ar")) return deny("forbidden");
  if (administrative && user.id !== process.env.PHOTO_ADMIN_USER_ID) return deny("forbidden");

  const store = photoStore();
  if (!store) return fail(503);
  const { client, base } = store;
  const prefix = "/foto/" + user.id + "/";
  const variants = [".webp", ".thumb.webp"];

  try {
    if (administrative) {
      const options = { headers: { "Cache-Control": "private, no-store" } };
      if (body.action === "setLimit") {
        const change = { userId: body.userId, limit: body.limit };
        if (!validChange(change)) return fail(400);
        if (change.userId && change.userId !== user.id) {
          const summary = await db.rpc("herbarium_admin_summary");
          if (summary.error || !Array.isArray(summary.data)) return fail(503);
          if (!summary.data.some((p: ProfileStats) => p.id === change.userId)) return fail(404);
        }
        const { limits } = await photoBudget({ client, base }, undefined, change);
        return Response.json(limits, options);
      }
      if (body.action === "testEmail") {
        if (!emailReady()) return fail(503);
        const ok = await sendAlert("El canal de avisos de tu herbario funciona.",
          "test-" + Math.floor(Date.now() / 600000), "Prueba de alertas");
        return ok ? Response.json({ ok }, options) : fail(502);
      }
      if (body.action === "pause" && typeof body.paused !== "boolean") return fail(400);
      const budget = await photoBudget({ client, base }, undefined, body.action === "pause" ? body.paused : undefined);
      if (body.action === "pause") return Response.json({ paused: budget.paused }, options);
      const files: PhotoFiles = new Map();
      const [summary, denials] = await Promise.all([
        db.rpc("herbarium_admin_summary"), readDenials(store), inventory({ client, base }, "", files),
      ]);
      let profiles: ProfileStats[];
      if (!summary.error && Array.isArray(summary.data)) {
        profiles = summary.data;
      } else {
        // No administrative database access yet. Only report the signed-in owner's records.
        const own = await db.from("photo_records").select("photo_url,created_at,is_confirmed")
          .eq("user_id", user.id).order("created_at", { ascending: false });
        if (own.error) return fail(502);
        profiles = [{ id: user.id, name: user.email.split("@")[0], email: user.email,
          login: user.last_sign_in_at ?? null, created: user.created_at, seen: null,
          latest: own.data[0]?.created_at ?? null, plants: own.data.length,
          confirmed: own.data.filter(row => row.is_confirmed).length,
          paths: own.data.flatMap(row => row.photo_url ? [row.photo_url] : []) }];
      }
      return Response.json({ ...summarize(profiles, files), denials, complete: !summary.error && Array.isArray(summary.data),
        limits: budget.limits, email: budget.email, warnings: budget.warnings, paused: budget.paused }, options);
    }

    if (body.action === "usage") {
      const { count, error } = await db.from("photo_records").select("id", { head: true, count: "exact" })
        .eq("user_id", user.id).not("photo_url", "is", null);
      if (error || count === null) return fail(502);
      const admin = user.id === process.env.PHOTO_ADMIN_USER_ID
        ? await photoBudget({ client, base }) : undefined;
      const limit = effectiveLimit(admin?.limits ?? await readLimits({ client, base }), user.id);
      return Response.json({ count, limit, admin }, { headers: { "Cache-Control": "private, no-store" } });
    }

    if (body.action === "upload") {
      if (process.env.NEXT_PUBLIC_USE_R2 !== "true") return fail(403);
      if (body.owner !== user.id || !validSize(body.size, 500000) || !validSize(body.thumb, 50000)) {
        return fail(400);
      }
      let replace: string | undefined;
      if (body.replace) {
        if (!isR2Photo(body.replace) || !body.replace.startsWith(prefix)) return fail(400);
        const existing = await db.from("photo_records").select("id")
          .eq("user_id", user.id).eq("photo_url", body.replace).single();
        if (existing.error || !existing.data) return fail(409);
        replace = body.replace;
      }
      const { count, error } = await db.from("photo_records").select("id", { head: true, count: "exact" })
        .eq("user_id", user.id).not("photo_url", "is", null);
      if (error || count === null) return fail(502);
      const path = prefix + crypto.randomUUID();
      await photoBudget({ client, base }, { owner: user.id, path, size: body.size + body.thumb, count, replace });
      const urls = await Promise.all(variants.map(async (suffix, i) => {
        const signed = await client.sign(base + path + suffix + "?X-Amz-Expires=180", {
          method: "PUT",
          headers: { "Content-Type": "image/webp", "Content-Length": String(i ? body.thumb : body.size) },
          aws: { signQuery: true, allHeaders: true },
        });
        return signed.url;
      }));
      return Response.json({ path, urls });
    }

    if (body.action === "remove") {
      if (!isR2Photo(body.path) || !body.path.startsWith(prefix)) return fail(403);
      // Never remove a photo still referenced by the owner's herbarium.
      const { data, error } = await db.from("photo_records").select("id")
        .eq("user_id", user.id).eq("photo_url", body.path).limit(1);
      if (error || !data) return fail(502);
      if (data.length) return fail(409);
      const results = await Promise.all(variants.map(suffix =>
        client.fetch(base + body.path + suffix, { method: "DELETE" })
      ));
      return results.every(r => r.ok) ? Response.json({ ok: true }) : fail(502);
    }

    if (body.action !== "read" || !Array.isArray(body.paths) || !body.paths.length ||
        body.paths.length > 40 || !body.paths.every(isR2Photo)) return fail(400);

    // Apply Supabase RLS and bind each object to its actual owner.
    const { data, error } = await db.from("photo_records").select("user_id,photo_url")
      .in("photo_url", body.paths);
    if (error) return fail(502);
    const suffix = body.thumbnail ? variants[1] : variants[0];
    const urls: Record<string, string> = {};
    await Promise.all(data.map(async ({ user_id, photo_url }) => {
      if (!isR2Photo(photo_url) || !photo_url.startsWith("/foto/" + user_id + "/")) return;
      const signed = await client.sign(base + photo_url + suffix + "?X-Amz-Expires=900", {
        aws: { signQuery: true },
      });
      urls[photo_url] = signed.url;
    }));
    return Response.json(urls, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    if (error instanceof PhotoLimitError) return Response.json({ message: error.message }, { status: 429 });
    return fail(502);
  }
}
