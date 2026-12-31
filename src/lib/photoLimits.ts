export const PHOTO_LIMIT = 100;
export type PhotoLimits = { general: number; individual: Record<string, number> };
export type LimitChange = { userId: string | null; limit: number | null };

export function validChange(change: LimitChange) {
  const { userId, limit } = change;
  const specific = typeof userId === "string" && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(userId);
  return (userId === null || specific) &&
    (limit === null ? specific : Number.isSafeInteger(limit) && limit > 0);
}

export function effectiveLimit(limits: PhotoLimits, userId: string) {
  return limits.individual[userId] ?? limits.general;
}

export const STORAGE_BUDGET = 10_000_000_000;
export const STORAGE_STOP = 9_000_000_000;

export function storageLevel(bytes: number) {
  return bytes >= STORAGE_STOP ? 90 : bytes >= STORAGE_BUDGET * .75 ? 75 :
    bytes >= STORAGE_BUDGET * .5 ? 50 : 0;
}

export type PhotoUsage = {
  count: number;
  limit: number;
  admin?: {
    bytes: number;
    checked: number;
    warnings: string[];
    email: string;
  };
};
