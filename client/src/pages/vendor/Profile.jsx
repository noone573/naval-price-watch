import { useRef, useState } from 'react';
import { GROUPS } from '@npw/shared/catalog.js';
import { EMAIL_RE, phoneProblem } from '@npw/shared/validate.js';
import { api } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import { useApi, useTitle, useUnsavedWarning } from '../../hooks.js';
import { Icon, PageHead, Field, inv, useFocusFirstError } from '../../components/ui.jsx';
import { useToast } from '../../components/feedback.jsx';

let nextKey = 1;
export default function Profile() {
  useTitle('My profile');
  const { user, setUser } = useAuth(); const toast = useToast();
  const markets = useApi('/markets');
  const [f, setF] = useState(() => ({ name: user.name, phone: user.phone || '', email: user.email || '', address: user.address || '', business: user.business, permit: user.permit || '', section: user.section || 'Other', marketId: user.marketId || 'm1', groups: [...user.groups],
    suppliers: (user.suppliers?.length ? user.suppliers : [{}]).map((s) => ({ key: nextKey++, name: s.name || '', location: s.location || '', items: s.items || '' })) }));
  const [errors, setErrors] = useState({}); const [dirty, setDirty] = useState(false); const [savedAt, setSavedAt] = useState(null); const [busy, setBusy] = useState(false);
  const ref = useRef(null);
  useFocusFirstError(ref, errors);
  useUnsavedWarning(dirty);
  const upd = (patch) => { setF((x) => ({ ...x, ...patch })); setDirty(true); };
  const set = (k) => (e) => upd({ [k]: e.target.value });
  const setSup = (key, k, v) => upd({ suppliers: f.suppliers.map((s) => (s.key === key ? { ...s, [k]: v } : s)) });

  const submit = async (e) => {
    e.preventDefault(); const es = {};
    if (!f.name.trim()) es.name = 'Enter your full name.';
    if (!f.business.trim()) es.business = 'Enter your business name.';
    if (phoneProblem(f.phone.trim())) es.phone = phoneProblem(f.phone.trim());
    if (f.email.trim() && !EMAIL_RE.test(f.email.trim())) es.email = 'Enter a valid email address.';
    if (!f.groups.length) es.groups = 'Select at least one category.';
    setErrors(es);
    if (Object.keys(es).length) { toast(`Profile not saved - fix ${Object.keys(es).length} field${Object.keys(es).length > 1 ? 's' : ''}.`, 'error'); return; }
    setBusy(true);
    try { const { user: u } = await api.put('/vendor/profile', { ...f, suppliers: f.suppliers.map(({ key, ...s }) => s) }); setUser(u); setDirty(false); setSavedAt(new Date()); toast('Profile saved.'); }
    catch (ex) { setErrors(ex.errors || {}); toast(ex.message, 'error'); } finally { setBusy(false); }
  };
  const txt = (k, label, opts = {}) => <Field id={`vp-${k}`} label={label} required={opts.required} optional={!opts.required} error={errors[k]}><input {...inv(`vp-${k}`, errors[k])} value={f[k]} onChange={set(k)} {...opts.input} /></Field>;

  return <>
    <PageHead title="My profile" sub="Your personal, business and stall information as seen by administrators." />
    <form className="settings" noValidate onSubmit={submit} ref={ref}>
      <fieldset className="card"><legend><h2><Icon name="user" />Personal information</h2></legend><div className="form-grid">
        {txt('name', 'Full name', { required: true, input: { maxLength: 80, autoComplete: 'name' } })}
        {txt('phone', 'Mobile number', { input: { inputMode: 'tel', placeholder: '09XX XXX XXXX', maxLength: 13 } })}
        {txt('email', 'Email', { input: { type: 'email', maxLength: 80 } })}
        {txt('address', 'Home address', { input: { maxLength: 120 } })}</div></fieldset>
      <fieldset className="card"><legend><h2><Icon name="store" />Business &amp; stall</h2></legend><div className="form-grid">
        {txt('business', 'Business name', { required: true, input: { maxLength: 80 } })}
        {txt('permit', 'Business permit no.', { input: { maxLength: 40 } })}
        <Field id="vp-stall" label="Stall number" hint="Assigned by the market office. Contact them to change it."><input id="vp-stall" value={user.stall} readOnly aria-describedby="vp-stall-hint" /></Field>
        <Field id="vp-sec" label="Market section"><select id="vp-sec" value={f.section} onChange={set('section')}>{['Dry & Produce Section', 'Meat Section', 'Fish Section', 'Other'].map((s) => <option key={s}>{s}</option>)}</select></Field>
        <Field id="vp-mkt" label="Market" error={errors.marketId}><select {...inv('vp-mkt', errors.marketId)} value={f.marketId} onChange={set('marketId')}>{(markets.data?.markets || [{ id: f.marketId, name: '...' }]).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select></Field></div></fieldset>
      <fieldset className="card"><legend><h2><Icon name="tag" />Products sold <span className="req">*</span></h2></legend><p className="muted small">Your categories are shown first when you submit prices.</p>
        <div className="check-grid">{GROUPS.map((g, i) => <label key={g.id} className="check"><input type="checkbox" aria-invalid={i === 0 && errors.groups ? 'true' : undefined} checked={f.groups.includes(g.id)} onChange={(e) => upd({ groups: e.target.checked ? [...f.groups, g.id] : f.groups.filter((x) => x !== g.id) })} /> {g.name}</label>)}</div>
        {errors.groups ? <p className="field-error"><Icon name="alert" />{errors.groups}</p> : null}</fieldset>
      <fieldset className="card"><legend><h2><Icon name="box" />Suppliers</h2></legend>
        <div>{f.suppliers.map((s) => <div key={s.key} className="supplier"><div className="form-grid three">
          <Field id={`sp-n-${s.key}`} label="Supplier name"><input id={`sp-n-${s.key}`} maxLength={80} value={s.name} onChange={(e) => setSup(s.key, 'name', e.target.value)} /></Field>
          <Field id={`sp-l-${s.key}`} label="Location"><input id={`sp-l-${s.key}`} maxLength={80} value={s.location} onChange={(e) => setSup(s.key, 'location', e.target.value)} /></Field>
          <Field id={`sp-i-${s.key}`} label="Items supplied"><input id={`sp-i-${s.key}`} maxLength={120} value={s.items} onChange={(e) => setSup(s.key, 'items', e.target.value)} /></Field></div>
          <button type="button" className="icon-btn sm" aria-label="Remove this supplier" onClick={() => upd({ suppliers: f.suppliers.filter((x) => x.key !== s.key) })}><Icon name="trash" /></button></div>)}</div>
        <button type="button" className="btn btn-ghost sm" onClick={() => { const key = nextKey++; upd({ suppliers: [...f.suppliers, { key, name: '', location: '', items: '' }] }); setTimeout(() => document.getElementById(`sp-n-${key}`)?.focus()); }}><Icon name="plus" />Add supplier</button></fieldset>
      <div className="sticky-save">
        {dirty ? <span className="warn-text small"><Icon name="alert" />Unsaved changes</span> : savedAt ? <span className="ok-text small"><Icon name="checkCircle" />Saved {savedAt.toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit' })}</span> : <span className="muted small">No unsaved changes</span>}
        <button className="btn btn-primary" type="submit" disabled={busy}><Icon name="check" />Save profile</button></div>
    </form>
  </>;
}
