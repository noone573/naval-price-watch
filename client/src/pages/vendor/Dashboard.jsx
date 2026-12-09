import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { groupById, productLabel } from '@npw/shared/catalog.js';
import { DAYS, weekStart, isoDate } from '@npw/shared/dates.js';
import { useAuth } from '../../auth.jsx';
import { useApi, useTitle } from '../../hooks.js';
import { fmtDate } from '../../lib/format.js';
import { Icon, Money, Table, Pager, paginate, StatusBadge, ErrorBox, Loading, PageHead, usePaged } from '../../components/ui.jsx';

function nextDeadline(s) {
  const d = new Date(weekStart(new Date()).getTime() + DAYS.indexOf(s.deadlineDay) * 86400000);
  const [h, m] = s.deadlineTime.split(':').map(Number); d.setHours(h, m, 0, 0);
  if (d < new Date()) d.setDate(d.getDate() + 7);
  return d;
}

export default function VendorDashboard() {
  useTitle('Vendor dashboard');
  const { user, meta } = useAuth();
  const { data, error } = useApi('/vendor/submissions');
  const ann = useApi('/vendor/announcements');
  const [annRows, annPager] = usePaged(ann.data?.announcements || [], 4, '', 'announcement');
  const [f, setF] = useState('all'); const [page, setPage] = useState(1);
  const all = useMemo(() => data?.submissions || [], [data]);
  if (error) return <ErrorBox error={error} />;
  if (!data || !meta) return <Loading />;
  const wsIso = isoDate(weekStart(new Date()));
  const c = { total: all.length, pending: all.filter((s) => s.status === 'pending').length, approved: all.filter((s) => s.status === 'approved').length, rejected: all.filter((s) => s.status === 'rejected').length };
  const thisWeek = all.filter((s) => s.date >= wsIso).length;
  const dl = nextDeadline(meta.settings);
  const rows = all.filter((s) => f === 'all' || s.status === f);
  const [pageRows, cur] = paginate(rows, page, 10);
  const kpi = (l, v, ic, tone = '', sub = '') => <div className={`kpi static ${tone}`}><span className="kpi-ico"><Icon name={ic} /></span><span className="kpi-v">{v}</span><span className="kpi-l">{l}</span>{sub ? <span className="kpi-s muted small">{sub}</span> : null}</div>;
  return <>
    <PageHead title={`Welcome, ${user.name.split(' ')[0]}`} sub={`${user.business} · Stall ${user.stall}`} actions={<Link className="btn btn-primary" to="/vendor/price-input"><Icon name="edit3" />Submit prices</Link>} />
    <div className={`alert ${thisWeek ? 'alert-ok' : 'alert-warn'}`}><Icon name={thisWeek ? 'checkCircle' : 'clock'} /><div>{thisWeek ? <>You've submitted <b>{thisWeek}</b> price{thisWeek > 1 ? 's' : ''} this week.</> : <b>You have not submitted prices this week.</b>} Next deadline: <b>{dl.toLocaleDateString('en-PH', { weekday: 'long', month: 'short', day: 'numeric' })}, {dl.toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit' })}</b>.</div></div>
    <div className="kpis">{kpi('Total submissions', c.total, 'upload')}{kpi('Pending review', c.pending, 'clock', c.pending ? 'warn' : '')}{kpi('Approved', c.approved, 'checkCircle', 'ok')}{kpi('Rejected', c.rejected, 'xCircle', c.rejected ? 'bad' : '', c.rejected ? 'See reasons below' : '')}{kpi('Products sold', new Set(all.map((s) => s.productId)).size, 'tag', '', `${user.groups.length} categor${user.groups.length === 1 ? 'y' : 'ies'}`)}</div>
    <div className="grid-main-side">
      <section className="card"><div className="card-head"><h2>My submissions</h2>
        <div className="seg" role="tablist" aria-label="Filter by status">{['all', 'pending', 'approved', 'rejected'].map((x) => <button key={x} role="tab" aria-selected={f === x} onClick={() => { setF(x); setPage(1); }}>{x[0].toUpperCase() + x.slice(1)}</button>)}</div></div>
        <Table caption="My submissions" rows={pageRows} empty={f === 'all' ? 'You have not submitted any prices yet. Select "Submit prices" to start.' : `No ${f} submissions.`} cols={[
          { label: 'Date', render: (s) => fmtDate(s.date) },
          { label: 'Product', render: (s) => (s.product ? <><b>{productLabel(s.product)}</b><div className="muted small">{groupById(s.product.groupId).short}{s.product.subgroup && !productLabel(s.product).includes(s.product.subgroup) ? ' · ' + s.product.subgroup : ''}</div></> : <span className="muted">Product removed</span>) },
          { label: 'Price', cls: 'num', render: (s) => <b><Money v={s.price} unit={s.product?.unit} /></b> },
          { label: 'Status', render: (s) => <><StatusBadge status={s.status} />{s.status === 'rejected' && s.reviewNote ? <div className="reject-note"><b>Reason:</b> {s.reviewNote}</div> : null}{s.status === 'pending' ? <div className="muted small">Waiting for review</div> : null}</> },
          { label: '', labelText: 'Action', render: (s) => (s.status === 'rejected' && s.product?.active ? <Link className="btn btn-ghost xs" to="/vendor/price-input"><Icon name="edit3" />Resubmit</Link> : null) },
        ]} /><Pager total={rows.length} page={cur} size={10} onPage={setPage} /></section>
      <aside className="stack-gap">
        <section className="card"><div className="card-head"><h2>Announcements</h2></div><ul className="ann">{annRows.map((a) => <li key={a.id}><b>{a.title}</b><p>{a.body}</p><span className="muted small">{fmtDate(a.date)}</span></li>)}</ul>{annPager}</section>
        <section className="card"><h2>My categories</h2><div className="tags">{user.groups.map((g) => <span key={g} className="tag lg"><span className={`gt-ico xs g-${g}`}><Icon name={groupById(g).icon} /></span>{groupById(g).name}</span>)}</div><p className="muted small">Change these in <Link to="/vendor/profile">My profile</Link>.</p></section>
      </aside></div>
  </>;
}
