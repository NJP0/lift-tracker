import { lazy, Suspense, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, getTargets, MEALS, type FoodLogEntry, type Meal } from '../data/db';
import { NumInput } from '../components/NumInput';
import { dayKey, entriesByMeal, fmtDay, round, shiftDay, sumMacros } from '../logic/nutrition';
// The AI SDK and barcode reader are only loaded when you add food.
const AddFood = lazy(() => import('./AddFood').then((m) => ({ default: m.AddFood })));

export function Food() {
  const [day, setDay] = useState(dayKey());
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<FoodLogEntry | null>(null);
  const entries = useLiveQuery(() => db.foodLog.where('date').equals(day).toArray(), [day]);
  const targets = useLiveQuery(getTargets);
  if (!entries || !targets) return null;

  const total = sumMacros(entries);
  const byMeal = entriesByMeal(entries);
  const isToday = day === dayKey();
  const macroCals = total.protein * 4 + total.carbs * 4 + total.fat * 9 || 1;

  return (
    <div className="screen">
      <div className="spread">
        <button className="icon" aria-label="Previous day" onClick={() => setDay(shiftDay(day, -1))}>‹</button>
        <h1 className="center">{fmtDay(day)}</h1>
        <button className="icon" aria-label="Next day" disabled={isToday} onClick={() => setDay(shiftDay(day, 1))}>›</button>
      </div>

      <div className="card">
        <RangeBar label="Calories" value={total.calories} min={targets.calMin} max={targets.calMax} unit="" />
        <RangeBar label="Protein" value={total.protein} min={targets.proteinMin} max={targets.proteinMax} unit="g" />
        <div className="macro-split">
          <span>Carbs <strong>{round(total.carbs)} g</strong>{targets.carbs ? ` / ${targets.carbs}` : ''} <span className="muted">{round((total.carbs * 4 / macroCals) * 100)}%</span></span>
          <span>Fat <strong>{round(total.fat)} g</strong>{targets.fat ? ` / ${targets.fat}` : ''} <span className="muted">{round((total.fat * 9 / macroCals) * 100)}%</span></span>
          <span className="muted">Protein {round((total.protein * 4 / macroCals) * 100)}%</span>
        </div>
      </div>

      <button className="primary big" onClick={() => setAdding(true)}>+ Add food</button>

      {MEALS.map((meal: Meal) => {
        const list = byMeal.get(meal) ?? [];
        if (!list.length) return null;
        const t = sumMacros(list);
        return (
          <div className="card flush" key={meal}>
            <div className="spread pad meal-head"><h2>{meal}</h2><span className="muted small">{round(t.calories)} cal · {round(t.protein)} g P</span></div>
            {list.map((e) => (
              <button key={e.id} className="list-item spread" onClick={() => setEditing(e)}>
                <span>{e.name}<br /><span className="muted small">{e.amount ? `${e.amount} · ` : ''}{round(e.protein)}P {round(e.carbs)}C {round(e.fat)}F</span></span>
                <span className="small">{round(e.calories)}</span>
              </button>
            ))}
          </div>
        );
      })}
      {!entries.length && <p className="muted center">Nothing logged {isToday ? 'yet today' : 'this day'}.</p>}

      {adding && <Suspense fallback={<div className="modal-backdrop"><div className="busy"><div className="spinner" /></div></div>}><AddFood date={day} onClose={() => setAdding(false)} /></Suspense>}
      {editing && <EditEntry entry={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function RangeBar({ label, value, min, max, unit }: { label: string; value: number; min: number; max: number; unit: string }) {
  const scale = max * 1.2;
  const pct = (n: number) => `${Math.min(100, (n / scale) * 100)}%`;
  const v = round(value);
  const status = v < min ? `${round(min - v)}–${round(max - v)}${unit} to go` : v <= max ? 'In range ✓' : `${round(v - max)}${unit} over`;
  const cls = v < min ? '' : v <= max ? 'ok' : 'warn';
  return (
    <div className="range">
      <div className="spread">
        <span><strong className="range-value">{v.toLocaleString()}{unit}</strong> <span className="muted small">{label}</span></span>
        <span className={`small nowrap ${cls}`}>{status}</span>
      </div>
      <div className="muted small">Goal {min.toLocaleString()}–{max.toLocaleString()}{unit}</div>
      <div className="bar range-bar">
        <div className="band" style={{ left: pct(min), width: `calc(${pct(max)} - ${pct(min)})` }} />
        <div className={`fill ${v > max ? 'fatigued' : v >= min ? 'fresh' : 'progress'}`} style={{ width: pct(v) }} />
      </div>
    </div>
  );
}

function EditEntry({ entry, onClose }: { entry: FoodLogEntry; onClose: () => void }) {
  const [e, setE] = useState(entry);
  const save = async () => { await db.foodLog.put(e); onClose(); };
  const remove = async () => { if (confirm(`Delete ${entry.name}?`)) { await db.foodLog.delete(entry.id!); onClose(); } };
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal short" onClick={(ev) => ev.stopPropagation()}>
        <div className="modal-head spread"><strong>Edit food</strong><button className="ghost" onClick={onClose}>Close</button></div>
        <div className="modal-body pad-body stack">
          <input value={e.name} onChange={(ev) => setE({ ...e, name: ev.target.value })} />
          <div className="seg wide">
            {MEALS.map((m) => <button key={m} className={m === e.meal ? 'on' : ''} onClick={() => setE({ ...e, meal: m })}>{m}</button>)}
          </div>
          <div className="macro-grid">
            <label>Amount<input value={e.amount ?? ''} onChange={(ev) => setE({ ...e, amount: ev.target.value })} /></label>
            <label>Calories<NumInput value={e.calories} onChange={(v) => setE({ ...e, calories: v ?? 0 })} /></label>
            <label>Protein g<NumInput decimal value={e.protein} onChange={(v) => setE({ ...e, protein: v ?? 0 })} /></label>
            <label>Carbs g<NumInput decimal value={e.carbs} onChange={(v) => setE({ ...e, carbs: v ?? 0 })} /></label>
            <label>Fat g<NumInput decimal value={e.fat} onChange={(v) => setE({ ...e, fat: v ?? 0 })} /></label>
          </div>
          <button className="primary big" onClick={save}>Save</button>
          <button className="ghost danger" onClick={remove}>Delete</button>
        </div>
      </div>
    </div>
  );
}
