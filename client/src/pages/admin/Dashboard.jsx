import { useState } from 'react';
import { Link } from 'react-router-dom';
import { groupById, productLabel } from '@npw/shared/catalog.js';
import { api } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import { useApi, useTitle } from '../../hooks.js';
import { fmtDate } from '../../lib/format.js';
import { Icon, Money, Empty, ErrorBox, Loading, PageHead } from '../../components/ui.jsx';
import { useToast } from '../../components/feedback.jsx';
import { useShell } from '../../components/Layout.jsx';
import { DivergingBars } from '../../components/charts.jsx';
import { GroupChips, GroupIndexChart, PeriodSelect, fromWeek } from '../../components/Trends.jsx';
import Assistant from '../../components/Assistant.jsx';

export default function AdminDashboard() {
  useTitle('Dashboard');
  const { meta } = useAuth(); const toast = useToast(); const { refreshBadges } = useShell();
  const { data, error, reload } = useApi('/admin/dashboard');
  const summary = useApi('/public/summary');
  const [groups, setGroups] = useState(['rice', 'vegetables', 'pork', 'fish']); const [period, setPeriod] = useState('26');
  const thr = meta?.settings.anomalyThreshold ?? 15;
  const approve = async (s) => {
    try { await api.post('/submissions/review', { ids: [s.id], status: 'approved' }); toast('Submission approved and published to the public summary.'); reload(); refreshBadges(); }
    catch (e) { toast(e.message, 'error'); }
  };
  if (error) return <ErrorBox error={error} />;
  if (!data) return <Loading />;
  const k = data.kpis;
  const kpi = (label, value, ic, sub, href, tone = '') => <Link className={`kpi ${tone}`} to={href}><span className="kpi-ico"><Icon name={ic} /></span><span className="kpi-v">{value}</span><span className="kpi-l">{label}</span><span className="kpi-s muted small">{sub}</span></Link>;
  return <>
    <PageHead title="Dashboard" sub={`Week of ${fmtDate(data.weekStart)}`} actions={<><Link className="btn btn-primary" to="/admin/price-input"><Icon name="clipboard" />Enter field prices</Link></>} />
    <div className="kpis">
      {kpi('Monitored products', k.activeProducts, 'tag', `${k.inactiveProducts} inactive`, '/admin/products')}
      {kpi('Active vendors', k.activeVendors, 'store', `${k.pendingVendors} awaiting approval`, '/admin/vendors')}
      {kpi('Pending submissions', k.pendingSubmissions, 'clock', 'Need review', '/admin/price-validation', k.pendingSubmissions ? 'warn' : '')}
      {kpi('Price updates this week', k.updatesThisWeek, 'chart', 'Vendor + field records', '/admin/reports')}
    </div>
    <div className="grid-2">
      <section className="card span-2-lg"><div className="card-head"><div><h2>Weekly price trends</h2><p className="muted small">Price index by group, first week = 100.</p></div>
        <PeriodSelect id="d-period" value={period} onChange={setPeriod} /></div>
        <GroupChips selected={groups} onChange={setGroups} />
        {meta ? <GroupIndexChart groups={groups} from={fromWeek(meta.curWeek, period)} height={260} /> : null}</section>
      <section className="card"><div className="card-head"><div><h2>Commodity-group comparison</h2><p className="muted small">Average weekly change.</p></div></div>
        <DivergingBars rows={data.bars} ariaLabel="Average weekly change by group" /></section>
      <section className="card"><div className="card-head"><h2>Pending vendor submissions</h2><Link className="btn btn-ghost sm" to="/admin/price-validation">Review all <Icon name="chevronRight" /></Link></div>
        {data.pending.length ? <ul className="plist-mini">{data.pending.map((s) => { const p = s.product, v = s.vendor, d = s.deviation; return (
          <li key={s.id}><div><b>{p ? productLabel(p) : 'Removed product'}</b> <span className="muted small">{p ? groupById(p.groupId).short : ''}</span><div className="muted small">{v?.business || '?'} · Stall {v?.stall || '?'} · {fmtDate(s.date)}</div></div>
            <div className="pm-r"><b><Money v={s.price} unit={p?.unit} /></b>{d != null && Math.abs(d) > thr ? <span className="badge badge-bad" title={`Differs from last week's highest by more than ${thr}%`}><Icon name="alert" />{d > 0 ? '+' : ''}{d.toFixed(0)}%</span> : null}
              <div className="row-actions"><button className="btn btn-ok xs" onClick={() => approve(s)} aria-label={`Approve ${p ? productLabel(p) : ''} from stall ${v?.stall}`}><Icon name="check" />Approve</button><Link className="btn btn-ghost xs" to={`/admin/price-validation?id=${s.id}`}>Review</Link></div></div></li>); })}</ul>
          : <Empty icon="checkCircle">No submissions are waiting for review.</Empty>}</section>
    </div>
    <div className="section"><Assistant products={summary.data?.products || []} /></div>
  </>;
}
