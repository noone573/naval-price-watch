import { useEffect, useRef } from 'react';
import { usePaged } from './ui.jsx';
import { lineChart, divergingBars, unobserve, SERIES_COLORS } from '../lib/charts.js';
export { SERIES_COLORS };

export function LineChart({ series, format = (v) => v.toFixed(2), height = 280, ariaLabel = 'Line chart', className = 'chart-box' }) {
  const ref = useRef(null);
  useEffect(() => { const el = ref.current; lineChart(el, { series, format, height, ariaLabel }); return () => unobserve(el); }, [series, format, height, ariaLabel]);
  return <div ref={ref} className={className} />;
}

export function DivergingBars({ rows, ariaLabel }) {
  const ref = useRef(null);
  useEffect(() => { const el = ref.current; divergingBars(el, rows, { ariaLabel }); return () => unobserve(el); }, [rows, ariaLabel]);
  return <div ref={ref} />;
}

export function Sparkline({ points, color = 'var(--s1)', w = 96, h = 28 }) {
  if (!points || points.length < 2) return null;
  const v = points.map((p) => p.price); const lo = Math.min(...v), hi = Math.max(...v);
  const d = v.map((y, i) => `${i ? 'L' : 'M'}${((i / (v.length - 1)) * (w - 4) + 2).toFixed(1)},${(h - 3 - ((y - lo) / (hi - lo || 1)) * (h - 6)).toFixed(1)}`).join('');
  return <svg className="spark" viewBox={`0 0 ${w} ${h}`} width={w} height={h} aria-hidden="true"><path d={d} fill="none" style={{ stroke: color }} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>;
}

export function ChartTable({ series, format }) {
  const dates = [...new Set(series.flatMap((s) => s.points.map((p) => +p.date)))].sort((a, b) => b - a);
  const [shown, pager] = usePaged(dates, 13, series.map((s) => s.name + s.points.length).join('|'), 'week');
  const lookup = series.map((s) => new Map(s.points.map((p) => [+p.date, p.price])));
  return (
    <details className="chart-table"><summary>View chart data as a table</summary>
      <div className="table-wrap"><table className="tbl compact"><thead><tr><th scope="col">Week of</th>{series.map((s) => <th key={s.name} scope="col" className="num">{s.name}</th>)}</tr></thead>
        <tbody>{shown.map((t) => <tr key={t}><td data-label="Week of">{new Date(t).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })}</td>
          {series.map((s, i) => { const v = lookup[i].get(t); return <td key={s.name} className="num" data-label={s.name}>{v != null ? format(v) : '-'}</td>; })}</tr>)}</tbody></table></div>
      {pager}
    </details>
  );
}
