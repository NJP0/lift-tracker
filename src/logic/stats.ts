import type { Template } from '../data/catalog';
import type { SetEntry, Workout } from '../data/db';

/** Epley estimated one-rep max. */
export function e1rm(weight: number, reps: number): number {
  if (reps <= 0 || weight <= 0) return 0;
  if (reps === 1) return weight;
  return weight * (1 + reps / 30);
}

export function bestSet(sets: SetEntry[]): SetEntry | undefined {
  return sets.filter((s) => s.done).reduce<SetEntry | undefined>(
    (best, s) => (!best || e1rm(s.weight, s.reps) > e1rm(best.weight, best.reps) ? s : best),
    undefined,
  );
}

export function volume(sets: SetEntry[]): number {
  return sets.filter((s) => s.done).reduce((sum, s) => sum + s.weight * s.reps, 0);
}

/** Next day in the rotation, after the most recently finished templated workout. */
export function nextTemplate(templates: Template[], finished: Workout[]): Template | undefined {
  const sorted = [...templates].sort((a, b) => a.order - b.order);
  if (!sorted.length) return undefined;
  const last = [...finished]
    .filter((w) => w.endedAt && w.templateId)
    .sort((a, b) => b.startedAt - a.startedAt)[0];
  if (!last) return sorted[0];
  const i = sorted.findIndex((t) => t.id === last.templateId);
  return sorted[(i + 1) % sorted.length];
}

/** The sets from the most recent finished workout that included this exercise. */
export function lastSetsFor(exerciseId: string, finished: Workout[]): SetEntry[] | undefined {
  const recent = [...finished]
    .filter((w) => w.endedAt)
    .sort((a, b) => b.startedAt - a.startedAt);
  for (const w of recent) {
    const entry = w.entries.find((e) => e.exerciseId === exerciseId && e.sets.some((s) => s.done));
    if (entry) return entry.sets.filter((s) => s.done);
  }
  return undefined;
}

export const fmtLb = (n: number) => `${Math.round(n * 10) / 10}`;

export function fmtDate(ms: number): string {
  return new Date(ms).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}

export function fmtDuration(ms: number): string {
  const min = Math.round(ms / 60000);
  return min < 60 ? `${min} min` : `${Math.floor(min / 60)}h ${min % 60}m`;
}
