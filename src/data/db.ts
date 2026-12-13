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

export const MEALS = ['Breakfast', 'Lunch', 'Dinner', 'Snacks'] as const;
export type Meal = (typeof MEALS)[number];

export interface Macros {
  calories: number;
  protein: number; // g
  carbs: number;   // g
  fat: number;     // g
}

export interface FoodLogEntry extends Macros {
  id?: number;
  /** Local calendar day, YYYY-MM-DD. */
  date: string;
  at: number;
  meal: Meal;
  name: string;
  /** Free-text portion, e.g. "6 oz" or "1 cup". */
  amount?: string;
  source: 'photo' | 'text' | 'barcode' | 'manual' | 'saved';
}

/** Foods you've logged before, for one-tap re-adding. */
export interface SavedFood extends Macros {
  id?: number;
  /** Lowercased name, unique. */
  key: string;
  name: string;
  amount?: string;
  uses: number;
  lastUsed: number;
}

export interface Targets {
  calMin: number;
  calMax: number;
  proteinMin: number;
  proteinMax: number;
  /** Optional, grams. */
  carbs?: number;
  fat?: number;
}

export const DEFAULT_TARGETS: Targets = { calMin: 2000, calMax: 2200, proteinMin: 190, proteinMax: 200 };

export interface Setting { key: string; value: unknown }

export const db = new Dexie('lift-tracker') as Dexie & {
  exercises: EntityTable<Exercise, 'id'>;
  templates: EntityTable<Template, 'id'>;
  workouts: EntityTable<Workout, 'id'>;
  foodLog: EntityTable<FoodLogEntry, 'id'>;
  foods: EntityTable<SavedFood, 'id'>;
  settings: EntityTable<Setting, 'key'>;
};

db.version(1).stores({
  exercises: 'id, name',
  templates: 'id, order',
  workouts: '++id, startedAt, endedAt',
});
db.version(2).stores({
  foodLog: '++id, date, at',
  foods: '++id, &key, lastUsed',
  settings: 'key',
});

export async function getTargets(): Promise<Targets> {
  const row = await db.settings.get('targets');
  return { ...DEFAULT_TARGETS, ...(row?.value as Partial<Targets> | undefined) };
}

/** Log a food and remember it for quick re-adding. */
export async function logFood(entry: Omit<FoodLogEntry, 'id'>) {
  await db.transaction('rw', db.foodLog, db.foods, async () => {
    await db.foodLog.add(entry);
    const key = entry.name.trim().toLowerCase();
    const existing = await db.foods.where('key').equals(key).first();
    const macros = { calories: entry.calories, protein: entry.protein, carbs: entry.carbs, fat: entry.fat };
    if (existing) {
      await db.foods.update(existing.id!, { ...macros, amount: entry.amount, uses: existing.uses + 1, lastUsed: entry.at });
    } else {
      await db.foods.add({ key, name: entry.name.trim(), amount: entry.amount, ...macros, uses: 1, lastUsed: entry.at });
    }
  });
}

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
  const [exercises, templates, workouts, foodLog, foods, settings] = await Promise.all([
    db.exercises.toArray(), db.templates.toArray(), db.workouts.toArray(),
    db.foodLog.toArray(), db.foods.toArray(), db.settings.toArray(),
  ]);
  // The API key lives in localStorage and is deliberately not part of backups.
  return JSON.stringify({ app: 'lift-tracker', version: 2, exportedAt: Date.now(), exercises, templates, workouts, foodLog, foods, settings }, null, 2);
}

export async function importData(json: string): Promise<void> {
  const data = JSON.parse(json);
  if (data?.app !== 'lift-tracker') throw new Error('This file is not a Lift Tracker backup.');
  const tables = [db.exercises, db.templates, db.workouts, db.foodLog, db.foods, db.settings];
  await db.transaction('rw', tables, async () => {
    await Promise.all(tables.map((t) => t.clear()));
    await db.exercises.bulkAdd(data.exercises ?? []);
    await db.templates.bulkAdd(data.templates ?? []);
    await db.workouts.bulkAdd(data.workouts ?? []);
    await db.foodLog.bulkAdd(data.foodLog ?? []);
    await db.foods.bulkAdd(data.foods ?? []);
    await db.settings.bulkAdd(data.settings ?? []);
  });
}
