import { useLiveQuery } from 'dexie-react-hooks';
import { MUSCLES, MUSCLE_INFO, type Muscle } from '../data/catalog';
import { db } from '../data/db';
import { computeFatigue, FATIGUE_WINDOW_MS, FULL_SESSION_SETS, READY_PCT } from '../logic/fatigue';

const REGIONS = ['Push', 'Pull', 'Legs', 'Core'] as const;

function fmtHours(h: number) {
  if (h < 1) return '< 1h';
  if (h < 24) return `~${Math.round(h)}h`;
  return `~${Math.round(h / 24 * 10) / 10}d`;
}

export function Recovery() {
  const since = Date.now() - FATIGUE_WINDOW_MS;
  const workouts = useLiveQuery(() => db.workouts.where('startedAt').above(since).toArray());
  const exercises = useLiveQuery(() => db.exercises.toArray());
  if (!workouts || !exercises) return null;

  const fatigue = computeFatigue(workouts, new Map(exercises.map((e) => [e.id, e])));
  const fresh = MUSCLES.filter((m) => fatigue[m].status === 'fresh');

  return (
    <div className="screen">
      <h1>Recovery</h1>
      <div className="card">
        <div className="muted small">Ready to train</div>
        <div>{fresh.length === MUSCLES.length ? 'Everything is fresh.' : fresh.map((m) => MUSCLE_INFO[m].label).join(', ') || 'Nothing fully recovered yet.'}</div>
      </div>

      {REGIONS.map((region) => (
        <div key={region} className="card">
          <h2>{region}</h2>
          {MUSCLES.filter((m) => MUSCLE_INFO[m].region === region).map((m: Muscle) => {
            const f = fatigue[m];
            return (
              <div className="fatigue-row" key={m}>
                <span className="fatigue-label">{MUSCLE_INFO[m].label}</span>
                <div className="bar"><div className={`fill ${f.status}`} style={{ width: `${Math.min(100, f.pct)}%` }} /></div>
                <span className="fatigue-pct">{Math.round(f.pct)}%</span>
                <span className="fatigue-eta muted small">{f.status === 'fresh' ? 'ready' : fmtHours(f.hoursToReady)}</span>
              </div>
            );
          })}
        </div>
      ))}

      <details className="card">
        <summary>How this is calculated</summary>
        <p className="small">
          Each completed set adds fatigue to the muscles it works: 1.0 for the main muscle, less for helpers
          (bench press: chest 1.0, front delts 0.5, triceps 0.5). Sets logged with RIR count less the further from failure they are.
          Fatigue then fades with a half-life of about 18h for calves and abs, and up to 36h for hamstrings and lower back.
        </p>
        <p className="small">
          100% ≈ {FULL_SESSION_SETS} hard sets for that muscle, a full training day. Below {READY_PCT}% counts as ready.
          It is an estimate, not a measurement: how you feel wins.
        </p>
      </details>
    </div>
  );
}
