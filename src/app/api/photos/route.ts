import { createClient } from "@supabase/supabase-js";
import { AwsClient } from "aws4fetch";
import { isR2Photo } from "@/lib/photoPath";

function fail(status: number) {
  return Response.json({ error: true }, { status });
}

function validSize(size: number, max: number) {
  return Number.isInteger(size) && size > 0 && size <= max;
}

export async function POST(request: Request) {
  const authorization = request.headers.get("authorization");
  if (!authorization?.startsWith("Bearer ")) return fail(401);
  const body = await request.json().catch(() => null);
  if (!body) return fail(400);

  const db = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { global: { headers: { Authorization: authorization } },
      auth: { persistSession: false, autoRefreshToken: false } }
  );
  const { data: { user } } = await db.auth.getUser(authorization.slice(7));
  if (!user) return fail(401);

  const { R2_ACCOUNT_ID, R2_BUCKET_NAME, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY } = process.env;
  if (!R2_ACCOUNT_ID || !R2_BUCKET_NAME || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY) return fail(503);

  const client = new AwsClient({
    accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY,
    service: "s3", region: "auto", retries: 1,
  });
  const base = "https://" + R2_ACCOUNT_ID + ".r2.cloudflarestorage.com/" + R2_BUCKET_NAME;
  const prefix = "/foto/" + user.id + "/";
  const variants = [".webp", ".thumb.webp"];

  try {
    if (body.action === "stage") {
      if (process.env.NODE_ENV !== "development" || process.env.NEXT_PUBLIC_USE_R2 !== "true") return fail(403);
      const { data, error } = await db.from("photo_records").select("photo_url")
        .eq("user_id", user.id).eq("id", body.id).eq("plant_number", body.number).single();
      if (error || !data?.photo_url || isR2Photo(data.photo_url)) return fail(409);
      const { stagePhoto, StageError } = await import("./stage");
      try {
        return Response.json(await stagePhoto(client, base, user.id, data.photo_url));
      } catch (cause) {
        const message = cause instanceof StageError ? cause.message : "Se interrumpió el procesamiento o la transferencia a R2.";
        return Response.json({ message }, { status: 502 });
      }
    }

    if (body.action === "upload") {
      if (process.env.NEXT_PUBLIC_USE_R2 !== "true") return fail(403);
      if (body.owner !== user.id || !validSize(body.size, 500000) || !validSize(body.thumb, 50000)) {
        return fail(400);
      }
      const path = prefix + crypto.randomUUID();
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
  } catch {
    return fail(502);
  }
}
