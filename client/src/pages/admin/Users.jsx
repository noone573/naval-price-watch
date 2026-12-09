import { useMemo, useRef, useState } from 'react';
import { api } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import { useApi, useTitle, useDebounced } from '../../hooks.js';
import { fmtDateTime, norm } from '../../lib/format.js';
import { Icon, Table, StatusBadge, ErrorBox, Loading, PageHead, Field, inv, useFocusFirstError, usePaged } from '../../components/ui.jsx';
import { Modal, useDialogs, useToast } from '../../components/feedback.jsx';
import { useResetPassword } from './Vendors.jsx';

export default function Users() {
  useTitle('Users');
  const { user } = useAuth(); const toast = useToast(); const reset = useResetPassword();
  const admins = useApi('/admin/users'); const vendors = useApi('/admin/vendors');
  const [q, setQ] = useState(''); const [role, setRole] = useState(''); const [editing, setEditing] = useState(null);
  const dq = useDebounced(q);
  const rows = useMemo(() => {
    const nq = norm(dq);
    return [
      ...(admins.data?.users || []).map((u) => ({ kind: 'admin', ref: u, key: 'a' + u.id, name: u.name, role: u.title || 'Administrator', login: u.email, status: u.status, last: u.lastLogin })),
      ...(vendors.data?.vendors || []).map((v) => ({ kind: 'vendor', ref: v, key: 'v' + v.id, name: v.name, role: 'Vendor', login: 'Stall ' + v.stall, status: v.status, last: v.lastLogin, extra: v.business })),
    ].filter((r) => (!role || r.kind === role) && (!nq || norm(`${r.name} ${r.login} ${r.extra || ''}`).includes(nq)));
  }, [admins.data, vendors.data, dq, role]);
  const [shown, pager] = usePaged(rows, 10, `${dq}|${role}`, 'account');
  const toggle = async (r) => {
    const to = r.status === 'active' ? 'inactive' : 'active';
    try { await api.patch(r.kind === 'admin' ? `/admin/users/${r.ref.id}/status` : `/admin/vendors/${r.ref.id}/status`, { status: to }); toast(`${r.name} is now ${to}.`); admins.reload(); vendors.reload(); }
    catch (e) { toast(e.message, 'error'); }
  };
  const error = admins.error || vendors.error;
  return <>
    <PageHead title="Users" sub="All accounts that can sign in: administrators and vendors." actions={<button className="btn btn-primary" onClick={() => setEditing('new')}><Icon name="plus" />Add administrator</button>} />
    <div className="card"><div className="toolbar"><div className="search-box"><label htmlFor="us-q" className="sr-only">Search users</label><Icon name="search" /><input id="us-q" type="search" placeholder="Search name, email or stall..." value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="field inline"><label htmlFor="us-r">Role</label><select id="us-r" value={role} onChange={(e) => setRole(e.target.value)}><option value="">All roles</option><option value="admin">Administrators</option><option value="vendor">Vendors</option></select></div></div>
      {error ? <ErrorBox error={error} /> : !admins.data || !vendors.data ? <Loading /> : <><Table caption="User accounts" rows={shown} rowKey={(r) => r.key} empty="No accounts match." cols={[
        { label: 'Name', render: (r) => <><b>{r.name}</b>{r.kind === 'admin' && r.ref.id === user.id ? <> <span className="tag">you</span></> : null}{r.extra ? <div className="muted small">{r.extra}</div> : null}</> },
        { label: 'Role', render: (r) => <span className={`role-pill ${r.kind}`}><Icon name={r.kind === 'admin' ? 'key' : 'store'} />{r.role}</span> },
        { label: 'Sign-in ID', render: (r) => <code>{r.login}</code> },
        { label: 'Status', render: (r) => (r.status === 'pending' ? <span className="badge badge-warn"><Icon name="clock" />Pending</span> : <StatusBadge status={r.status} />) },
        { label: 'Last sign-in', render: (r) => (r.last ? fmtDateTime(r.last) : <span className="muted">-</span>) },
        { label: 'Actions', render: (r) => <div className="row-actions">{r.kind === 'admin' ? <button className="btn btn-ghost xs" onClick={() => setEditing(r.ref)}><Icon name="edit3" />Edit</button> : null}
          {r.kind === 'admin' && r.ref.id === user.id ? null : <button className="btn btn-ghost xs" onClick={() => toggle(r)}><Icon name="power" />{r.status === 'active' ? 'Deactivate' : 'Activate'}</button>}
          <button className="btn btn-ghost xs" onClick={() => reset(r.name, r.kind === 'admin' ? `/admin/users/${r.ref.id}/reset-password` : `/admin/vendors/${r.ref.id}/reset-password`, r.kind === 'vendor' ? ` (stall ${r.ref.stall})` : '')}><Icon name="key" />Reset password</button></div> },
      ]} />{pager}</>}</div>
    {editing ? <AdminForm u={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); admins.reload(); }} /> : null}
  </>;
}

function AdminForm({ u, onClose, onSaved }) {
  const toast = useToast(); const { info } = useDialogs();
  const [f, setF] = useState({ name: u?.name || '', email: u?.email || '', title: u?.title || 'Administrator' });
  const [errors, setErrors] = useState({}); const [busy, setBusy] = useState(false); const ref = useRef(null);
  useFocusFirstError(ref, errors);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async () => {
    setBusy(true);
    try {
      if (u) { await api.patch(`/admin/users/${u.id}`, f); toast('Account updated.'); onSaved(); }
      else { const r = await api.post('/admin/users', f); onSaved(); await info({ title: 'Account created', body: <><p>Temporary password for <b>{r.user.email}</b>:</p><p className="otp-code big">{r.temporaryPassword}</p><p className="muted small">Copy it now. It will not be shown again.</p></> }); }
    } catch (e) { setErrors(e.errors || {}); toast(e.message, 'error'); setBusy(false); }
  };
  return (
    <Modal title={u ? 'Edit administrator' : 'Add administrator'} submitLabel={u ? 'Save' : 'Create account'} busy={busy} onClose={onClose} onSubmit={submit}>
      <div className="form-grid" ref={ref}>
        <Field id="ua-name" label="Full name" required error={errors.name}><input {...inv('ua-name', errors.name)} maxLength={80} value={f.name} onChange={set('name')} /></Field>
        <Field id="ua-email" label="Email" required error={errors.email}><input {...inv('ua-email', errors.email)} type="email" maxLength={80} value={f.email} onChange={set('email')} /></Field>
        <Field id="ua-title" label="Position"><select id="ua-title" value={f.title} onChange={set('title')}>{['Administrator', 'Price Collector', 'Report Officer'].map((t) => <option key={t}>{t}</option>)}</select></Field>
        {u ? null : <p className="muted small span-2">A temporary password will be shown once.</p>}
      </div>
    </Modal>
  );
}
