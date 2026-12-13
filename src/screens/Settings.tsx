import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import type { Template } from '../data/catalog';
import { db, exportData, getTargets, importData, type Targets } from '../data/db';
import { apiKey } from '../logic/apiKey';
import { getThemePref, setThemePref, type ThemePref } from '../theme';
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
      <ThemeCard />
      <TargetsCard />
      <ApiKeyCard />
      <div className="card">
        <h2>Backup</h2>
        <p className="muted small">Your workouts and food log live only on this device. Download a backup now and then. (Your API key is not included.)</p>
        <div className="chip-row">
          <button className="secondary" onClick={doExport}>Download backup</button>
          <label className="secondary file-btn">
            Restore backup
            <input type="file" accept="application/json" onChange={(e) => e.target.files?.[0] && doImport(e.target.files[0])} />
          </label>
        </div>
        {msg && <p className="small">{msg}</p>}
      </div>
      <p className="muted small center">Lift Tracker v0.2 · Weights in lb</p>
    </div>
  );
}

function ThemeCard() {
  const [pref, setPref] = useState<ThemePref>(getThemePref());
  const options: { id: ThemePref; label: string }[] = [
    { id: 'light', label: 'Light' }, { id: 'dark', label: 'Dark' }, { id: 'system', label: 'Match phone' },
  ];
  return (
    <div className="card">
      <h2>Appearance</h2>
      <div className="seg wide">
        {options.map((o) => (
          <button key={o.id} className={pref === o.id ? 'on' : ''} onClick={() => { setThemePref(o.id); setPref(o.id); }}>{o.label}</button>
        ))}
      </div>
    </div>
  );
}

function TargetsCard() {
  const targets = useLiveQuery(getTargets);
  if (!targets) return null;
  const set = (patch: Partial<Targets>) => db.settings.put({ key: 'targets', value: { ...targets, ...patch } });
  return (
    <div className="card">
      <h2>Daily nutrition goals</h2>
      <div className="target-grid">
        <span>Calories</span>
        <NumInput className="mini" ariaLabel="Calories minimum" value={targets.calMin} onChange={(v) => v && set({ calMin: v })} />
        <span>to</span>
        <NumInput className="mini" ariaLabel="Calories maximum" value={targets.calMax} onChange={(v) => v && set({ calMax: v })} />
        <span>Protein g</span>
        <NumInput className="mini" ariaLabel="Protein minimum" value={targets.proteinMin} onChange={(v) => v && set({ proteinMin: v })} />
        <span>to</span>
        <NumInput className="mini" ariaLabel="Protein maximum" value={targets.proteinMax} onChange={(v) => v && set({ proteinMax: v })} />
        <span>Carbs g</span>
        <NumInput className="mini" ariaLabel="Carbs target" placeholder="–" value={targets.carbs} onChange={(v) => set({ carbs: v })} />
        <span />
        <span className="muted small">optional</span>
        <span>Fat g</span>
        <NumInput className="mini" ariaLabel="Fat target" placeholder="–" value={targets.fat} onChange={(v) => set({ fat: v })} />
        <span />
        <span className="muted small">optional</span>
      </div>
    </div>
  );
}

function ApiKeyCard() {
  const [saved, setSaved] = useState(apiKey.get());
  const [draft, setDraft] = useState('');
  return (
    <div className="card">
      <h2>AI food estimates</h2>
      <p className="muted small">
        Photo and description estimates use your own Anthropic API key (console.anthropic.com → API Keys), about 2–3¢ per estimate.
        It is stored only on this device: never in backups or on GitHub. Don't paste it anywhere else.
      </p>
      {saved ? (
        <div className="spread">
          <span className="small">Key saved: ••••{saved.slice(-4)}</span>
          <button className="ghost danger" onClick={() => { apiKey.clear(); setSaved(''); }}>Remove</button>
        </div>
      ) : (
        <div className="spread">
          <input type="password" autoComplete="off" placeholder="sk-ant-…" value={draft} onChange={(e) => setDraft(e.target.value)} />
          <button className="secondary" disabled={!draft.trim().startsWith('sk-ant-')} onClick={() => { apiKey.set(draft); setSaved(apiKey.get()); setDraft(''); }}>Save</button>
        </div>
      )}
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
