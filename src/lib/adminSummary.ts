import type { PhotoLimits } from "./photoLimits";

export type ProfileStats = {
  id: string; name: string; email: string | null; created: string | null;
  login: string | null; seen: string | null; latest: string | null;
  plants: number; confirmed: number; paths: string[];
};

export type PhotoFiles = Map<string, { bytes: number; full: boolean; thumb: boolean }>;

export function summarize(profiles: ProfileStats[], files: PhotoFiles) {
  const used = new Set<string>();
  const bytes = new Map<string, number>();
  for (const [path, file] of files) {
    const id = path.split("/")[2];
    bytes.set(id, (bytes.get(id) || 0) + file.bytes);
  }
  const users = profiles.map(({ id, paths, ...data }) => {
    let incomplete = 0;
    for (const path of paths) {
      if (!path.startsWith("/foto/" + id + "/")) continue;
      used.add(path);
      const file = files.get(path);
      if (!file?.full || !file?.thumb) incomplete++;
    }
    return { id, ...data, photos: paths.length, bytes: bytes.get(id) ?? 0, incomplete };
  });
  let unlinked = 0, unlinkedBytes = 0, totalBytes = 0;
  for (const [path, file] of files) {
    totalBytes += file.bytes;
    if (!used.has(path)) { unlinked++; unlinkedBytes += file.bytes; }
  }
  return { users, unlinked, unlinkedBytes, totalBytes };
}

export type DeniedAccess = {
  at: number;
  action: "admin" | "testEmail" | "pause" | "setLimit";
  reason: "anonymous" | "invalid" | "forbidden";
};

export type AdminSummary = ReturnType<typeof summarize> & {
  denials: DeniedAccess[] | null;
  limits: PhotoLimits;
  complete: boolean;
  email: string;
  warnings: string[];
  paused: boolean;
};
