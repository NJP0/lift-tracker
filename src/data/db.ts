import Dexie, { type EntityTable } from 'dexie';
import { DEFAULT_EXERCISES, DEFAULT_TEMPLATES, type Exercise, type Template } from './catalog';

export interface SetEntry {
  weight: number; // lb (added load for bodyweight moves)
  reps: number;
  /** Reps in reserve, optional. */
  rir?: number;
  done: boolean;
}

export interface WorkoutEntry {
  exerciseId: string;
  sets: SetEntry[];
}

export interface Workout {
  id?: number;
  startedAt: number; // epoch ms
  endedAt?: number;  // unset while the workout is in progress
  templateId?: string;
  name: string;
  entries: WorkoutEntry[];
  notes?: string;
}

export const db = new Dexie('lift-tracker') as Dexie & {
  exercises: EntityTable<Exercise, 'id'>;
  templates: EntityTable<Template, 'id'>;
  workouts: EntityTable<Workout, 'id'>;
};

db.version(1).stores({
  exercises: 'id, name',
  templates: 'id, order',
  workouts: '++id, startedAt, endedAt',
});

db.on('populate', async (tx) => {
  await tx.table('exercises').bulkAdd(DEFAULT_EXERCISES);
  await tx.table('templates').bulkAdd(DEFAULT_TEMPLATES);
});

// New built-in exercises from app updates reach existing installs.
// Only missing ids are added, so your edits to built-ins are kept.
db.on('ready', async (d) => {
  const t = (d as typeof db).exercises;
  const have = new Set(await t.toCollection().primaryKeys());
  const missing = DEFAULT_EXERCISES.filter((e) => !have.has(e.id));
  if (missing.length) await t.bulkAdd(missing);
});

// ---- Backup ----

export async function exportData(): Promise<string> {
  const [exercises, templates, workouts] = await Promise.all([
    db.exercises.toArray(), db.templates.toArray(), db.workouts.toArray(),
  ]);
  return JSON.stringify({ app: 'lift-tracker', version: 1, exportedAt: Date.now(), exercises, templates, workouts }, null, 2);
}

export async function importData(json: string): Promise<void> {
  const data = JSON.parse(json);
  if (data?.app !== 'lift-tracker') throw new Error('This file is not a Lift Tracker backup.');
  await db.transaction('rw', db.exercises, db.templates, db.workouts, async () => {
    await Promise.all([db.exercises.clear(), db.templates.clear(), db.workouts.clear()]);
    await db.exercises.bulkAdd(data.exercises ?? []);
    await db.templates.bulkAdd(data.templates ?? []);
    await db.workouts.bulkAdd(data.workouts ?? []);
  });
}
