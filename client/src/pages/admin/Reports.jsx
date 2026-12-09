import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { GROUPS, productLabel } from '@npw/shared/catalog.js';
import { monthsSinceEpoch, monthLabel } from '@npw/shared/dates.js';
import { api } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import { useApi, useTitle } from '../../hooks.js';
import { download, chartPoints } from '../../lib/format.js';
import { buildPdf, buildXlsx } from '../../lib/export.js';
import { Icon, Money, Pct, Empty, ErrorBox, Loading, PageHead } from '../../components/ui.jsx';
import { useToast } from '../../components/feedback.jsx';
import { LineChart, SERIES_COLORS } from '../../components/charts.jsx';

const TYPES = [['daily', 'Daily price report', 'file'], ['monthly', 'Monthly price report', 'file'], ['market', 'Market comparison', 'map'], ['history', 'Historical trend', 'chart']];
const pesoFmt = (v) => '₱' + v.toFixed(2);

export default function Reports() {
  useTitle('Reports');
  const { user, meta } = useAuth(); const toast = useToast();
  const [params, setParams] = useSearchParams();
  const months = useMemo(() => monthsSinceEpoch(), []);
  const type = TYPES.some(([t]) => t === params.get('type')) ? params.get('type') : 'daily';
  const [f, setF] = useState({ date: meta?.today || '', month: months[1] || months[0], group: '', weeks: '8', hg: 'rice', product: 'rice:nfa-rice-nfa-rice-well-milled', market: '', period: '52', proj: false });
  const set = (patch) => setF((x) => ({ ...x, ...patch }));
  const productsApi = useApi(type === 'history' ? '/products?all=1' : null);
  const marketsApi = useApi(type === 'history' ? '/markets' : null);
  const groupProducts = (productsApi.data?.products || []).filter((p) => p.groupId === f.hg);

  const query = type === 'daily' ? `date=${f.date}&group=${f.group}` : type === 'monthly' ? `month=${f.month}&group=${f.group}` : type === 'market' ? `weeks=${f.weeks}&group=${f.group}` : `product=${encodeURIComponent(f.product)}&market=${f.market}&period=${f.period}&proj=${f.proj ? 1 : 0}`;
  const report = useApi(type === 'daily' && !f.date ? null : `/reports/${type}?${query}`);
  const r = report.data;
  const series = useMemo(() => r?.chart?.map((s, i) => ({ name: s.name, dashed: s.dashed, color: SERIES_COLORS[i], points: chartPoints(s.points) })) || null, [r]);
  useEffect(() => { if (!f.date && meta?.today) set({ date: meta.today }); }, [meta, f.date]);

  const fname = (ext) => r.title.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase().slice(0, 70) + '.' + ext;
  const notes = () => [`Generated ${new Date().toLocaleString('en-PH')} by ${user.name}`, 'Sample data, not live market prices.'];
  const exported = async (kind, name) => { try { await api.post('/reports/exported', { kind, title: r.title }); } catch {} toast(<>Downloaded <b>{name}</b> ({r.rows.length} rows).</>); };
  const exportPdf = () => { try { const n = fname('pdf'); download(n, buildPdf({ title: r.title, subtitle: r.subtitle, notes: notes(), columns: r.columns, rows: r.rows.map((row) => row.map((v, i) => (v == null ? '-' : r.columns[i].pct ? (v > 0 ? '+' : '') + v + '%' : typeof v === 'number' && r.columns[i].money ? v.toFixed(2) : v))) })); exported('PDF', n); } catch (e) { toast('PDF export failed: ' + e.message, 'error'); } };
  const exportXlsx = () => { try { const n = fname('xlsx'); download(n, buildXlsx({ sheetName: type, title: r.title + ' - ' + r.subtitle, notes: notes(), columns: r.columns, rows: r.rows })); exported('Excel', n); } catch (e) { toast('Excel export failed: ' + e.message, 'error'); } };

  const groupSel = <div className="field inline"><label htmlFor="rf-g">Group</label><select id="rf-g" value={f.group} onChange={(e) => set({ group: e.target.value })}><option value="">All groups</option>{GROUPS.map((g) => <option key={g.id} value={g.id}>{g.short}</option>)}</select></div>;
  const cell = (v, c) => (v == null ? <span className="muted">-</span> : c.pct ? <Pct v={v} /> : c.money ? <Money v={v} /> : String(v));

  return <>
    <PageHead title="Reports" sub="Export as PDF or Excel." />
    <div className="tabs" role="tablist" aria-label="Report type">{TYPES.map(([id, l, ic]) => <button key={id} role="tab" aria-selected={type === id} onClick={() => setParams({ type: id }, { replace: true })}><Icon name={ic} />{l}</button>)}</div>
    <div className="card"><div className="toolbar">
      {type === 'daily' ? <><div className="field inline"><label htmlFor="rf-date">Date</label><input type="date" id="rf-date" value={f.date} max={meta?.today} min="2022-01-01" onChange={(e) => set({ date: e.target.value })} /></div>{groupSel}</> : null}
      {type === 'monthly' ? <><div className="field inline"><label htmlFor="rf-month">Month</label><select id="rf-month" value={f.month} onChange={(e) => set({ month: e.target.value })}>{months.map((m) => <option key={m} value={m}>{monthLabel(m)}</option>)}</select></div>{groupSel}</> : null}
      {type === 'market' ? <><div className="field inline"><label htmlFor="rf-weeks">Period</label><select id="rf-weeks" value={f.weeks} onChange={(e) => set({ weeks: e.target.value })}>{[['4', 'Last 4 weeks'], ['8', 'Last 8 weeks'], ['12', 'Last 12 weeks']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>{groupSel}</> : null}
      {type === 'history' ? <>
        <div className="field inline"><label htmlFor="rf-hg">Group</label><select id="rf-hg" value={f.hg} onChange={(e) => { const first = (productsApi.data?.products || []).find((p) => p.groupId === e.target.value); set({ hg: e.target.value, product: first?.id || '' }); }}>{GROUPS.map((g) => <option key={g.id} value={g.id}>{g.short}</option>)}</select></div>
        <div className="field inline"><label htmlFor="rf-hp">Product</label><select id="rf-hp" value={f.product} onChange={(e) => set({ product: e.target.value })}>{groupProducts.map((x) => <option key={x.id} value={x.id}>{productLabel(x)}{x.subgroup && !productLabel(x).includes(x.subgroup) ? ` (${x.subgroup})` : ''}</option>)}</select></div>
        <div className="field inline"><label htmlFor="rf-hm">Market / source</label><select id="rf-hm" value={f.market} onChange={(e) => set({ market: e.target.value })}><option value="">All vendors - weekly highest</option>{(marketsApi.data?.markets || []).map((m) => <option key={m.id} value={m.id}>MASO field: {m.name}</option>)}</select></div>
        <div className="field inline"><label htmlFor="rf-per">Period</label><select id="rf-per" value={f.period} onChange={(e) => set({ period: e.target.value })}>{[['12', '12 weeks'], ['26', '6 months'], ['52', '1 year'], ['104', '2 years'], ['all', 'Since 2022']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
        <label className="check"><input type="checkbox" checked={f.proj && !f.market} disabled={!!f.market} onChange={(e) => set({ proj: e.target.checked })} /> Projection</label>
      </> : null}
    </div>
      <div className="report-head"><div><h2>{r?.title || TYPES.find(([t]) => t === type)[1]}</h2><p className="muted small">{r?.subtitle || ''}</p></div>
        <div className="row-actions"><button className="btn btn-ghost" disabled={!r?.rows.length} onClick={exportPdf}><Icon name="download" />Export PDF</button><button className="btn btn-ghost" disabled={!r?.rows.length} onClick={exportXlsx}><Icon name="download" />Export Excel</button></div></div>
      {report.error ? <ErrorBox error={report.error} /> : !r || report.loading ? <Loading>Building report...</Loading> : <>
        {series ? <LineChart series={series} format={pesoFmt} ariaLabel={r.title} /> : null}
        {r.rows.length ? <><div className="table-wrap"><table className="tbl"><thead><tr>{r.columns.map((c) => <th key={c.label} scope="col" className={c.num ? 'num' : ''}>{c.label}</th>)}</tr></thead>
          <tbody>{r.rows.slice(0, 400).map((row, ri) => <tr key={ri}>{row.map((v, i) => <td key={i} className={r.columns[i].num ? 'num' : ''} data-label={r.columns[i].label}><div className="cell">{cell(v, r.columns[i])}</div></td>)}</tr>)}</tbody></table></div>
          <p className="muted small">{r.rows.length} row{r.rows.length === 1 ? '' : 's'}{r.rows.length > 400 ? ' (first 400 shown; exports include all)' : ''}.</p></>
          : <Empty icon="file">{r.empty}</Empty>}
      </>}
    </div>
  </>;
}
