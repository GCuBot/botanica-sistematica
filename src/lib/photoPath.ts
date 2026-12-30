const uuid = "[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}";
const pattern = new RegExp("^/foto/" + uuid + "/" + uuid + "$");

export function isR2Photo(value: unknown): boolean {
  return typeof value === "string" && pattern.test(value);
}
