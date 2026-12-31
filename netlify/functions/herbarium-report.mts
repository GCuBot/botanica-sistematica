import { AwsClient } from "aws4fetch";
import { inventory, readLimits } from "../../src/app/api/photos/quota";
import { emailReady, sendAlert } from "../../src/app/api/photos/email";
import { effectiveLimit, storageLevel, type PhotoLimits } from "../../src/lib/photoLimits";
import type { PhotoFiles } from "../../src/lib/adminSummary";

// 09:00 Argentina. No student identities are included in emails.
export const config = { schedule: "0 12 * * *" };

export default async function report() {
  if (!emailReady()) return new Response(null, { status: 204 });
  const { R2_ACCOUNT_ID, R2_BUCKET_NAME, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY } = process.env;
  const date = new Date().toISOString().slice(0, 10);
  const files: PhotoFiles = new Map();
  let limits: PhotoLimits;
  let bytes: number;
  try {
    if (!R2_ACCOUNT_ID || !R2_BUCKET_NAME || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY) throw new Error();
    const client = new AwsClient({
      service: "s3", region: "auto", retries: 1,
      accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY,
    });
    const base = "https://" + R2_ACCOUNT_ID + ".r2.cloudflarestorage.com/" + R2_BUCKET_NAME;
    limits = await readLimits({ client, base });
    bytes = (await inventory({ client, base }, "", files)).bytes;
  } catch {
    await sendAlert("Falló la revisión diaria de almacenamiento. Revisá la conexión con R2.",
      "inventory-" + date, "Error al consultar R2");
    throw new Error("No se pudo leer el inventario de R2");
  }
  const counts = new Map<string, number>();
  let incomplete = 0;
  for (const [path, file] of files) {
    const owner = path.split("/")[2];
    if (file.full) counts.set(owner, (counts.get(owner) || 0) + 1);
    if (!file.full || !file.thumb) incomplete++;
  }
  const full = [...counts].filter(([id, n]) => n >= effectiveLimit(limits, id)).length;
  const monthly = date.endsWith("-01");
  const level = storageLevel(bytes);
  if (monthly || incomplete || ((full || level) && new Date().getUTCDay() === 1)) {
    const text = [
      "Inventario del " + date + ".",
      "Fotos en R2: " + [...counts.values()].reduce((a,b) => a+b, 0) + ".",
      "Espacio ocupado: " + (bytes / 1000000).toFixed(2) + " MB.",
      "Cuentas que alcanzaron su cupo de fotos: " + full + ".",
      "Pares incompletos al momento del control: " + incomplete + ".",
      level ? "Se alcanzó el " + level + " % del presupuesto." : "",
    ].filter(Boolean).join("\n");
    if (!await sendAlert(text, "report-" + date, monthly ? "Resumen mensual" : "Revisión de fotos")) {
      throw new Error("Resend no confirmó el informe");
    }
  }
  return new Response(null, { status: 204 });
}
