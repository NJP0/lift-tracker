import { describe, expect, it } from 'vitest';
import { dayKey, mealForTime, parseProduct, scaleMacros, shiftDay, sumMacros } from './nutrition';

describe('days', () => {
  it('formats local days and shifts across month ends', () => {
    expect(dayKey(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(shiftDay('2026-03-01', -1)).toBe('2026-02-28');
    expect(shiftDay('2026-12-31', 1)).toBe('2027-01-01');
  });
  it('picks a meal from the time of day', () => {
    expect(mealForTime(new Date(2026, 0, 1, 7))).toBe('Breakfast');
    expect(mealForTime(new Date(2026, 0, 1, 12))).toBe('Lunch');
    expect(mealForTime(new Date(2026, 0, 1, 19))).toBe('Dinner');
    expect(mealForTime(new Date(2026, 0, 1, 22))).toBe('Snacks');
  });
});

describe('macros', () => {
  it('sums and scales', () => {
    const chicken = { calories: 280, protein: 52, carbs: 0, fat: 6 };
    const rice = { calories: 205, protein: 4.3, carbs: 45, fat: 0.4 };
    expect(sumMacros([chicken, rice])).toEqual({ calories: 485, protein: 56.3, carbs: 45, fat: 6.4 });
    expect(scaleMacros(chicken, 1.5)).toEqual({ calories: 420, protein: 78, carbs: 0, fat: 9 });
  });
});

describe('Open Food Facts parsing', () => {
  it('prefers per-serving values', () => {
    const p = parseProduct({
      product_name: 'Greek Yogurt', brands: 'Fage, Fage USA', serving_size: '170 g',
      nutriments: { 'energy-kcal_serving': 100, proteins_serving: 18, carbohydrates_serving: 6, fat_serving: 0, 'energy-kcal_100g': 59 },
    });
    expect(p).toEqual({ name: 'Fage Greek Yogurt', basis: { kind: 'serving', label: '170 g' }, macros: { calories: 100, protein: 18, carbs: 6, fat: 0 } });
  });
  it('falls back to per 100 g, converting kJ when kcal is missing', () => {
    const p = parseProduct({ product_name: 'Oats', nutriments: { energy_100g: 1569, proteins_100g: 13.2, carbohydrates_100g: 67.7, fat_100g: 6.5 } });
    expect(p?.basis).toEqual({ kind: '100g' });
    expect(p?.macros.calories).toBe(375);
  });
  it('returns null without energy data', () => {
    expect(parseProduct({ product_name: 'Mystery', nutriments: {} })).toBeNull();
  });
});
