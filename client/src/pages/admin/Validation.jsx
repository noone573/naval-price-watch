import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { GROUPS, FIELD_DEFS, groupById, productLabel } from '@npw/shared/catalog.js';
import { api } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import { useApi, useTitle, useDebounced } from '../../hooks.js';
import { fmtDate, fmtDateTime, timeAgo, norm } from '../../lib/format.js';
import { Icon, Money, Pct, Table, Pager, paginate, StatusBadge, OriginTag, ErrorBox, Loading, PageHead, Field, inv } from '../../components/ui.jsx';
import { Modal, useToast } from '../../components/feedback.jsx';
import { useShell } from '../../components/Layout.jsx';

const REASONS = ['Price is outside the expected range - please re-check.', 'Wrong unit (e.g. per ½ kg instead of per kg).', 'Product or variety selected incorrectly.', 'Volume sold is inconsistent with volume purchased.'];
const sub = (p) => (p.subgroup && !productLabel(p).includes(p.subgroup) ? ' · ' + p.subgroup : '');

export default function Validation() {
  useTitle('Price validation');
  const { meta } = useAuth(); const toast = useToast(); const { refreshBadges } = useShell();
  const [params, setParams] = useSearchParams();
  const { data, error, reload } = useApi('/submissions');
  const [tab, setTab] = useState('pending'); const [q, setQ] = useState(''); const [g, setG] = useState(''); const [flagged, setFlagged] = useState(false); const [page, setPage] = useState(1);
  const [sel, setSel] = useState(new Set()); const [detail, setDetail] = useState(null); const [rejecting, setRejecting] = useState(null);
  const dq = useDebounced(q); const thr = meta?.settings.anomalyThreshold ?? 15;
  const subs = data?.submissions || [];
  const opened = useRef(false);
  useEffect(() => {
    const id = params.get('id'); if (!id || !data || opened.current) return;
    opened.current = true; const s = subs.find((x) => x.id === id);
    if (s) { if (s.status !== 'pending') setTab('all'); setDetail(s); }
  }, [data]);

  const counts = useMemo(() => { const c = { pending: 0, approved: 0, rejected: 0, all: subs.length }; subs.forEach((s) => c[s.status]++); return c; }, [subs]);
  const rows = useMemo(() => { const nq = norm(dq); return subs.filter((s) => {
    if (tab !== 'all' && s.status !== tab) return false;
    if (g && s.groupId !== g) return false;
    if (nq && !norm(`${s.product?.name} ${s.product?.subgroup} ${s.vendor?.business} ${s.vendor?.name} ${s.vendor?.stall}`).includes(nq)) return false;
    if (flagged && (s.deviation == null || Math.abs(s.deviation) <= thr)) return false;
    return true;
  }); }, [subs, tab, g, dq, flagged, thr]);
  const [pageRows, curPage] = paginate(rows, page, 10);
  const selectable = tab === 'pending';
  const resetPage = (fn) => (v) => { fn(v); setPage(1); };

  const review = async (ids, status, note) => {
    await api.post('/submissions/review', { ids, status, note });
    setSel(new Set()); reload(); refreshBadges();
    toast(status === 'approved' ? `${ids.length > 1 ? ids.length + ' submissions' : 'Submission'} approved and included in the public weekly summary.` : `${ids.length > 1 ? ids.length + ' submissions' : 'Submission'} rejected. The vendor will see your reason.`, status === 'approved' ? 'ok' : 'warn');
  };
  const approve = (ids) => review(ids, 'approved').catch((e) => toast(e.message, 'error'));
  const closeDetail = () => { setDetail(null); if (params.get('id')) setParams({}, { replace: true }); };
  const toggleSel = (id, on) => setSel((s) => { const n = new Set(s); on ? n.add(id) : n.delete(id); return n; });

  if (error) return <ErrorBox error={error} />;
  return <>
    <PageHead title="Price validation" sub="Approved prices appear in the public weekly summary." />
    <div className="tabs" role="tablist" aria-label="Submission status">{['pending', 'approved', 'rejected', 'all'].map((t) => <button key={t} role="tab" aria-selected={tab === t} onClick={() => { setTab(t); setPage(1); setSel(new Set()); }}>{t[0].toUpperCase() + t.slice(1)} <span className="count">{counts[t]}</span></button>)}</div>
    <div className="card"><div className="toolbar">
      <div className="search-box"><label htmlFor="val-q" className="sr-only">Search submissions</label><Icon name="search" /><input id="val-q" type="search" placeholder="Search product, vendor or stall..." value={q} onChange={(e) => resetPage(setQ)(e.target.value)} /></div>
      <div className="field inline"><label htmlFor="val-g">Group</label><select id="val-g" value={g} onChange={(e) => resetPage(setG)(e.target.value)}><option value="">All groups</option>{GROUPS.map((x) => <option key={x.id} value={x.id}>{x.short}</option>)}</select></div>
      <label className="check"><input type="checkbox" checked={flagged} onChange={(e) => resetPage(setFlagged)(e.target.checked)} /> Flagged only (&gt; {thr}% from last week)</label>
      <div className="spacer" />{selectable && sel.size ? <button className="btn btn-ok sm" onClick={() => approve([...sel])}><Icon name="check" />Approve selected ({sel.size})</button> : null}
    </div>
    {!data ? <Loading /> : <>
      <Table caption="Vendor price submissions" rows={pageRows} empty={tab === 'pending' && !q && !g && !flagged ? 'All caught up - no submissions are waiting for review.' : 'No submissions match these filters.'} cols={[
        ...(selectable ? [{ label: <input type="checkbox" aria-label="Select all on this page" checked={!!pageRows.length && pageRows.every((s) => sel.has(s.id))} onChange={(e) => pageRows.forEach((s) => toggleSel(s.id, e.target.checked))} />, labelText: 'Select', cls: 'w-check', render: (s) => <input type="checkbox" aria-label="Select submission" checked={sel.has(s.id)} onChange={(e) => toggleSel(s.id, e.target.checked)} /> }] : []),
        { label: 'Submitted', render: (s) => <>{fmtDate(s.date)}<div className="muted small">{timeAgo(s.createdAt)}</div></> },
        { label: 'Vendor', render: (s) => <><b>{s.vendor?.business || '?'}</b><div className="muted small">Stall {s.vendor?.stall || '?'}</div></> },
        { label: 'Product', render: (s) => (s.product ? <>{productLabel(s.product)}<div className="muted small">{groupById(s.product.groupId).short}{sub(s.product)}</div></> : <span className="muted">removed</span>) },
        { label: 'Price', cls: 'num', render: (s) => <b><Money v={s.price} unit={s.product?.unit} /></b> },
        { label: 'vs last week', cls: 'num', render: (s) => <><Pct v={s.deviation} />{s.deviation != null && Math.abs(s.deviation) > thr ? <div><span className="badge badge-bad"><Icon name="alert" />Flagged</span></div> : null}</> },
        { label: 'Status', render: (s) => <><StatusBadge status={s.status} />{s.reviewNote ? <div className="muted small clamp" title={s.reviewNote}>{s.reviewNote}</div> : null}</> },
        { label: 'Actions', render: (s) => <div className="row-actions"><button className="btn btn-ghost xs" onClick={() => setDetail(s)}><Icon name="eye" />Details</button>{s.status !== 'approved' ? <button className="btn btn-ok xs" onClick={() => approve([s.id])}><Icon name="check" />Approve</button> : null}{s.status !== 'rejected' ? <button className="btn btn-danger-ghost xs" onClick={() => setRejecting([s.id])}><Icon name="x" />Reject</button> : null}</div> },
      ]} />
      <Pager total={rows.length} page={curPage} size={10} onPage={setPage} />
    </>}</div>
    {detail ? <Details s={detail} onClose={closeDetail} onApprove={() => { closeDetail(); approve([detail.id]); }} onReject={() => { closeDetail(); setRejecting([detail.id]); }} /> : null}
    {rejecting ? <RejectDialog ids={rejecting} onClose={() => setRejecting(null)} onReject={async (note) => { await review(rejecting, 'rejected', note); setRejecting(null); }} /> : null}
  </>;
}

function Details({ s, onClose, onApprove, onReject }) {
  const p = s.product, v = s.vendor, g = p ? groupById(p.groupId) : null;
  const fields = g ? g.fields.map((k) => [FIELD_DEFS[k].label, s.values?.[k]]) : Object.entries(s.values || {});
  return (
    <Modal title="Submission details" wide hideSubmit cancelLabel="Close" onClose={onClose}>
      <div className="detail-head"><div><h3>{p ? productLabel(p) : 'Removed product'}</h3><p className="muted">{g?.name}{p?.subgroup ? ' · ' + p.subgroup : ''}</p></div><div><StatusBadge status={s.status} /> <OriginTag origin="vendor" /></div></div>
      <dl className="dl compact cols"><dt>Vendor</dt><dd>{v?.business || '?'} - {v?.name || ''}</dd><dt>Stall</dt><dd>{v?.stall || '?'}</dd><dt>Submitted</dt><dd>{fmtDateTime(s.createdAt)}</dd><dt>Submitted price</dt><dd><b><Money v={s.price} unit={p?.unit} /></b></dd>
        <dt>Previous week's highest</dt><dd><Money v={s.reference} /> <Pct v={s.deviation} /></dd>{s.reviewedBy ? <><dt>Reviewed</dt><dd>{s.reviewedBy} · {fmtDateTime(s.reviewedAt)}</dd></> : null}</dl>
      {s.reviewNote ? <div className="alert alert-bad"><Icon name="xCircle" /><div><b>Rejection reason:</b> {s.reviewNote}</div></div> : null}
      <h4>Submitted values</h4><dl className="dl compact cols">{fields.map(([l, val]) => <FragmentPair key={l} l={l} val={val} />)}</dl>
      <div className="row-actions">{s.status !== 'approved' ? <button type="button" className="btn btn-ok" onClick={onApprove}><Icon name="check" />Approve</button> : null}{s.status !== 'rejected' ? <button type="button" className="btn btn-danger-ghost" onClick={onReject}><Icon name="x" />Reject...</button> : null}</div>
    </Modal>
  );
}
const FragmentPair = ({ l, val }) => <><dt>{l}</dt><dd>{val === undefined || val === '' || val === null ? <span className="muted">-</span> : String(val)}</dd></>;

function RejectDialog({ ids, onClose, onReject }) {
  const [note, setNote] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const ref = useRef(null);
  const submit = async () => {
    if (note.trim().length < 10) { setErr('Please give a reason of at least 10 characters.'); ref.current?.focus(); return; }
    setBusy(true);
    try { await onReject(note.trim()); } catch (e) { setErr(e.message); setBusy(false); }
  };
  return (
    <Modal title={ids.length > 1 ? `Reject ${ids.length} submissions` : 'Reject submission'} submitLabel="Reject" danger busy={busy} onClose={onClose} onSubmit={submit}>
      <p>The vendor will see this reason.</p>
      <div className="chips" aria-label="Common reasons">{REASONS.map((r) => <button key={r} type="button" className="chip" onClick={() => { setNote(r); setErr(''); ref.current?.focus(); }}>{r}</button>)}</div>
      <Field id="rj-note" label="Reason for rejection" required error={err} hint="At least 10 characters."><textarea {...inv('rj-note', err, true)} ref={ref} rows={3} maxLength={300} value={note} onChange={(e) => { setNote(e.target.value); setErr(''); }} /></Field>
    </Modal>
  );
}
