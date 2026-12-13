/** Minimal line chart for one series over time. */
export function LineChart({ points, unit = 'lb' }: { points: { x: number; y: number }[]; unit?: string }) {
  if (points.length < 2) return <p className="muted small">Log this exercise twice to see a trend.</p>;
  const W = 320, H = 140, P = { l: 36, r: 10, t: 10, b: 20 };
  const xs = points.map((p) => p.x), ys = points.map((p) => p.y);
  const [x0, x1] = [Math.min(...xs), Math.max(...xs)];
  let [y0, y1] = [Math.min(...ys), Math.max(...ys)];
  if (y0 === y1) { y0 -= 5; y1 += 5; }
  const pad = (y1 - y0) * 0.1; y0 -= pad; y1 += pad;
  const sx = (x: number) => P.l + ((x - x0) / (x1 - x0 || 1)) * (W - P.l - P.r);
  const sy = (y: number) => P.t + (1 - (y - y0) / (y1 - y0)) * (H - P.t - P.b);
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join(' ');
  const ticks = [y0 + pad, (y0 + y1) / 2, y1 - pad];
  const fmt = (ms: number) => new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label={`Trend in ${unit}`}>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={P.l} x2={W - P.r} y1={sy(t)} y2={sy(t)} className="grid" />
          <text x={P.l - 6} y={sy(t) + 4} textAnchor="end" className="axis">{Math.round(t)}</text>
        </g>
      ))}
      <path d={d} className="line" />
      {points.map((p) => <circle key={p.x} cx={sx(p.x)} cy={sy(p.y)} r={3} className="dot" />)}
      <text x={P.l} y={H - 4} className="axis">{fmt(x0)}</text>
      <text x={W - P.r} y={H - 4} textAnchor="end" className="axis">{fmt(x1)}</text>
    </svg>
  );
}
