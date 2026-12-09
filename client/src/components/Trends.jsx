import { useEffect, useState } from 'react';
import { GROUPS } from '@npw/shared/catalog.js';
import { api } from '../api.js';
import { chartPoints } from '../lib/format.js';
import { LineChart, ChartTable, SERIES_COLORS } from './charts.jsx';
import { Empty, ErrorBox } from './ui.jsx';
import { useToast } from './feedback.jsx';

export const PERIODS = [['12', '12 weeks'], ['26', '6 months'], ['52', '1 year'], ['all', 'Since 2022']];
export const fromWeek = (curWeek, period) => Math.max(0, curWeek - (period === 'all' ? curWeek + 1 : +period) + 1);
const idxFmt = (v) => v.toFixed(0);
const idxFmt1 = (v) => v.toFixed(1);

export function GroupChips({ selected, onChange }) {
  const toast = useToast();
  const toggle = (g) => {
    if (selected.includes(g)) onChange(selected.filter((x) => x !== g));
    else if (selected.length >= 4) toast('Compare up to 4 groups at a time. Deselect one first.', 'info');
    else onChange([...selected, g]);
  };
  return <div className="chips" role="group" aria-label="Commodity groups to compare (up to 4)">{GROUPS.map((g) => <button key={g.id} type="button" className="chip" aria-pressed={selected.includes(g.id)} onClick={() => toggle(g.id)}>{g.short}</button>)}</div>;
}

export function GroupIndexChart({ groups, from, height = 280, ariaLabel = 'Group price index trend' }) {
  const [state, setState] = useState({ series: null, error: null });
  const key = groups.join(',');
  useEffect(() => {
    if (!groups.length) return;
    let live = true;
    api.get(`/public/group-index?groups=${key}&from=${from}`).then((d) => live && setState({ error: null, series: d.series.map((s, i) => ({ name: GROUPS.find((g) => g.id === s.groupId).short, color: SERIES_COLORS[i], points: chartPoints(s.points) })) })).catch((error) => live && setState({ series: null, error }));
    return () => { live = false; };
  }, [key, from]);
  const { series } = state;
  if (!groups.length) return <Empty icon="chart">Select at least one commodity group above.</Empty>;
  if (state.error) return <ErrorBox error={state.error} />;
  if (!series) return <div className="chart-box"><div className="loading-line" role="status">Loading chart...</div></div>;
  return <><LineChart series={series} format={idxFmt} height={height} ariaLabel={ariaLabel} /><ChartTable series={series} format={idxFmt1} /></>;
}

export function PeriodSelect({ id, value, onChange, options = PERIODS }) {
  return <div className="field inline"><label htmlFor={id}>Period</label><select id={id} value={value} onChange={(e) => onChange(e.target.value)}>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>;
}

