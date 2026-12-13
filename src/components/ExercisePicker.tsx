import { useMemo, useState } from 'react';
import { MUSCLE_INFO, type Exercise, type Muscle } from '../data/catalog';

export function primaryMuscle(e: Exercise): Muscle | undefined {
  return (Object.entries(e.muscles) as [Muscle, number][]).sort((a, b) => b[1] - a[1])[0]?.[0];
}

export function ExercisePicker({ exercises, onPick, onClose }: {
  exercises: Exercise[];
  onPick: (e: Exercise) => void;
  onClose: () => void;
}) {
  const [q, setQ] = useState('');
  const groups = useMemo(() => {
    const filtered = exercises
      .filter((e) => e.name.toLowerCase().includes(q.toLowerCase()))
      .sort((a, b) => a.name.localeCompare(b.name));
    const byMuscle = new Map<string, Exercise[]>();
    for (const e of filtered) {
      const m = primaryMuscle(e);
      const label = m ? MUSCLE_INFO[m].label : 'Other';
      byMuscle.set(label, [...(byMuscle.get(label) ?? []), e]);
    }
    return [...byMuscle.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  }, [exercises, q]);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <input autoFocus placeholder="Search exercises" value={q} onChange={(e) => setQ(e.target.value)} />
          <button className="ghost" onClick={onClose}>Close</button>
        </div>
        <div className="modal-body">
          {groups.map(([label, list]) => (
            <div key={label}>
              <div className="group-label">{label}</div>
              {list.map((e) => (
                <button key={e.id} className="list-item" onClick={() => onPick(e)}>{e.name}</button>
              ))}
            </div>
          ))}
          {!groups.length && <p className="muted">No match. Add custom exercises on the Exercises tab.</p>}
        </div>
      </div>
    </div>
  );
}
