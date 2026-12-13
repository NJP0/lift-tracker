import { useLiveQuery } from 'dexie-react-hooks';
import { MUSCLE_INFO, type Exercise, type Muscle, type Template } from '../data/catalog';
import { db, type SetEntry, type Workout } from '../data/db';
import { computeFatigue, READY_PCT } from '../logic/fatigue';
import { lastSetsFor, nextTemplate } from '../logic/stats';
import { ActiveWorkout } from './ActiveWorkout';

export const INCREMENT_LB = 5;

/** Weight to aim for: last top weight, +5 lb if every set hit the target reps. */
export function suggestSets(last: SetEntry[] | undefined, sets: number, reps: number): { sets: SetEntry[]; bumped: boolean } {
  if (!last?.length) return { sets: Array.from({ length: sets }, () => ({ weight: 0, reps, done: false })), bumped: false };
  const top = Math.max(...last.map((s) => s.weight));
  const bumped = top > 0 && last.length >= sets && last.every((s) => s.reps >= reps);
  const weight = bumped ? top + INCREMENT_LB : top;
  return { sets: Array.from({ length: sets }, () => ({ weight, reps, done: false })), bumped };
}

export async function startWorkout(template: Template | undefined) {
  const finished = (await db.workouts.toArray()).filter((w) => w.endedAt);
  const workout: Workout = {
    startedAt: Date.now(),
    name: template?.name ?? 'Workout',
    templateId: template?.id,
    entries: (template?.exerciseIds ?? []).map((exerciseId) => ({
      exerciseId,
      sets: suggestSets(lastSetsFor(exerciseId, finished), template!.sets, template!.reps).sets,
    })),
  };
  await db.workouts.add(workout);
}

export function Train() {
  const workouts = useLiveQuery(() => db.workouts.toArray());
  const templates = useLiveQuery(() => db.templates.orderBy('order').toArray());
  const exercises = useLiveQuery(() => db.exercises.toArray());
  if (!workouts || !templates || !exercises) return null;

  const active = workouts.find((w) => !w.endedAt);
  if (active) return <ActiveWorkout workout={active} />;

  const finished = workouts.filter((w) => w.endedAt);
  const next = nextTemplate(templates, finished);
  const exMap = new Map(exercises.map((e) => [e.id, e]));
  const fatigue = computeFatigue(finished, exMap);

  return (
    <div className="screen">
      <h1>Train</h1>
      {next && (
        <div className="card hero">
          <div className="muted small">Up next in your split</div>
          <div className="hero-title">{next.name}</div>
          <TemplateReadiness template={next} exMap={exMap} fatigue={fatigue} />
          <button className="primary big" onClick={() => startWorkout(next)}>Start {next.name}</button>
        </div>
      )}
      <h2>Other days</h2>
      <div className="chip-row">
        {templates.filter((t) => t.id !== next?.id).map((t) => (
          <button key={t.id} className="chip" onClick={() => startWorkout(t)}>{t.name}</button>
        ))}
        <button className="chip" onClick={() => startWorkout(undefined)}>Empty workout</button>
      </div>
    </div>
  );
}

function TemplateReadiness({ template, exMap, fatigue }: {
  template: Template;
  exMap: Map<string, Exercise>;
  fatigue: ReturnType<typeof computeFatigue>;
}) {
  const primary = new Set<Muscle>();
  for (const id of template.exerciseIds) {
    for (const [m, f] of Object.entries(exMap.get(id)?.muscles ?? {}) as [Muscle, number][]) {
      if (f >= 0.75) primary.add(m);
    }
  }
  const tired = [...primary].filter((m) => fatigue[m].pct >= READY_PCT).sort((a, b) => fatigue[b].pct - fatigue[a].pct);
  return (
    <p className="small">
      {template.exerciseIds.length} exercises · {template.sets}×{template.reps}
      <br />
      {tired.length === 0
        ? <span className="ok">All target muscles are recovered.</span>
        : <span className="warn">Still recovering: {tired.map((m) => `${MUSCLE_INFO[m].label} ${Math.round(fatigue[m].pct)}%`).join(', ')}</span>}
    </p>
  );
}
