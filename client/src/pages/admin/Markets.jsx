import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api.js';
import { useApi, useTitle } from '../../hooks.js';
import { fmtDate } from '../../lib/format.js';
import { Icon, StatusBadge, Empty, ErrorBox, Loading, PageHead, Field, inv, useFocusFirstError, usePaged } from '../../components/ui.jsx';
import { Modal, useDialogs, useToast } from '../../components/feedback.jsx';

export default function Markets() {
  useTitle('Markets');
  const { data, error, reload } = useApi('/markets');
  const admins = useApi('/admin/users');
  const toast = useToast(); const { confirm } = useDialogs();
  const [editing, setEditing] = useState(null);
  const [shown, pager] = usePaged(data?.markets || [], 6, '', 'market');
  const toggle = async (m) => { try { const to = m.status === 'active' ? 'inactive' : 'active'; await api.patch(`/markets/${m.id}`, { status: to }); toast(`${m.name} is now ${to}.`); reload(); } catch (e) { toast(e.message, 'error'); } };
  const remove = async (m) => {
    if (!(await confirm({ title: 'Remove market', message: <p>Remove <b>{m.name}</b>? It has no field records.</p>, confirmLabel: 'Remove', danger: true }))) return;
    try { await api.del(`/markets/${m.id}`); toast('Market removed.'); reload(); } catch (e) { toast(e.message, 'error'); }
  };
  return <>
    <PageHead title="Markets" sub="Monitored markets, their collectors and schedules." actions={<button className="btn btn-primary" onClick={() => setEditing('new')}><Icon name="plus" />Add market</button>} />
    {error ? <ErrorBox error={error} /> : !data ? <Loading /> : <div className="mcards">{data.markets.length ? shown.map((m) => (
      <article key={m.id} className="card mcard"><div className="card-head"><h2>{m.name}</h2><StatusBadge status={m.status} /></div>
        <dl className="dl compact"><dt><Icon name="map" />Location</dt><dd>{m.location}</dd><dt><Icon name="user" />Collector</dt><dd>{m.collector}</dd><dt><Icon name="store" />Sections</dt><dd>{m.sections || '-'}</dd><dt><Icon name="clock" />Schedule</dt><dd>{m.schedule || '-'}</dd><dt><Icon name="clipboard" />Field records</dt><dd>{m.records} · last {m.lastRecord ? fmtDate(m.lastRecord) : 'never'}</dd></dl>
        {m.notes ? <p className="muted small">{m.notes}</p> : null}
        <div className="row-actions"><button className="btn btn-ghost sm" onClick={() => setEditing(m)}><Icon name="edit3" />Edit</button><button className="btn btn-ghost sm" onClick={() => toggle(m)}><Icon name="power" />{m.status === 'active' ? 'Deactivate' : 'Activate'}</button><Link className="btn btn-ghost sm" to="/admin/reports?type=market"><Icon name="file" />Compare prices</Link>{m.records ? null : <button className="btn btn-ghost sm danger" onClick={() => remove(m)}><Icon name="trash" />Remove</button>}</div></article>
    )) : <Empty>No markets yet.</Empty>}</div>}
    {data && !error ? pager : null}
    {editing ? <MarketForm m={editing === 'new' ? null : editing} admins={(admins.data?.users || []).filter((u) => u.status === 'active')} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} /> : null}
  </>;
}

function MarketForm({ m, admins, onClose, onSaved }) {
  const toast = useToast();
  const [f, setF] = useState({ name: m?.name || '', location: m?.location || '', collector: m?.collector || 'Unassigned', status: m?.status || 'active', sections: m?.sections || '', schedule: m?.schedule || '', notes: m?.notes || '' });
  const [errors, setErrors] = useState({}); const [busy, setBusy] = useState(false); const ref = useRef(null);
  useFocusFirstError(ref, errors);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async () => {
    const es = {}; if (!f.name.trim()) es.name = 'Enter the market name.'; if (!f.location.trim()) es.location = 'Enter the location.';
    setErrors(es); if (Object.keys(es).length) return;
    setBusy(true);
    try { if (m) await api.patch(`/markets/${m.id}`, f); else await api.post('/markets', f); toast(m ? 'Market updated.' : 'Market added.'); onSaved(); }
    catch (e) { setErrors(e.errors || {}); toast(e.message, 'error'); setBusy(false); }
  };
  const collectors = admins.some((u) => u.name === f.collector) || f.collector === 'Unassigned' ? admins : [...admins, { id: '_cur', name: f.collector }];
  return (
    <Modal title={m ? 'Edit market' : 'Add market'} submitLabel={m ? 'Save market' : 'Add market'} wide busy={busy} onClose={onClose} onSubmit={submit}>
      <div className="form-grid" ref={ref}>
        <Field id="mf-name" label="Market name" required error={errors.name} className="span-2"><input {...inv('mf-name', errors.name)} maxLength={80} value={f.name} onChange={set('name')} /></Field>
        <Field id="mf-loc" label="Location" required error={errors.location} className="span-2"><input {...inv('mf-loc', errors.location)} maxLength={120} value={f.location} onChange={set('location')} /></Field>
        <Field id="mf-col" label="Assigned collector" error={errors.collector}><select {...inv('mf-col', errors.collector)} value={f.collector} onChange={set('collector')}><option>Unassigned</option>{collectors.map((u) => <option key={u.id}>{u.name}</option>)}</select></Field>
        <Field id="mf-st" label="Status"><select id="mf-st" value={f.status} onChange={set('status')}><option value="active">Active (monitored)</option><option value="inactive">Inactive</option></select></Field>
        <Field id="mf-sec" label="Sections"><input id="mf-sec" maxLength={80} value={f.sections} onChange={set('sections')} /></Field>
        <Field id="mf-sch" label="Collection schedule"><input id="mf-sch" maxLength={60} placeholder="e.g. Tuesdays, 7:00 AM" value={f.schedule} onChange={set('schedule')} /></Field>
        <Field id="mf-notes" label="Notes" className="span-2"><textarea id="mf-notes" rows={2} value={f.notes} onChange={set('notes')} /></Field>
      </div>
    </Modal>
  );
}
