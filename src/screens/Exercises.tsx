import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { MUSCLES, MUSCLE_INFO, type Exercise, type Muscle, type MuscleMap } from '../data/catalog';
import { db } from '../data/db';
import { LineChart } from '../components/LineChart';
import { bestSet, e1rm, fmtDate, fmtLb } from '../logic/stats';
import { primaryMuscle } from '../components/ExercisePicker';

export function Exercises() {
  const exercises = useLiveQuery(() => db.exercises.toArray());
  const workouts = useLiveQuery(() => db.workouts.orderBy('startedAt').filter((w) => !!w.endedAt).toArray());
  const [selected, setSelected] = useState<string | null>(null);
  const [editing, setEditing] = useState<Exercise | 'new' | null>(null);
  const [q, setQ] = useState('');
  if (!exercises || !workouts) return null;

  if (editing) return <ExerciseEditor exercise={editing === 'new' ? undefined : editing} onDone={() => setEditing(null)} />;

  const ex = selected ? exercises.find((e) => e.id === selected) : undefined;
  if (ex) {
    const sessions = workouts
      .map((w) => ({ w, entry: w.entries.find((e) => e.exerciseId === ex.id) }))
      .filter((x) => x.entry && x.entry.sets.length)
      .map(({ w, entry }) => ({ at: w.startedAt, sets: entry!.sets, best: bestSet(entry!.sets)! }));
    const points = sessions.map((s) => ({ x: s.at, y: e1rm(s.best.weight, s.best.reps) }));
    const pr = sessions.reduce((m, s) => Math.max(m, e1rm(s.best.weight, s.best.reps)), 0);
    return (
      <div className="screen">
        <button className="ghost back" onClick={() => setSelected(null)}>← Exercises</button>
        <h1>{ex.name}</h1>
        <div className="muted small">
          {(Object.entries(ex.muscles) as [Muscle, number][]).sort((a, b) => b[1] - a[1]).map(([m, f]) => `${MUSCLE_INFO[m].label} ${f}`).join(' · ')}
        </div>
        <div className="card">
          <div className="muted small">Estimated 1-rep max{pr ? ` · best ${fmtLb(pr)} lb` : ''}</div>
          <LineChart points={points} />
        </div>
        <div className="card">
          <h2>Sessions</h2>
          {!sessions.length && <p className="muted small">Not logged yet.</p>}
          {[...sessions].reverse().map((s) => (
            <div className="history-entry" key={s.at}>
              <div className="spread"><span>{fmtDate(s.at)}</span><span className="muted small">e1RM {fmtLb(e1rm(s.best.weight, s.best.reps))}</span></div>
              <div className="muted small">{s.sets.map((x) => `${fmtLb(x.weight)}×${x.reps}`).join(' · ')}</div>
            </div>
          ))}
        </div>
        <button className="ghost" onClick={() => setEditing(ex)}>Edit muscles worked</button>
      </div>
    );
  }

  const counts = new Map<string, number>();
  for (const w of workouts) for (const e of w.entries) counts.set(e.exerciseId, (counts.get(e.exerciseId) ?? 0) + 1);
  const list = exercises
    .filter((e) => e.name.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0) || a.name.localeCompare(b.name));

  return (
    <div className="screen">
      <div className="spread"><h1>Exercises</h1><button className="secondary" onClick={() => setEditing('new')}>+ New</button></div>
      <input className="search" placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="card flush">
        {list.map((e) => {
          const m = primaryMuscle(e);
          return (
            <button key={e.id} className="list-item spread" onClick={() => setSelected(e.id)}>
              <span>{e.name}<br /><span className="muted small">{m ? MUSCLE_INFO[m].label : ''}{e.custom ? ' · custom' : ''}</span></span>
              <span className="muted small">{counts.get(e.id) ? `${counts.get(e.id)}×` : ''}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

const LEVELS = [0, 0.25, 0.5, 0.75, 1];

function ExerciseEditor({ exercise, onDone }: { exercise?: Exercise; onDone: () => void }) {
  const [name, setName] = useState(exercise?.name ?? '');
  const [muscles, setMuscles] = useState<MuscleMap>(exercise?.muscles ?? {});
  const [bodyweight, setBodyweight] = useState(!!exercise?.bodyweight);

  const save = async () => {
    const clean = Object.fromEntries(Object.entries(muscles).filter(([, v]) => v && v > 0)) as MuscleMap;
    if (!name.trim()) return alert('Give the exercise a name.');
    if (!Object.keys(clean).length) return alert('Pick at least one muscle.');
    const id = exercise?.id ?? `custom-${name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36)}`;
    await db.exercises.put({ id, name: name.trim(), muscles: clean, bodyweight: bodyweight || undefined, custom: exercise ? exercise.custom : true });
    onDone();
  };

  return (
    <div className="screen">
      <button className="ghost back" onClick={onDone}>← Cancel</button>
      <h1>{exercise ? 'Edit exercise' : 'New exercise'}</h1>
      <input className="search" placeholder="Name" value={name} onChange={(e) => setName(e.target.value)} />
      <label className="toggle"><input type="checkbox" checked={bodyweight} onChange={(e) => setBodyweight(e.target.checked)} /> Bodyweight (log added weight)</label>
      <div className="card">
        <p className="muted small">How hard does one set work each muscle? 1 = main muscle, 0.5 = strong helper, 0.25 = minor.</p>
        {MUSCLES.map((m) => (
          <div className="muscle-row" key={m}>
            <span>{MUSCLE_INFO[m].label}</span>
            <div className="seg">
              {LEVELS.map((l) => (
                <button key={l} className={(muscles[m] ?? 0) === l ? 'on' : ''} onClick={() => setMuscles({ ...muscles, [m]: l })}>{l || '–'}</button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <button className="primary big" onClick={save}>Save</button>
    </div>
  );
}
