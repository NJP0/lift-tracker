import { MUSCLES, MUSCLE_INFO, type Exercise, type Muscle } from '../data/catalog';
import type { Workout } from '../data/db';

/**
 * Fatigue model
 * -------------
 * Every completed set adds "stimulus" to each muscle it works:
 *     stimulus = muscle factor (1 prime mover, 0.5 secondary, ...) × effort
 * where effort depends on reps in reserve (RIR) when logged, else assumes a hard set.
 * Fatigue then decays exponentially with a half-life per muscle (bigger muscles recover slower).
 *
 * 100% ≈ the fatigue right after FULL_SESSION_SETS hard sets for that muscle,
 * i.e. a full day of training it.
 */
export const FULL_SESSION_SETS = 8;
/** Below this a muscle counts as recovered. */
export const READY_PCT = 25;
const HOUR = 3_600_000;

export function effortFromRir(rir?: number): number {
  if (rir === undefined || Number.isNaN(rir)) return 0.9; // assume ~1-2 RIR
  if (rir <= 1) return 1;
  if (rir === 2) return 0.85;
  if (rir === 3) return 0.7;
  return 0.5;
}

export interface MuscleFatigue {
  muscle: Muscle;
  /** 0–100+ */
  pct: number;
  /** Hours until pct drops below READY_PCT (0 if already ready). */
  hoursToReady: number;
  status: 'fresh' | 'recovering' | 'fatigued';
}

export function computeFatigue(
  workouts: Workout[],
  exercises: Map<string, Exercise>,
  now = Date.now(),
): Record<Muscle, MuscleFatigue> {
  const raw = Object.fromEntries(MUSCLES.map((m) => [m, 0])) as Record<Muscle, number>;

  for (const w of workouts) {
    for (const entry of w.entries) {
      const exercise = exercises.get(entry.exerciseId);
      if (!exercise) continue;
      for (const set of entry.sets) {
        if (!set.done) continue;
        // Finished workouts: sets count from the end time. In progress: from now.
        const at = w.endedAt ?? now;
        const hours = Math.max(0, (now - at) / HOUR);
        const effort = effortFromRir(set.rir);
        for (const [m, factor] of Object.entries(exercise.muscles) as [Muscle, number][]) {
          const decay = Math.pow(0.5, hours / MUSCLE_INFO[m].halfLifeHours);
          raw[m] += factor * effort * decay;
        }
      }
    }
  }

  const result = {} as Record<Muscle, MuscleFatigue>;
  for (const m of MUSCLES) {
    const pct = (raw[m] / FULL_SESSION_SETS) * 100;
    // Every set for a muscle decays at the same rate, so the total decays exponentially too.
    const hoursToReady = pct > READY_PCT ? MUSCLE_INFO[m].halfLifeHours * Math.log2(pct / READY_PCT) : 0;
    result[m] = {
      muscle: m,
      pct,
      hoursToReady,
      status: pct < READY_PCT ? 'fresh' : pct < 60 ? 'recovering' : 'fatigued',
    };
  }
  return result;
}

/** Only workouts in the last week can still matter. */
export const FATIGUE_WINDOW_MS = 7 * 24 * HOUR;
