import { useEffect, useMemo, useRef, useState } from 'react';
import { GROUPS, FIELD_DEFS, groupById, productLabel } from '@npw/shared/catalog.js';
import { validatePriceValues, priceKeyFor } from '@npw/shared/validate.js';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { useApi } from '../hooks.js';
import { norm } from '../lib/format.js';
import { Icon, Money, Pct, Empty, ErrorBox, Loading, OriginTag, Field, inv, FormError, BusyButton, useFocusFirstError } from './ui.jsx';
import { useToast } from './feedback.jsx';

const SOURCES = ['Local farm (Naval)', 'Ormoc City', 'Tacloban City', 'Cebu City', 'Caibiran', 'Almeria', 'Kawayan', 'Biliran', 'Local fishermen', 'Supplier delivery'];
const sub = (p) => (p.subgroup && !productLabel(p).includes(p.subgroup) ? p.subgroup : '');
const defaultRiceType = (p) => {
  if (!p || p.groupId !== 'rice') return '';
  if (p.subgroup === 'NFA Rice') return 'NFA Well Milled'; if (p.subgroup === 'Palay') return 'Palay'; if (p.subgroup === 'Corn') return p.name.includes('Grits') ? 'Corn grits' : 'Corn grain';
  return FIELD_DEFS.riceType.options.includes(p.name) ? p.name : '';
};

export default function PriceForm({ mode = 'vendor', onSaved, onViewList, viewListLabel }) {
  const { user, meta } = useAuth();
  const { data, error, reload } = useApi('/products');
  const markets = useApi(mode === 'maso' ? '/markets' : null);
  const [st, setSt] = useState({ step: 1, groupId: null, productId: null, custom: false, q: '', gq: '', done: null });
  const set = (patch) => setSt((s) => ({ ...s, ...patch }));
  const myGroups = mode === 'vendor' ? user.groups : [];
  const products = data?.products || [];
  const groupProducts = (gid) => products.filter((p) => p.groupId === gid);
  const root = useRef(null);
  useEffect(() => { root.current?.querySelector(st.done ? '#pi-done' : st.step === 2 ? '#pi-q' : st.step === 3 ? '#pf input:not([type=hidden]), #pf select' : null)?.focus(); }, [st.step, st.done]);

  if (error) return <ErrorBox error={error} />;
  if (!data || (mode === 'maso' && !markets.data)) return <div className="card"><Loading /></div>;

  const steps = ['Commodity group', 'Product / variety', 'Price details'];
  let body;
  if (st.done) {
    const d = st.done;
    body = (
      <div className="success-panel" tabIndex={-1} id="pi-done">
        <div className="success-ico"><Icon name="checkCircle" /></div>
        <h2>{mode === 'maso' ? 'Field record saved' : 'Price submitted for review'}</h2>
        <p>{mode === 'maso' ? <>{d.name} at <b><Money v={d.price} unit={d.unit} /></b> was saved as a <OriginTag origin="maso" /> record for {d.market} on {d.date}.</>
          : <>{d.name} at <b><Money v={d.price} unit={d.unit} /></b> was sent to MASO. Current status: <span className="badge badge-warn"><Icon name="clock" />Pending review</span>. You'll see the result on your dashboard.</>}</p>
        <div className="row-actions center"><button className="btn btn-primary" onClick={() => set({ done: null, step: 1, productId: null, custom: false })}><Icon name="plus" />Enter another price</button>
          {onViewList ? <button className="btn btn-ghost" onClick={onViewList}>{viewListLabel}</button> : null}</div>
      </div>
    );
  } else if (st.step === 1) {
    const gq = norm(st.gq);
    const matches = gq ? products.filter((p) => norm(p.name).includes(gq) || norm(p.subgroup).includes(gq)).slice(0, 12) : [];
    const groups = [...GROUPS].sort((a, b) => (myGroups.includes(b.id) ? 1 : 0) - (myGroups.includes(a.id) ? 1 : 0));
    body = <>
      <h2 className="step-title">Choose a commodity group</h2>
      <p className="muted">{mode === 'vendor' ? 'Your categories are listed first.' : 'Pick a group or search for a product.'}</p>
      <div className="search-box"><label htmlFor="pi-gq" className="sr-only">Search all products</label><Icon name="search" /><input id="pi-gq" type="search" placeholder="Search all products (e.g. bangus, liempo, NFA)..." value={st.gq} onChange={(e) => set({ gq: e.target.value })} autoComplete="off" /></div>
      {gq ? <div className="quick-results" role="list" aria-label="Matching products">{matches.length ? matches.map((p) => <button key={p.id} type="button" className="qr" role="listitem" onClick={() => set({ groupId: p.groupId, productId: p.id, custom: false, step: 3 })}><b>{productLabel(p)}</b><span className="muted">{groupById(p.groupId).name}{sub(p) ? ' · ' + sub(p) : ''}</span></button>) : <p className="muted">No products match "{st.gq}".</p>}</div> : null}
      <div className="group-grid">{groups.map((g) => <button key={g.id} type="button" className={`group-tile ${myGroups.includes(g.id) ? 'mine' : ''}`} onClick={() => set({ groupId: g.id, step: 2, q: '', productId: null })}>
        <span className={`gt-ico g-${g.id}`}><Icon name={g.icon} /></span><span className="gt-name">{g.name}</span>
        <span className="gt-meta">{groupProducts(g.id).length} items{myGroups.includes(g.id) ? <> · <b>your category</b></> : null}</span></button>)}</div>
    </>;
  } else if (st.step === 2) {
    const g = groupById(st.groupId); const q = norm(st.q);
    const ps = groupProducts(g.id).filter((p) => !q || norm(p.name + ' ' + p.subgroup).includes(q));
    const subs = [...new Set(ps.map((p) => p.subgroup))];
    const keys = (e) => { const all = [...root.current.querySelectorAll('.pitem')]; const i = all.indexOf(e.target); if (['ArrowDown', 'ArrowRight'].includes(e.key)) { e.preventDefault(); all[Math.min(all.length - 1, i + 1)]?.focus(); } if (['ArrowUp', 'ArrowLeft'].includes(e.key)) { e.preventDefault(); all[Math.max(0, i - 1)]?.focus(); } };
    body = <>
      <div className="step-head"><button type="button" className="btn btn-ghost sm" onClick={() => set({ step: 1 })}><Icon name="chevronLeft" />Change group</button><h2 className="step-title"><span className={`gt-ico sm g-${g.id}`}><Icon name={g.icon} /></span>{g.name}</h2></div>
      <div className="search-box"><label htmlFor="pi-q" className="sr-only">Filter {g.name} products</label><Icon name="search" /><input id="pi-q" type="search" placeholder={`Filter ${groupProducts(g.id).length} products...`} value={st.q} onChange={(e) => set({ q: e.target.value })} autoComplete="off" /></div>
      <div className="product-list" role="radiogroup" aria-label={`Products in ${g.name}`} onKeyDown={keys}>
        {ps.length ? subs.map((s) => <div key={s || '_'}>{s ? <h3 className="sub-h">{s}</h3> : null}<div className="plist">{ps.filter((p) => p.subgroup === s).map((p) =>
          <button key={p.id} type="button" role="radio" aria-checked={st.productId === p.id} className={`pitem ${st.productId === p.id ? 'sel' : ''}`} onClick={() => set({ productId: p.id, custom: false, step: 3 })}>
            <span>{p.name}{p.custom ? <> <span className="badge badge-muted">custom</span></> : null}</span><span className="muted small">per {p.unit}{p.prev ? <> · last wk <Money v={p.prev} /></> : null}</span></button>)}</div></div>)
          : <Empty>No product matches "{st.q}".</Empty>}
      </div>
      <button type="button" className="btn btn-ghost add-variety" onClick={() => set({ custom: true, productId: null, step: 3 })}><Icon name="plus" />Add a variety that is not listed</button>
    </>;
  } else {
    body = <PriceDetails key={`${st.groupId}:${st.productId}:${st.custom}`} mode={mode} groupId={st.groupId} product={st.custom ? null : products.find((x) => x.id === st.productId)} allInGroup={groupProducts(st.groupId)}
      markets={(markets.data?.markets || []).filter((m) => m.status === 'active')} units={meta?.units || []} threshold={meta?.settings.anomalyThreshold ?? 15} user={user} today={meta?.today}
      onBack={() => set({ step: 2 })} onDone={(done) => { set({ done }); reload(); onSaved?.(); }} />;
  }
  return (
    <div className="card price-input" ref={root}>
      <ol className="stepper" aria-label="Price input steps">{steps.map((s, i) => <li key={s} className={st.step === i + 1 && !st.done ? 'current' : st.step > i + 1 || st.done ? 'done' : ''} aria-current={st.step === i + 1 && !st.done ? 'step' : undefined}><span className="num">{st.step > i + 1 || st.done ? <Icon name="check" /> : i + 1}</span>{s}</li>)}</ol>
      <div className="step-body">{body}</div>
    </div>
  );
}

function PriceDetails({ mode, groupId, product: p, allInGroup, markets, units, threshold, user, today, onBack, onDone }) {
  const g = groupById(groupId); const priceKey = priceKeyFor(groupId);
  const subs = useMemo(() => [...new Set(allInGroup.map((x) => x.subgroup))].filter(Boolean), [allInGroup]);
  const [v, setV] = useState(() => (p?.groupId === 'rice' ? { riceType: defaultRiceType(p) } : {}));
  const [c, setC] = useState({ cname: '', csub: '', cunit: g.unit, market: markets[0]?.id || '', date: today, collector: user.name });
  const [errors, setErrors] = useState({}); const [formErr, setFormErr] = useState(''); const [warn, setWarn] = useState(''); const [ack, setAck] = useState(false); const [busy, setBusy] = useState(false);
  const ref = useRef(null); const toast = useToast();
  useFocusFirstError(ref, errors);
  const setVal = (k) => (e) => { setV({ ...v, [k]: e.target.value }); if (errors[k]) setErrors({ ...errors, [k]: undefined }); };
  const setCv = (k) => (e) => { setC({ ...c, [k]: e.target.value }); if (errors[k]) setErrors({ ...errors, [k]: undefined }); };

  const ref0 = p?.prev ?? null; const entered = parseFloat(String(v[priceKey] ?? '').replace(/,/g, ''));
  const hint = !ref0 ? (!p ? 'New variety - no reference price yet.' : null) : !Number.isFinite(entered) ? <>Last week's highest recorded price: <Money v={ref0} /></> : (() => { const d = ((entered - ref0) / ref0) * 100; return <>Last week's highest: <Money v={ref0} /> · your entry <Pct v={d} />{Math.abs(d) > threshold ? <span className="warn-text"> <Icon name="alert" />Unusual change - please double-check.</span> : null}</>; })();

  const submit = async (e) => {
    e.preventDefault(); setFormErr(''); setWarn('');
    const { values, errors: es } = validatePriceValues(groupId, v);
    if (!p) {
      if (!c.cname.trim()) es.cname = 'Enter the variety name.'; else if (allInGroup.some((x) => norm(x.name) === norm(c.cname.trim()))) es.cname = 'This variety already exists in the list - go back and select it.';
      if (subs.length && !c.csub) es.csub = 'Choose a subgroup.';
    }
    if (mode === 'maso') {
      if (!c.date) es.date = 'Choose the collection date.'; else if (today && c.date > today) es.date = 'Date cannot be in the future.';
      if (!c.collector.trim()) es.collector = 'Enter the collector name.';
      if (!c.market) es.market = 'Choose an active market.';
    }
    setErrors(es);
    if (Object.keys(es).length) { setFormErr(`Please fix ${Object.keys(es).length} field${Object.keys(es).length > 1 ? 's' : ''} marked below. Nothing has been submitted yet.`); return; }
    if (values.buyingPrice != null && values.buyingPrice > values.prevailingPrice && !ack) { setAck(true); setWarn('Buying price is higher than the prevailing (selling) price. If this is correct, press submit again.'); return; }
    setBusy(true);
    const body = { values: v, ...(p ? { productId: p.id } : { custom: { groupId, name: c.cname.trim(), subgroup: c.csub, unit: c.cunit } }) };
    try {
      if (mode === 'maso') {
        const r = await api.post('/field-records', { ...body, marketId: c.market, date: c.date, collector: c.collector.trim() });
        toast('Field record saved.');
        onDone({ name: productLabel(r.product), price: r.record.price, unit: r.product.unit, market: r.market.name, date: c.date });
      } else {
        const r = await api.post('/submissions', body);
        toast('Price submitted - pending MASO review.');
        onDone({ name: productLabel(r.product), price: r.submission.price, unit: r.product.unit });
      }
    } catch (ex) {
      setErrors(ex.errors || {}); setFormErr(`Could not save: ${ex.message} Your entries are still in the form.`); setBusy(false);
      toast('Saving failed. Nothing was submitted.', 'error');
    }
  };

  const control = (key) => {
    const f = FIELD_DEFS[key]; const id = 'pf-' + key; const err = errors[key];
    const unit = f.unitFrom === 'product' ? p?.unit || c.cunit : f.unitFrom === 'price' ? `₱/${p?.unit || c.cunit}` : f.unit;
    let ctl;
    if (f.type === 'select') ctl = <select {...inv(id, err)} name={key} value={v[key] || ''} onChange={setVal(key)}><option value="">Select...</option>{f.options.map((o) => <option key={o}>{o}</option>)}</select>;
    else if (f.type === 'textarea') ctl = <textarea {...inv(id, err)} name={key} rows={2} maxLength={500} placeholder={f.placeholder || ''} value={v[key] || ''} onChange={setVal(key)} />;
    else if (f.type === 'rating') ctl = <div className="rating" role="radiogroup" aria-labelledby={`${id}-l`}>{[1, 2, 3, 4, 5].map((n) => <label key={n}><input type="radio" name={key} value={n} id={n === 1 ? id : undefined} checked={String(v[key]) === String(n)} onChange={setVal(key)} aria-invalid={n === 1 && err ? 'true' : undefined} /><span>{n}</span></label>)}<span className="muted small">1 = poor · 5 = excellent</span></div>;
    else ctl = <div className="input-unit"><input {...inv(id, err)} name={key} type="text" inputMode={f.type === 'number' ? 'decimal' : undefined} list={f.list ? 'dl-sources' : undefined} placeholder={f.placeholder || (f.type === 'number' ? '0.00' : '')} autoComplete="off" value={v[key] ?? ''} onChange={setVal(key)} />{unit ? <span className="u">{unit}</span> : null}</div>;
    return (
      <div key={key} className={`field ${f.type === 'textarea' ? 'span-2' : ''} ${f.price ? 'field-price' : ''}`}>
        <label htmlFor={id} id={`${id}-l`}>{f.label} {f.required ? <span className="req" aria-hidden="true">*</span> : <span className="opt">optional</span>}</label>
        {ctl}
        {f.price && hint ? <p className="hint" aria-live="polite">{hint}</p> : null}
        {err ? <p className="field-error" id={`${id}-err`}><Icon name="alert" />{err}</p> : null}
      </div>
    );
  };

  return <>
    <div className="step-head"><button type="button" className="btn btn-ghost sm" onClick={onBack}><Icon name="chevronLeft" />Change product</button>
      <h2 className="step-title">{p ? productLabel(p) : 'New variety'}<span className="muted small"> · {g.name}{p && sub(p) ? ' · ' + sub(p) : ''}</span></h2></div>
    {mode === 'maso' ? <div className="alert alert-maso"><Icon name="clipboard" /><div>Saved as a MASO field record. No approval needed.</div></div>
      : <div className="alert alert-info"><Icon name="info" /><div>MASO reviews each price before it is published.</div></div>}
    <form id="pf" className="form-grid" noValidate onSubmit={submit} ref={ref}>
      {!p ? <>
        <Field id="pf-cname" label="Variety name" required error={errors.cname}><input {...inv('pf-cname', errors.cname)} maxLength={60} placeholder="e.g. Jasmine (Local)" value={c.cname} onChange={setCv('cname')} /></Field>
        {subs.length ? <Field id="pf-csub" label="Subgroup" required error={errors.csub}><select {...inv('pf-csub', errors.csub)} value={c.csub} onChange={setCv('csub')}><option value="">Select...</option>{subs.map((s) => <option key={s}>{s}</option>)}</select></Field> : null}
        <Field id="pf-cunit" label="Unit" required error={errors.cunit}><select {...inv('pf-cunit', errors.cunit)} value={c.cunit} onChange={setCv('cunit')}>{units.map((u) => <option key={u}>{u}</option>)}</select></Field>
      </> : null}
      {mode === 'maso' ? <>
        <Field id="pf-market" label="Market" required error={errors.market}><select {...inv('pf-market', errors.market)} value={c.market} onChange={setCv('market')}>{markets.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></Field>
        <Field id="pf-date" label="Collection date" required error={errors.date}><input {...inv('pf-date', errors.date)} type="date" max={today} value={c.date} onChange={setCv('date')} /></Field>
        <Field id="pf-collector" label="Collected by" required error={errors.collector}><input {...inv('pf-collector', errors.collector)} maxLength={80} value={c.collector} onChange={setCv('collector')} /></Field>
      </> : null}
      {g.fields.map(control)}
      <div className="form-actions span-2"><p className="muted small"><span className="req">*</span> Required field</p><div className="spacer" />
        <button type="button" className="btn btn-ghost" onClick={onBack}>Back</button>
        <BusyButton type="submit" busy={busy} busyLabel="Saving...">{mode === 'maso' ? <><Icon name="clipboard" />Save field record</> : <><Icon name="upload" />Submit for review</>}</BusyButton></div>
      <FormError className="span-2">{formErr}</FormError>
      <FormError warn className="span-2">{warn}</FormError>
    </form>
    <datalist id="dl-sources">{SOURCES.map((s) => <option key={s} value={s} />)}</datalist>
  </>;
}
