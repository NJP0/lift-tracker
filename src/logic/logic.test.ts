import { describe, expect, it } from 'vitest';
import { DEFAULT_EXERCISES, DEFAULT_TEMPLATES, MUSCLE_INFO } from '../data/catalog';
import type { Workout } from '../data/db';
import { computeFatigue, FULL_SESSION_SETS } from './fatigue';
import { e1rm, nextTemplate } from './stats';
import { suggestSets } from '../screens/Train';

const exMap = new Map(DEFAULT_EXERCISES.map((e) => [e.id, e]));
const H = 3_600_000;
const now = 1_000 * H;
const sets = (n: number, done = true) => Array.from({ length: n }, () => ({ weight: 100, reps: 6, done }));

describe('fatigue', () => {
  it('8 hard bench sets ≈ 100% chest right after, triceps about half', () => {
    const w: Workout = { startedAt: now - H, endedAt: now, name: 'x', entries: [{ exerciseId: 'bench-press', sets: sets(8).map((s) => ({ ...s, rir: 0 })) }] };
    const f = computeFatigue([w], exMap, now);
    expect(f.chest.pct).toBeCloseTo(100);
    expect(f.triceps.pct).toBeCloseTo(50);
    expect(f.quads.pct).toBe(0);
    expect(f.chest.status).toBe('fatigued');
  });

  it('halves after one half-life, and ready time matches', () => {
    const w: Workout = { startedAt: 0, endedAt: now, name: 'x', entries: [{ exerciseId: 'bench-press', sets: sets(FULL_SESSION_SETS).map((s) => ({ ...s, rir: 0 })) }] };
    const hl = MUSCLE_INFO.chest.halfLifeHours;
    const f = computeFatigue([w], exMap, now + hl * H);
    expect(f.chest.pct).toBeCloseTo(50);
    expect(f.chest.hoursToReady).toBeCloseTo(hl); // 50% → 25% is one more half-life
  });

  it('ignores unchecked sets', () => {
    const w: Workout = { startedAt: 0, endedAt: now, name: 'x', entries: [{ exerciseId: 'back-squat', sets: sets(3, false) }] };
    expect(computeFatigue([w], exMap, now).quads.pct).toBe(0);
  });
});

describe('progression', () => {
  it('adds 5 lb when every set hit target reps', () => {
    const r = suggestSets([{ weight: 185, reps: 6, done: true }, { weight: 185, reps: 6, done: true }, { weight: 185, reps: 7, done: true }], 3, 6);
    expect(r.bumped).toBe(true);
    expect(r.sets.map((s) => s.weight)).toEqual([190, 190, 190]);
  });
  it('keeps weight after a missed rep', () => {
    const r = suggestSets([{ weight: 185, reps: 6, done: true }, { weight: 185, reps: 5, done: true }, { weight: 185, reps: 5, done: true }], 3, 6);
    expect(r.bumped).toBe(false);
    expect(r.sets[0].weight).toBe(185);
  });
  it('e1rm uses Epley', () => {
    expect(e1rm(200, 6)).toBeCloseTo(240);
  });
});

describe('rotation', () => {
  it('goes Lower → Upper → Legs → Pull → Push → Lower', () => {
    const done = (templateId: string, t: number): Workout => ({ startedAt: t, endedAt: t + 1, templateId, name: templateId, entries: [] });
    expect(nextTemplate(DEFAULT_TEMPLATES, [])?.name).toBe('Lower');
    expect(nextTemplate(DEFAULT_TEMPLATES, [done('lower', 1)])?.name).toBe('Upper');
    expect(nextTemplate(DEFAULT_TEMPLATES, [done('pull', 1), done('push', 2)])?.name).toBe('Lower');
  });
});
