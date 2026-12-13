import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../data/db';
import { fmtDate, fmtDuration, fmtLb, volume } from '../logic/stats';

export function History() {
  const workouts = useLiveQuery(() => db.workouts.orderBy('startedAt').reverse().filter((w) => !!w.endedAt).toArray());
  const exercises = useLiveQuery(() => db.exercises.toArray());
  const [open, setOpen] = useState<number | null>(null);
  if (!workouts || !exercises) return null;
  const names = new Map(exercises.map((e) => [e.id, e.name]));

  return (
    <div className="screen">
      <h1>History</h1>
      {!workouts.length && <p className="muted">Finished workouts show up here.</p>}
      {workouts.map((w) => {
        const sets = w.entries.reduce((n, e) => n + e.sets.length, 0);
        const vol = w.entries.reduce((n, e) => n + volume(e.sets), 0);
        const isOpen = open === w.id;
        return (
          <div className="card" key={w.id}>
            <button className="history-head" onClick={() => setOpen(isOpen ? null : w.id!)}>
              <div>
                <div className="entry-title">{w.name}</div>
                <div className="muted small">{fmtDate(w.startedAt)} · {fmtDuration(w.endedAt! - w.startedAt)}</div>
              </div>
              <div className="right small">
                {sets} sets<br /><span className="muted">{Math.round(vol).toLocaleString()} lb</span>
              </div>
            </button>
            {isOpen && (
              <div className="history-body">
                {w.entries.map((e, i) => (
                  <div key={i} className="history-entry">
                    <div>{names.get(e.exerciseId) ?? e.exerciseId}</div>
                    <div className="muted small">
                      {e.sets.map((s) => `${fmtLb(s.weight)}×${s.reps}${s.rir !== undefined ? ` @${s.rir}RIR` : ''}`).join(' · ')}
                    </div>
                  </div>
                ))}
                <button className="ghost danger" onClick={() => confirm('Delete this workout permanently?') && db.workouts.delete(w.id!)}>
                  Delete workout
                </button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
