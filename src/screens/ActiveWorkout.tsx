import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type SetEntry, type Workout, type WorkoutEntry } from '../data/db';
import { ExercisePicker } from '../components/ExercisePicker';
import { NumInput } from '../components/NumInput';
import { fmtDuration, fmtLb, lastSetsFor } from '../logic/stats';
import { suggestSets } from './Train';

const REST_KEY = 'lt.restEndsAt';
const REST_LEN_KEY = 'lt.restSeconds';

export function ActiveWorkout({ workout }: { workout: Workout }) {
  const exercises = useLiveQuery(() => db.exercises.toArray());
  const finished = useLiveQuery(() => db.workouts.filter((w) => !!w.endedAt).toArray());
  const template = useLiveQuery(() => (workout.templateId ? db.templates.get(workout.templateId) : undefined), [workout.templateId]);
  const [picking, setPicking] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [restEndsAt, setRestEndsAt] = useState<number | null>(() => Number(localStorage.getItem(REST_KEY)) || null);
  const [restSeconds, setRestSeconds] = useState(() => Number(localStorage.getItem(REST_LEN_KEY)) || 150);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (restEndsAt && now >= restEndsAt) {
      navigator.vibrate?.([200, 100, 200]);
      setRestEndsAt(null);
      localStorage.removeItem(REST_KEY);
    }
  }, [now, restEndsAt]);

  if (!exercises || !finished) return null;
  const exMap = new Map(exercises.map((e) => [e.id, e]));

  // Read-modify-write inside a transaction so quick taps never overwrite each other.
  const mutate = (fn: (entries: WorkoutEntry[]) => WorkoutEntry[]) =>
    db.transaction('rw', db.workouts, async () => {
      const current = await db.workouts.get(workout.id!);
      if (current) await db.workouts.update(workout.id!, { entries: fn(current.entries) });
    });
  const updateSet = (ei: number, si: number, patch: Partial<SetEntry>) =>
    mutate((entries) => entries.map((e, i) => i !== ei ? e : { ...e, sets: e.sets.map((s, j) => (j === si ? { ...s, ...patch } : s)) }));

  const startRest = (seconds = restSeconds) => {
    const end = Date.now() + seconds * 1000;
    setRestEndsAt(end);
    localStorage.setItem(REST_KEY, String(end));
  };
  const changeRestLength = (delta: number) => {
    const s = Math.max(30, restSeconds + delta);
    setRestSeconds(s);
    localStorage.setItem(REST_LEN_KEY, String(s));
    if (restEndsAt) {
      const end = restEndsAt + delta * 1000;
      setRestEndsAt(end);
      localStorage.setItem(REST_KEY, String(end));
    }
  };

  const toggleDone = (ei: number, si: number) => {
    const wasDone = workout.entries[ei].sets[si].done;
    mutate((entries) => entries.map((e, i) => i !== ei ? e : { ...e, sets: e.sets.map((s, j) => (j === si ? { ...s, done: !s.done } : s)) }));
    if (!wasDone) startRest();
  };

  const addSet = (ei: number) => {
    mutate((entries) => entries.map((e, i) => {
      if (i !== ei) return e;
      const prev = e.sets[e.sets.length - 1] ?? { weight: 0, reps: template?.reps ?? 6 };
      return { ...e, sets: [...e.sets, { weight: prev.weight, reps: prev.reps, done: false }] };
    }));
  };
  const removeSet = (ei: number, si: number) =>
    mutate((entries) => entries.map((e, i) => i !== ei ? e : { ...e, sets: e.sets.filter((_, j) => j !== si) }));
  const removeEntry = (ei: number) => {
    if (confirm(`Remove ${exMap.get(workout.entries[ei].exerciseId)?.name ?? 'exercise'}?`)) mutate((entries) => entries.filter((_, i) => i !== ei));
  };
  const moveEntry = (ei: number, dir: -1 | 1) => {
    mutate((entries) => {
      const j = ei + dir;
      if (j < 0 || j >= entries.length) return entries;
      const next = [...entries];
      [next[ei], next[j]] = [next[j], next[ei]];
      return next;
    });
  };
  const addExercise = (exerciseId: string) => {
    const { sets } = suggestSets(lastSetsFor(exerciseId, finished), template?.sets ?? 3, template?.reps ?? 6);
    mutate((entries) => [...entries, { exerciseId, sets }]);
    setPicking(false);
  };

  const finish = async () => {
    const doneSets = workout.entries.reduce((n, e) => n + e.sets.filter((s) => s.done).length, 0);
    if (!doneSets) {
      if (confirm('No sets are checked off. Discard this workout?')) await db.workouts.delete(workout.id!);
      return;
    }
    if (!confirm(`Finish workout with ${doneSets} completed sets? Unchecked sets are dropped.`)) return;
    const entries = workout.entries
      .map((e) => ({ ...e, sets: e.sets.filter((s) => s.done) }))
      .filter((e) => e.sets.length);
    await db.workouts.update(workout.id!, { entries, endedAt: Date.now() });
    setRestEndsAt(null);
    localStorage.removeItem(REST_KEY);
  };
  const discard = async () => {
    if (confirm('Discard this workout? Nothing will be saved.')) await db.workouts.delete(workout.id!);
  };
  const saveToTemplate = async () => {
    if (!template) return;
    if (!confirm(`Replace the exercises in your ${template.name} day with this workout's exercises?`)) return;
    await db.templates.update(template.id, { exerciseIds: workout.entries.map((e) => e.exerciseId) });
  };

  const rest = restEndsAt ? Math.max(0, Math.ceil((restEndsAt - now) / 1000)) : null;

  return (
    <div className="screen workout">
      <div className="workout-head">
        <div>
          <h1>{workout.name}</h1>
          <div className="muted small">{fmtDuration(now - workout.startedAt)}</div>
        </div>
        <button className="primary" onClick={finish}>Finish</button>
      </div>

      {workout.entries.map((entry, ei) => {
        const ex = exMap.get(entry.exerciseId);
        const last = lastSetsFor(entry.exerciseId, finished);
        const { bumped } = suggestSets(last, template?.sets ?? 3, template?.reps ?? 6);
        return (
          <div className="card" key={`${entry.exerciseId}-${ei}`}>
            <div className="entry-head">
              <div>
                <div className="entry-title">{ex?.name ?? entry.exerciseId}</div>
                <div className="muted small">
                  {last ? <>Last: {last.map((s) => `${fmtLb(s.weight)}×${s.reps}`).join(', ')}</> : 'First time. Pick a starting weight.'}
                  {bumped && <span className="ok"> · All reps hit last time: +5 lb</span>}
                </div>
              </div>
              <div className="entry-actions">
                <button className="icon" aria-label="Move up" onClick={() => moveEntry(ei, -1)}>↑</button>
                <button className="icon" aria-label="Move down" onClick={() => moveEntry(ei, 1)}>↓</button>
                <button className="icon" aria-label="Remove exercise" onClick={() => removeEntry(ei)}>✕</button>
              </div>
            </div>
            <div className="set-grid set-grid-head">
              <span>Set</span><span>{ex?.bodyweight ? '+lb' : 'lb'}</span><span>Reps</span><span>RIR</span><span />
            </div>
            {entry.sets.map((s, si) => (
              <div className={`set-grid ${s.done ? 'done' : ''}`} key={si}>
                <button className="set-num" onClick={() => entry.sets.length > 1 && confirm(`Delete set ${si + 1}?`) && removeSet(ei, si)}>{si + 1}</button>
                <NumInput decimal ariaLabel="Weight" value={s.weight} onChange={(v) => updateSet(ei, si, { weight: v ?? 0 })} />
                <NumInput ariaLabel="Reps" value={s.reps} onChange={(v) => updateSet(ei, si, { reps: v ?? 0 })} />
                <NumInput ariaLabel="Reps in reserve" placeholder="–" value={s.rir} onChange={(v) => updateSet(ei, si, { rir: v })} />
                <button className={`check ${s.done ? 'on' : ''}`} aria-label="Mark set done" onClick={() => toggleDone(ei, si)}>✓</button>
              </div>
            ))}
            <button className="ghost small-btn" onClick={() => addSet(ei)}>+ Add set</button>
          </div>
        );
      })}

      <button className="secondary big" onClick={() => setPicking(true)}>+ Add exercise</button>
      <div className="row-end">
        {template && <button className="ghost" onClick={saveToTemplate}>Save exercises to {template.name} day</button>}
        <button className="ghost danger" onClick={discard}>Discard</button>
      </div>

      <div className="rest-bar">
        {rest !== null ? (
          <>
            <span className="rest-time">Rest {Math.floor(rest / 60)}:{String(rest % 60).padStart(2, '0')}</span>
            <button className="icon" onClick={() => changeRestLength(-15)}>−15s</button>
            <button className="icon" onClick={() => changeRestLength(15)}>+15s</button>
            <button className="icon" onClick={() => { setRestEndsAt(null); localStorage.removeItem(REST_KEY); }}>Skip</button>
          </>
        ) : (
          <>
            <span className="muted small">Rest timer: {Math.floor(restSeconds / 60)}:{String(restSeconds % 60).padStart(2, '0')}</span>
            <button className="icon" onClick={() => changeRestLength(-15)}>−15s</button>
            <button className="icon" onClick={() => changeRestLength(15)}>+15s</button>
            <button className="icon" onClick={() => startRest()}>Start</button>
          </>
        )}
      </div>

      {picking && <ExercisePicker exercises={exercises} onPick={(e) => addExercise(e.id)} onClose={() => setPicking(false)} />}
    </div>
  );
}
