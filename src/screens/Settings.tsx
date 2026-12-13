import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import type { Template } from '../data/catalog';
import { db, exportData, importData } from '../data/db';
import { ExercisePicker } from '../components/ExercisePicker';
import { NumInput } from '../components/NumInput';

export function Settings() {
  const templates = useLiveQuery(() => db.templates.orderBy('order').toArray());
  const exercises = useLiveQuery(() => db.exercises.toArray());
  const [editing, setEditing] = useState<string | null>(null);
  const [msg, setMsg] = useState('');
  if (!templates || !exercises) return null;

  const tpl = templates.find((t) => t.id === editing);
  if (tpl) return <TemplateEditor template={tpl} onDone={() => setEditing(null)} />;

  const doExport = async () => {
    const blob = new Blob([await exportData()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `lift-tracker-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    setMsg('Backup downloaded.');
  };
  const doImport = async (file: File) => {
    if (!confirm('Restoring replaces everything in the app with the backup. Continue?')) return;
    try {
      await importData(await file.text());
      setMsg('Backup restored.');
    } catch (e) {
      setMsg(`Could not restore: ${(e as Error).message}`);
    }
  };

  return (
    <div className="screen">
      <h1>Settings</h1>
      <div className="card flush">
        <h2 className="pad">Split</h2>
        {templates.map((t) => (
          <button key={t.id} className="list-item spread" onClick={() => setEditing(t.id)}>
            <span>{t.order + 1}. {t.name}</span>
            <span className="muted small">{t.exerciseIds.length} exercises · {t.sets}×{t.reps}</span>
          </button>
        ))}
      </div>
      <div className="card">
        <h2>Backup</h2>
        <p className="muted small">Your data lives only on this device. Download a backup now and then.</p>
        <div className="chip-row">
          <button className="secondary" onClick={doExport}>Download backup</button>
          <label className="secondary file-btn">
            Restore backup
            <input type="file" accept="application/json" onChange={(e) => e.target.files?.[0] && doImport(e.target.files[0])} />
          </label>
        </div>
        {msg && <p className="small">{msg}</p>}
      </div>
      <p className="muted small center">Lift Tracker v0.1 · Weights in lb</p>
    </div>
  );
}

function TemplateEditor({ template, onDone }: { template: Template; onDone: () => void }) {
  const exercises = useLiveQuery(() => db.exercises.toArray());
  const [picking, setPicking] = useState(false);
  if (!exercises) return null;
  const names = new Map(exercises.map((e) => [e.id, e.name]));
  const update = (patch: Partial<Template>) => db.templates.update(template.id, patch);
  const ids = template.exerciseIds;
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= ids.length) return;
    const next = [...ids];
    [next[i], next[j]] = [next[j], next[i]];
    update({ exerciseIds: next });
  };

  return (
    <div className="screen">
      <button className="ghost back" onClick={onDone}>← Settings</button>
      <input className="search title-input" value={template.name} onChange={(e) => update({ name: e.target.value })} aria-label="Day name" />
      <div className="card spread">
        <label>Sets <NumInput className="mini" value={template.sets} onChange={(v) => v && update({ sets: v })} /></label>
        <label>Reps <NumInput className="mini" value={template.reps} onChange={(v) => v && update({ reps: v })} /></label>
      </div>
      <div className="card flush">
        {ids.map((id, i) => (
          <div className="list-item spread" key={`${id}-${i}`}>
            <span>{names.get(id) ?? id}</span>
            <span className="entry-actions">
              <button className="icon" onClick={() => move(i, -1)}>↑</button>
              <button className="icon" onClick={() => move(i, 1)}>↓</button>
              <button className="icon" onClick={() => update({ exerciseIds: ids.filter((_, j) => j !== i) })}>✕</button>
            </span>
          </div>
        ))}
      </div>
      <button className="secondary big" onClick={() => setPicking(true)}>+ Add exercise</button>
      {picking && (
        <ExercisePicker exercises={exercises} onClose={() => setPicking(false)}
          onPick={(e) => { update({ exerciseIds: [...ids, e.id] }); setPicking(false); }} />
      )}
    </div>
  );
}
