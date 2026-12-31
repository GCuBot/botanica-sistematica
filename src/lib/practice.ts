export type Mark = {
  grade?: number;
  saved?: boolean;
  streak?: number;
  errors?: number;
  due?: number;
};
export type History = Record<string, Mark>;
const day = 86400000;

export function restore(raw: string | null): History {
  const data = JSON.parse(raw ?? "null");
  if (Array.isArray(data?.pending)) {
    return Object.fromEntries(data.pending.filter((id: unknown) => typeof id === "string")
      .map((id: string) => [id, { grade: 1, due: 0 }]));
  }
  if (data?.version !== 2 || !data.marks || typeof data.marks !== "object") return {};
  return Object.fromEntries(Object.entries(data.marks).filter(([, value]) => value && typeof value === "object")) as History;
}

export function assess(mark: Mark = {}, grade: number, now = Date.now()): Mark {
  const streak = grade === 2 ? (mark.streak ?? 0) + 1 : 0;
  const delay = grade === 0 ? 0 : grade === 1 ? day / 4 : day * [1, 3, 7, 14, 30][Math.min(4, streak - 1)];
  return { saved: mark.saved, grade, streak, errors: (mark.errors ?? 0) + Number(grade === 0), due: now + delay };
}

export function practiceLists<T extends { id: string }>(items: T[], marks: History, now: number) {
  const seen = items.filter(q => marks[q.id]);
  const errors = seen.filter(q => marks[q.id].grade === 0);
  const doubts = seen.filter(q => marks[q.id].grade === 1);
  const saved = seen.filter(q => marks[q.id].saved);
  const smart = seen.filter(q => (marks[q.id].due ?? Infinity) <= now)
    .sort((a, b) => {
      const x = marks[a.id], y = marks[b.id];
      return (x.grade ?? 2) - (y.grade ?? 2) || (y.errors ?? 0) - (x.errors ?? 0) || (x.due ?? 0) - (y.due ?? 0);
    });
  return { smart, errors, doubts, saved };
}

// Cada pregunta puede volver una vez, con otras dos o cuatro en el medio.
export function insertRetry<T extends { id: string }>(round: T[], index: number, grade: number) {
  const at = index + (grade === 0 ? 3 : 5);
  if (grade === 2 || at > round.length || round.findIndex(q => q.id === round[index].id) !== index) return round;
  return [...round.slice(0, at), round[index], ...round.slice(at)];
}
