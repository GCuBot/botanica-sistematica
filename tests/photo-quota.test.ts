import { test } from "node:test";
import assert from "node:assert/strict";
import { photoBudget } from "../src/app/api/photos/quota";
import { effectiveLimit, storageLevel, validChange } from "../src/lib/photoLimits";

const owner = "test-user";
const upload = () => ({ owner, path: "/foto/test-user/" + crypto.randomUUID(), size: 10000 });
function bucket(total = 0, count = 0) {
  let state = "", version = 0;
  async function request(input: { toString(): string }, options?: RequestInit) {
    const url = new URL(input.toString());
    if (url.searchParams.has("list-type")) {
      const objects = url.searchParams.get("prefix") ? Array.from({ length: count }, (_, i) =>
        ["foto/test-user/" + i + ".webp", "foto/test-user/" + i + ".thumb.webp"]).flat() : ["existing"];
      return new Response("<KeyCount>" + objects.length + "</KeyCount><IsTruncated>false</IsTruncated>" +
        objects.map(key => "<Contents><Key>" + key + "</Key><Size>" + total + "</Size></Contents>").join(""));
    }
    const headers = new Headers(options?.headers);
    if (options?.method === "PUT") {
      if (version ? headers.get("if-match") !== String(version) : headers.get("if-none-match") !== "*") {
        return new Response(null, { status: 412 });
      }
      state = String(options.body);
      version++;
      return new Response();
    }
    assert.equal(headers.get("accept-encoding"), "identity");
    if (!state) return new Response("<Code>NoSuchKey</Code>", { status: 404 });
    return new Response(state, { headers: { etag: String(version) } });
  }
  return { base: "https://example.invalid/photos", client: { fetch: request } };
}

delete process.env.RESEND_API_KEY;

test("thumbnails do not consume slots and parallel requests cannot both take the last one", async () => {
  const storage = bucket(0, 99);
  const results = await Promise.allSettled([photoBudget(storage, upload()), photoBudget(storage, upload())]);
  assert.equal(results.filter(r => r.status === "fulfilled").length, 1);
  assert.match(String(results.find(r => r.status === "rejected")?.reason), /100 fotos/);
});

test("at capacity a single verified replacement can use a temporary slot", async () => {
  const storage = bucket(0, 100);
  await assert.rejects(photoBudget(storage, upload()), /100 fotos/);
  await photoBudget(storage, { ...upload(), replace: "/foto/test-user/1" });
  await assert.rejects(photoBudget(storage, { ...upload(), replace: "/foto/test-user/2" }), /100 fotos/);
});

test("thresholds include reserved bytes and stop before 9 GB", async () => {
  assert.deepEqual([0, 4999999999, 5000000000, 7500000000, 9000000000].map(storageLevel), [0, 0, 50, 75, 90]);
  const storage = bucket(8999990000);
  await assert.rejects(photoBudget(storage, upload()), /pausadas/);
  const report = await photoBudget(storage);
  assert.equal(report.bytes, 8999990000);
  assert.ok(report.warnings.some(w => w.includes("9 GB")));
});

test("rate alerts and daily cap apply per account", async t => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.UTC(2026, 11, 31, 12) });
  const storage = bucket();
  for (let m = 0; m < 12; m++) {
    for (let i = 0; i < 10; i++) await photoBudget(storage, upload());
    if (!m) await assert.rejects(photoBudget(storage, upload()), /minuto/);
    t.mock.timers.tick(61000);
  }
  await assert.rejects(photoBudget(storage, upload()), /120/);
  assert.equal((await photoBudget(storage)).warnings.length, 2);
  await photoBudget(storage, { ...upload(), owner: "another" });
  t.mock.timers.tick(16 * 3600 * 1000);
  await photoBudget(storage, upload());
});

test("disabled Resend sends nothing and enabled alerts are deduplicated", async t => {
  const fetchMock = t.mock.method(globalThis, "fetch", async () => Response.json({ id: "mock" }));
  await photoBudget(bucket(5000000000), upload());
  assert.equal(fetchMock.mock.callCount(), 0);
  Object.assign(process.env, { RESEND_API_KEY: "re_test", ALERT_EMAIL_TO: "test@example.org", ALERT_EMAIL_FROM: "onboarding@resend.dev" });
  try {
    const storage = bucket(5000000000);
    await photoBudget(storage, upload());
    await photoBudget(storage, upload());
    assert.equal(fetchMock.mock.callCount(), 1);
  } finally {
    delete process.env.RESEND_API_KEY;
  }
});

test("pausing blocks new authorizations until the administrator resumes", async () => {
  const storage = bucket();
  assert.equal((await photoBudget(storage, undefined, true)).paused, true);
  await assert.rejects(photoBudget(storage, upload()), /administración/);
  await photoBudget(storage, undefined, false);
  assert.equal((await photoBudget(storage, upload())).paused, false);
});

test("general limit, durable per-student exceptions and reset", async () => {
  const storage = bucket();
  const userId = crypto.randomUUID();
  const update = (id: string | null, limit: number | null) =>
    photoBudget(storage, undefined, { userId: id, limit });
  await update(null, 75);
  await update(userId, 150);
  await update(null, 80);
  const { limits } = await photoBudget(storage);
  assert.equal(effectiveLimit(limits, userId), 150);
  assert.equal(effectiveLimit(limits, crypto.randomUUID()), 80);
  await photoBudget(storage, { ...upload(), owner: userId, count: 100 });
  await update(userId, null);
  await assert.rejects(photoBudget(storage, { ...upload(), owner: userId, count: 100 }), /80 fotos/);
});

test("reducing a quota keeps replacements available, but not new photos", async () => {
  const storage = bucket(0, 65);
  await photoBudget(storage, undefined, { userId: null, limit: 60 });
  await assert.rejects(photoBudget(storage, { ...upload(), count: 65 }), /60 fotos/);
  await photoBudget(storage, { ...upload(), count: 65, replace: "/foto/test-user/1" });
});

test("invalid limits and malformed targets are rejected", () => {
  for (const limit of [0, -1, 1.5, Infinity, null]) assert.equal(validChange({ userId: null, limit }), false);
  assert.equal(validChange({ userId: "__proto__", limit: 5 }), false);
});
