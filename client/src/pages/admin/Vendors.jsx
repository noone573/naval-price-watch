import { useMemo, useState } from 'react';
import { GROUPS, groupById, productLabel } from '@npw/shared/catalog.js';
import { api } from '../../api.js';
import { useApi, useTitle, useDebounced } from '../../hooks.js';
import { fmtDate, norm } from '../../lib/format.js';
import { Icon, Money, Table, StatusBadge, ErrorBox, Loading, PageHead, usePaged } from '../../components/ui.jsx';
import { Modal, useDialogs, useToast } from '../../components/feedback.jsx';

export function useResetPassword() {
  const { confirm, info } = useDialogs(); const toast = useToast();
  return async (name, path, extra = '') => {
    if (!(await confirm({ title: 'Reset password', confirmLabel: 'Reset password', message: <><p>Generate a temporary password for <b>{name}</b>{extra}?</p><p className="muted small">It will be shown once. Ask the user to change it after signing in.</p></> }))) return;
    try { const { temporaryPassword } = await api.post(path); await info({ title: 'Temporary password', body: <><p>New temporary password for <b>{name}</b>:</p><p className="otp-code big">{temporaryPassword}</p></> }); }
    catch (e) { toast(e.message, 'error'); }
  };
}

export default function Vendors() {
  useTitle('Vendors');
  const { data, error, reload } = useApi('/admin/vendors');
  const toast = useToast(); const { confirm } = useDialogs(); const reset = useResetPassword();
  const [q, setQ] = useState(''); const [status, setStatus] = useState(''); const [g, setG] = useState(''); const [viewing, setViewing] = useState(null);
  const dq = useDebounced(q);
  const rows = useMemo(() => { const nq = norm(dq); return (data?.vendors || []).filter((v) => (!nq || norm(`${v.business} ${v.name} ${v.stall}`).includes(nq)) && (!status || v.status === status) && (!g || v.groups.includes(g))); }, [data, dq, status, g]);
  const [shown, pager] = usePaged(rows, 10, `${dq}|${status}|${g}`, 'vendor');
  const setVendorStatus = async (v, to) => {
    if (to === 'inactive' && !(await confirm({ title: 'Deactivate vendor', danger: true, confirmLabel: 'Deactivate', message: <p>Deactivate <b>{v.business}</b> (stall {v.stall})? They will not be able to sign in or submit prices.</p> }))) return;
    try { await api.patch(`/admin/vendors/${v.id}/status`, { status: to }); toast(v.status === 'pending' ? `${v.business} approved. The vendor can now sign in.` : `Vendor ${to === 'active' ? 'activated' : 'deactivated'}.`); reload(); }
    catch (e) { toast(e.message, 'error'); }
  };
  return <>
    <PageHead title="Vendors" sub="Vendor accounts, stalls, activity and submitted prices." />
    <div className="card"><div className="toolbar">
      <div className="search-box"><label htmlFor="v-q" className="sr-only">Search vendors</label><Icon name="search" /><input id="v-q" type="search" placeholder="Search business, name or stall..." value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="field inline"><label htmlFor="v-s">Status</label><select id="v-s" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All</option><option value="active">Active</option><option value="pending">Pending approval</option><option value="inactive">Inactive</option></select></div>
      <div className="field inline"><label htmlFor="v-g">Group</label><select id="v-g" value={g} onChange={(e) => setG(e.target.value)}><option value="">All groups</option>{GROUPS.map((x) => <option key={x.id} value={x.id}>{x.short}</option>)}</select></div>
    </div>
    {error ? <ErrorBox error={error} /> : !data ? <Loading /> : <><Table caption="Vendors" rows={shown} empty="No vendors match these filters." cols={[
      { label: 'Business', render: (v) => <><b>{v.business}</b><div className="muted small">{v.name}</div></> },
      { label: 'Stall', render: (v) => <code>{v.stall}</code> },
      { label: 'Groups', render: (v) => v.groups.map((x) => <span key={x} className="tag">{groupById(x)?.short}</span>) },
      { label: 'Status', render: (v) => (v.status === 'pending' ? <span className="badge badge-warn"><Icon name="clock" />Pending approval</span> : <StatusBadge status={v.status} />) },
      { label: 'Activity', render: (v) => { const overdue = !v.thisWeek && v.status === 'active'; return <>{v.submissions} submission{v.submissions === 1 ? '' : 's'}<div className={`small ${overdue ? 'warn-text' : 'muted'}`}>{v.lastSubmission ? 'Last ' + fmtDate(v.lastSubmission) : 'Never submitted'}{overdue ? ' · overdue' : ''}</div></>; } },
      { label: 'Actions', render: (v) => <div className="row-actions"><button className="btn btn-ghost xs" onClick={() => setViewing(v)}><Icon name="eye" />Prices</button>
        {v.status === 'pending' ? <button className="btn btn-ok xs" onClick={() => setVendorStatus(v, 'active')}><Icon name="check" />Approve</button> : <button className="btn btn-ghost xs" onClick={() => setVendorStatus(v, v.status === 'active' ? 'inactive' : 'active')}><Icon name="power" />{v.status === 'active' ? 'Deactivate' : 'Activate'}</button>}
        <button className="btn btn-ghost xs" onClick={() => reset(v.name, `/admin/vendors/${v.id}/reset-password`, ` (stall ${v.stall})`)}><Icon name="key" />Reset password</button></div> },
    ]} />{pager}</>}</div>
    {viewing ? <VendorPrices v={viewing} onClose={() => setViewing(null)} /> : null}
  </>;
}

function VendorPrices({ v, onClose }) {
  const { data } = useApi(`/submissions?vendorId=${encodeURIComponent(v.id)}&limit=60`);
  const [subs, subPager] = usePaged(data?.submissions || [], 8, '', 'submission');
  return (
    <Modal title={`${v.business} · Stall ${v.stall}`} wide hideSubmit cancelLabel="Close" onClose={onClose}>
      <dl className="dl compact cols"><dt>Vendor</dt><dd>{v.name}</dd><dt>Section</dt><dd>{v.section || '-'}</dd><dt>Mobile</dt><dd>{v.phone || '-'}</dd><dt>Joined</dt><dd>{fmtDate(v.joined)}</dd></dl>
      <h3>Submitted prices ({v.submissions})</h3>
      {!data ? <Loading /> : <><Table rows={subs} empty="This vendor has not submitted any prices." cols={[
        { label: 'Date', render: (s) => fmtDate(s.date) },
        { label: 'Product', render: (s) => (s.product ? <>{productLabel(s.product)} <span className="muted small">{groupById(s.product.groupId).short}</span></> : <span className="muted">removed product</span>) },
        { label: 'Price', cls: 'num', render: (s) => <Money v={s.price} unit={s.product?.unit} /> },
        { label: 'Status', render: (s) => <StatusBadge status={s.status} /> },
      ]} />{subPager}</>}
    </Modal>
  );
}
