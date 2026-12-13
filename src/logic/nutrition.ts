import type { FoodLogEntry, Macros, Meal } from '../data/db';

/** Local calendar day as YYYY-MM-DD. */
export function dayKey(d: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function shiftDay(key: string, days: number): string {
  const [y, m, d] = key.split('-').map(Number);
  return dayKey(new Date(y, m - 1, d + days));
}

export function fmtDay(key: string): string {
  const today = dayKey();
  if (key === today) return 'Today';
  if (key === shiftDay(today, -1)) return 'Yesterday';
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}

export function mealForTime(d: Date = new Date()): Meal {
  const h = d.getHours();
  if (h < 10.5) return 'Breakfast';
  if (h < 15) return 'Lunch';
  if (h < 21) return 'Dinner';
  return 'Snacks';
}

export function sumMacros(items: Macros[]): Macros {
  return items.reduce(
    (t, i) => ({ calories: t.calories + i.calories, protein: t.protein + i.protein, carbs: t.carbs + i.carbs, fat: t.fat + i.fat }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 },
  );
}

export function scaleMacros(m: Macros, factor: number): Macros {
  const r = (n: number) => Math.round(n * factor * 10) / 10;
  return { calories: Math.round(m.calories * factor), protein: r(m.protein), carbs: r(m.carbs), fat: r(m.fat) };
}

export const round = (n: number) => Math.round(n);

export function entriesByMeal(entries: FoodLogEntry[]): Map<Meal, FoodLogEntry[]> {
  const map = new Map<Meal, FoodLogEntry[]>();
  for (const e of [...entries].sort((a, b) => a.at - b.at)) map.set(e.meal, [...(map.get(e.meal) ?? []), e]);
  return map;
}

// ---- Open Food Facts (barcodes) ----

export interface ProductInfo {
  name: string;
  /** Per serving when the label has it, else per 100 g. */
  basis: { kind: 'serving'; label: string } | { kind: '100g' };
  macros: Macros;
}

export async function lookupBarcode(code: string): Promise<ProductInfo | null> {
  const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=product_name,brands,serving_size,nutriments`;
  let res: Response;
  try {
    res = await fetch(url);
  } catch {
    throw new Error("Couldn't reach the food database. Check your connection, or enter it manually.");
  }
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`The food database returned an error (${res.status}). Try again later.`);
  const data = await res.json();
  if (data.status !== 1 || !data.product) return null;
  return parseProduct(data.product);
}

export function parseProduct(p: { product_name?: string; brands?: string; serving_size?: string; nutriments?: Record<string, number> }): ProductInfo | null {
  const n = p.nutriments ?? {};
  const name = [p.brands?.split(',')[0]?.trim(), p.product_name?.trim()].filter(Boolean).join(' ') || 'Unknown product';
  const pick = (suffix: string) => {
    const kcal = n[`energy-kcal${suffix}`] ?? (n[`energy${suffix}`] !== undefined ? n[`energy${suffix}`] / 4.184 : undefined);
    if (kcal === undefined) return null;
    return {
      calories: Math.round(kcal),
      protein: Math.round((n[`proteins${suffix}`] ?? 0) * 10) / 10,
      carbs: Math.round((n[`carbohydrates${suffix}`] ?? 0) * 10) / 10,
      fat: Math.round((n[`fat${suffix}`] ?? 0) * 10) / 10,
    };
  };
  const serving = p.serving_size ? pick('_serving') : null;
  if (serving) return { name, basis: { kind: 'serving', label: p.serving_size! }, macros: serving };
  const per100 = pick('_100g');
  if (per100) return { name, basis: { kind: '100g' }, macros: per100 };
  return null;
}
