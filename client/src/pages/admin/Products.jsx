import { useMemo, useRef, useState } from 'react';
import { GROUPS, groupById } from '@npw/shared/catalog.js';
import { api } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import { useApi, useTitle, useDebounced } from '../../hooks.js';
import { norm } from '../../lib/format.js';
import { Icon, Money, Table, Pager, paginate, StatusBadge, ErrorBox, Loading, PageHead, Field, inv, useFocusFirstError } from '../../components/ui.jsx';
import { Modal, useDialogs, useToast } from '../../components/feedback.jsx';

export default function Products() {
  useTitle('Products');
  const { data, error, reload } = useApi('/products?all=1');
  const units = useApi('/units');
  const { refreshMeta } = useAuth(); const toast = useToast(); const { confirm } = useDialogs();
  const [tab, setTab] = useState('catalog'); const [q, setQ] = useState(''); const [g, setG] = useState(''); const [status, setStatus] = useState(''); const [page, setPage] = useState(1);
  const [editing, setEditing] = useState(null);
  const dq = useDebounced(q);
  const products = data?.products || [];
  const rows = useMemo(() => { const nq = norm(dq); return products.filter((p) => (!g || p.groupId === g) && (!nq || norm(p.name + ' ' + p.subgroup).includes(nq)) && (!status || (status === 'active' ? p.active : status === 'inactive' ? !p.active : p.custom))); }, [products, g, dq, status]);
  const [pageRows, curPage] = paginate(rows, page, 10);

  const toggle = async (p) => { try { await api.patch(`/products/${encodeURIComponent(p.id)}`, { active: !p.active }); toast(`${p.name} ${p.active ? 'deactivated' : 'activated'}.`); reload(); } catch (e) { toast(e.message, 'error'); } };
  const remove = async (p) => {
    if (!(await confirm({ title: 'Remove product', danger: true, confirmLabel: 'Remove product', message: <p>Remove <b>{p.name}</b> from the catalog?{p.used ? ` It has ${p.used} price record(s); those records will be kept but will no longer appear in summaries.` : ''} This cannot be undone.</p> }))) return;
    try { await api.del(`/products/${encodeURIComponent(p.id)}`); toast('Product removed.'); reload(); } catch (e) { toast(e.message, 'error'); }
  };
  const tabBtn = (id, label) => <button role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>{label}</button>;

  return <>
    <PageHead title="Products" sub="Manage the product catalog, units and commodity-group membership." actions={<button className="btn btn-primary" onClick={() => setEditing('new')}><Icon name="plus" />Add product</button>} />
    <div className="tabs" role="tablist" aria-label="Product management">{tabBtn('catalog', 'Catalog')}{tabBtn('groups', 'Commodity groups')}{tabBtn('units', 'Units')}</div>
    {error ? <ErrorBox error={error} /> : !data ? <Loading /> : tab === 'catalog' ? (
      <div className="card"><div className="toolbar">
        <div className="search-box"><label htmlFor="p-q" className="sr-only">Search products</label><Icon name="search" /><input id="p-q" type="search" placeholder="Search products..." value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} /></div>
        <div className="field inline"><label htmlFor="p-g">Group</label><select id="p-g" value={g} onChange={(e) => { setG(e.target.value); setPage(1); }}><option value="">All groups</option>{GROUPS.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></div>
        <div className="field inline"><label htmlFor="p-s">Status</label><select id="p-s" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}><option value="">All</option><option value="active">Active</option><option value="inactive">Inactive</option><option value="custom">Custom varieties</option></select></div>
      </div>
      <Table caption="Products" rows={pageRows} empty="No products match these filters." cols={[
        { label: 'Product', render: (p) => <><b>{p.name}</b>{p.custom ? <> <span className="badge badge-muted">custom</span></> : null}{p.subgroup ? <div className="muted small">{p.subgroup}</div> : null}</> },
        { label: 'Group', render: (p) => groupById(p.groupId)?.name },
        { label: 'Unit', render: (p) => p.unit },
        { label: 'Highest this week', cls: 'num', render: (p) => <Money v={p.price} /> },
        { label: 'Status', render: (p) => <StatusBadge status={p.active ? 'active' : 'inactive'} /> },
        { label: 'Actions', render: (p) => <div className="row-actions"><button className="btn btn-ghost xs" onClick={() => setEditing(p)}><Icon name="edit3" />Edit</button><button className="btn btn-ghost xs" onClick={() => toggle(p)}><Icon name="power" />{p.active ? 'Deactivate' : 'Activate'}</button><button className="btn btn-ghost xs danger" onClick={() => remove(p)} aria-label={`Remove ${p.name}`}><Icon name="trash" /></button></div> },
      ]} />
      <Pager total={rows.length} page={curPage} size={10} onPage={setPage} /></div>
    ) : tab === 'groups' ? (
      <div className="card"><p className="muted">To move a product to another group, open its <b>Edit</b> dialog.</p>
        <Table rows={GROUPS} cols={[
          { label: 'Group', render: (x) => <><span className={`gt-ico sm g-${x.id}`}><Icon name={x.icon} /></span> <b>{x.name}</b></> },
          { label: 'Subgroups', render: (x) => [...new Set(products.filter((p) => p.groupId === x.id).map((p) => p.subgroup).filter(Boolean))].join(', ') || '-' },
          { label: 'Products', cls: 'num', render: (x) => products.filter((p) => p.groupId === x.id).length },
          { label: 'Active', cls: 'num', render: (x) => products.filter((p) => p.groupId === x.id && p.active).length },
          { label: 'Default unit', render: (x) => x.unit },
          { label: '', render: (x) => <button className="btn btn-ghost xs" onClick={() => { setG(x.id); setTab('catalog'); setPage(1); }}>View products</button> },
        ]} /></div>
    ) : <Units units={units} onChange={() => { units.reload(); refreshMeta(); }} />}
    {editing ? <ProductForm p={editing === 'new' ? null : editing} defaultGroup={g || 'vegetables'} products={products} units={(units.data?.units || []).map((u) => u.unit)} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); units.reload(); }} /> : null}
  </>;
}

function ProductForm({ p, defaultGroup, products, units, onClose, onSaved }) {
  const toast = useToast();
  const [f, setF] = useState({ groupId: p?.groupId || defaultGroup, subgroup: p?.subgroup || '', name: p?.name || '', unit: p?.unit || groupById(p?.groupId || defaultGroup).unit, active: p ? p.active : true });
  const [errors, setErrors] = useState({}); const [busy, setBusy] = useState(false); const ref = useRef(null);
  useFocusFirstError(ref, errors);
  const subs = [...new Set(products.filter((x) => x.groupId === f.groupId).map((x) => x.subgroup).filter(Boolean))];
  const submit = async () => {
    const es = {}; const name = f.name.trim();
    if (!name) es.name = 'Enter a product name.';
    else if (products.some((x) => x.id !== p?.id && x.groupId === f.groupId && norm(x.name) === norm(name) && norm(x.subgroup) === norm(f.subgroup.trim()))) es.name = 'A product with this name already exists in this group/subgroup.';
    setErrors(es); if (Object.keys(es).length) return;
    setBusy(true);
    try {
      if (p) { await api.patch(`/products/${encodeURIComponent(p.id)}`, { ...f, name }); toast('Product updated.'); }
      else { await api.post('/products', { ...f, name }); toast('Product added. It has no price history until prices are submitted.'); }
      onSaved();
    } catch (e) { setErrors(e.errors || {}); toast(e.message, 'error'); setBusy(false); }
  };
  return (
    <Modal title={p ? 'Edit product' : 'Add product'} submitLabel={p ? 'Save changes' : 'Add product'} busy={busy} onClose={onClose} onSubmit={submit}>
      <div className="form-grid" ref={ref}>
        <Field id="pf-g" label="Commodity group" required error={errors.groupId}><select {...inv('pf-g', errors.groupId)} value={f.groupId} onChange={(e) => setF({ ...f, groupId: e.target.value, unit: groupById(e.target.value).unit })}>{GROUPS.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Field>
        <Field id="pf-sub" label="Subgroup" optional><input id="pf-sub" list="pf-subs" value={f.subgroup} maxLength={60} placeholder="e.g. Highland" onChange={(e) => setF({ ...f, subgroup: e.target.value })} /><datalist id="pf-subs">{subs.map((s) => <option key={s} value={s} />)}</datalist></Field>
        <Field id="pf-name" label="Product / variety name" required error={errors.name} className="span-2"><input {...inv('pf-name', errors.name)} value={f.name} maxLength={80} placeholder="e.g. Jasmine Rice (Local) - custom varieties are allowed" onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <Field id="pf-unit" label="Unit" required error={errors.unit}><select {...inv('pf-unit', errors.unit)} value={f.unit} onChange={(e) => setF({ ...f, unit: e.target.value })}>{units.map((u) => <option key={u}>{u}</option>)}</select></Field>
        <Field id="pf-st" label="Status"><select id="pf-st" value={f.active ? '1' : '0'} onChange={(e) => setF({ ...f, active: e.target.value === '1' })}><option value="1">Active (shown publicly)</option><option value="0">Inactive (hidden)</option></select></Field>
      </div>
    </Modal>
  );
}

function Units({ units, onChange }) {
  const toast = useToast(); const { confirm } = useDialogs();
  const [v, setV] = useState(''); const [err, setErr] = useState('');
  const add = async (e) => {
    e.preventDefault(); const u = v.trim().toLowerCase();
    if (!u) return setErr('Enter a unit name.');
    try { await api.post('/units', { unit: u }); setV(''); setErr(''); toast(`Unit "${u}" added.`); onChange(); } catch (ex) { setErr(ex.errors?.unit || ex.message); }
  };
  const remove = async (u) => {
    if (!(await confirm({ title: 'Remove unit', message: `Remove the unit "${u}"?`, confirmLabel: 'Remove', danger: true }))) return;
    try { await api.del(`/units/${encodeURIComponent(u)}`); toast('Unit removed.'); onChange(); } catch (ex) { toast(ex.message, 'error'); }
  };
  if (!units.data) return <Loading />;
  return (
    <div className="card narrow-card"><p className="muted">Units available when adding products and entering prices.</p>
      <ul className="unit-list">{units.data.units.map(({ unit, products: n }) => <li key={unit}><b>{unit}</b><span className="muted small">{n} product{n === 1 ? '' : 's'}</span><button className="icon-btn sm" disabled={!!n} title={n ? 'In use - reassign products first' : undefined} aria-label={`Remove unit ${unit}`} onClick={() => remove(unit)}><Icon name="trash" /></button></li>)}</ul>
      <form className="inline-form" noValidate onSubmit={add}><Field id="u-new" label="New unit" error={err}><input {...inv('u-new', err)} maxLength={20} placeholder="e.g. tali" value={v} onChange={(e) => { setV(e.target.value); setErr(''); }} /></Field><button className="btn btn-primary" type="submit"><Icon name="plus" />Add unit</button></form>
    </div>
  );
}
