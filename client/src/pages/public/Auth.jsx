import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { GROUPS } from '@npw/shared/catalog.js';
import { EMAIL_RE, STALL_RE, passwordProblem, phoneProblem } from '@npw/shared/validate.js';
import { api } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import { useTitle } from '../../hooks.js';
import { Icon, Field, inv, FormError, BusyButton, useFocusFirstError } from '../../components/ui.jsx';
import { useToast } from '../../components/feedback.jsx';
import { PublicHeader, PublicFooter } from '../../components/Layout.jsx';

const ORDER = ['vendor', 'admin', 'register'];

export default function AuthPage() {
  useTitle('Sign in');
  const [params] = useSearchParams();
  const [tab, setTab] = useState(params.get('tab') === 'register' ? 'register' : params.get('role') === 'admin' ? 'admin' : 'vendor');
  const tabsRef = useRef(null);
  const { setUser } = useAuth(); const navigate = useNavigate(); const toast = useToast();
  const [fill, setFill] = useState(null);
  const onLogin = (user) => {
    setUser(user); toast(`Welcome, ${user.name}.`);
    const next = params.get('next') || '';
    navigate(next.startsWith(`/${user.role}/`) ? next : user.role === 'admin' ? '/admin/dashboard' : '/vendor/dashboard');
  };
  const onTabKey = (e) => {
    const i = ORDER.indexOf(tab);
    const n = e.key === 'ArrowRight' ? ORDER[(i + 1) % 3] : e.key === 'ArrowLeft' ? ORDER[(i + 2) % 3] : null;
    if (n) { setTab(n); setTimeout(() => tabsRef.current.querySelector(`#t-${n}`).focus()); }
  };
  const tabBtn = (id, icon, label) => <button role="tab" id={`t-${id}`} aria-controls={`p-${id}`} aria-selected={tab === id} tabIndex={tab === id ? 0 : -1} onClick={() => setTab(id)}><Icon name={icon} />{label}</button>;

  return (
    <>
      <PublicHeader />
      <main id="main" className="auth-page"><div className="wrap auth-grid">
        <section className="card auth-card">
          <h1>Sign in or register</h1>
          <div className="tabs" role="tablist" aria-label="Account type" ref={tabsRef} onKeyDown={onTabKey}>
            {tabBtn('vendor', 'store', 'Vendor sign in')}{tabBtn('admin', 'key', 'MASO admin')}{tabBtn('register', 'plus', 'Vendor registration')}
          </div>
          <div role="tabpanel" id="p-vendor" aria-labelledby="t-vendor" hidden={tab !== 'vendor'}><VendorLogin onLogin={onLogin} fill={fill?.kind === 'vendor' ? fill : null} /></div>
          <div role="tabpanel" id="p-admin" aria-labelledby="t-admin" hidden={tab !== 'admin'}><AdminLogin onLogin={onLogin} fill={fill?.kind === 'admin' ? fill : null} /></div>
          <div role="tabpanel" id="p-register" aria-labelledby="t-register" hidden={tab !== 'register'}><Register /></div>
        </section>
        <aside className="card demo-creds" aria-labelledby="dc-h">
          <h2 id="dc-h"><Icon name="info" />Demo accounts</h2>
          <dl className="dl compact">
            <dt>Vendor</dt><dd>Stall <code>A-01</code> · password <code>vendor123</code></dd>
            <dt>MASO admin</dt><dd><code>admin@maso.demo</code> · password <code>admin123</code></dd>
          </dl>
          <button className="btn btn-ghost sm" onClick={() => { setTab('vendor'); setFill({ kind: 'vendor', n: Date.now() }); }}>Fill vendor demo</button>{' '}
          <button className="btn btn-ghost sm" onClick={() => { setTab('admin'); setFill({ kind: 'admin', n: Date.now() }); }}>Fill admin demo</button>
        </aside>
      </div></main>
      <PublicFooter />
    </>
  );
}

function VendorLogin({ onLogin, fill }) {
  const [f, setF] = useState({ stall: '', password: '' }); const [errors, setErrors] = useState({}); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const ref = useRef(null); const pw = useRef(null);
  useFocusFirstError(ref, errors);
  useEffect(() => { if (fill) { setF({ stall: 'A-01', password: 'vendor123' }); pw.current?.focus(); } }, [fill]);
  const submit = async (e) => {
    e.preventDefault(); setErr('');
    const es = {}; if (!f.stall.trim()) es.stall = 'Enter your stall number.'; if (!f.password) es.password = 'Enter your password.';
    setErrors(es); if (Object.keys(es).length) return;
    setBusy(true);
    try { const { user } = await api.post('/auth/vendor/login', { stall: f.stall.trim().toUpperCase(), password: f.password }); onLogin(user); }
    catch (ex) { setErr(ex.message); setBusy(false); }
  };
  return (
    <form className="stack" noValidate onSubmit={submit} ref={ref}>
      <Field id="v-stall" label="Stall number" error={errors.stall}><input {...inv('v-stall', errors.stall)} autoComplete="username" placeholder="e.g. A-01" maxLength={10} value={f.stall} onChange={(e) => setF({ ...f, stall: e.target.value })} /></Field>
      <Field id="v-pass" label="Password" error={errors.password}><input {...inv('v-pass', errors.password)} ref={pw} type="password" autoComplete="current-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
      <FormError>{err}</FormError>
      <BusyButton className="btn btn-primary block" type="submit" busy={busy} busyLabel="Signing in...">Sign in as vendor</BusyButton>
    </form>
  );
}

function AdminLogin({ onLogin, fill }) {
  const [f, setF] = useState({ email: '', password: '' }); const [errors, setErrors] = useState({}); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const [otp, setOtp] = useState(null); const [code, setCode] = useState(''); const [left, setLeft] = useState('5:00');
  const ref = useRef(null); const pw = useRef(null); const codeRef = useRef(null); const emailRef = useRef(null);
  const toast = useToast();
  useFocusFirstError(ref, errors);
  useEffect(() => { if (fill) { setOtp(null); setF({ email: 'admin@maso.demo', password: 'admin123' }); setTimeout(() => pw.current?.focus()); } }, [fill]);
  useEffect(() => {
    if (!otp) return;
    const tick = () => { const s = Math.max(0, Math.round((new Date(otp.expiresAt) - Date.now()) / 1000)); setLeft(s ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : 'expired'); };
    tick(); const t = setInterval(tick, 1000); return () => clearInterval(t);
  }, [otp]);
  useEffect(() => { if (otp) codeRef.current?.focus(); }, [otp]);

  const login = async (e) => {
    e.preventDefault(); setErr('');
    const email = f.email.trim().toLowerCase(); const es = {};
    if (!email) es.email = 'Enter your email address.'; else if (!EMAIL_RE.test(email)) es.email = 'Enter a valid email address.';
    if (!f.password) es.password = 'Enter your password.';
    setErrors(es); if (Object.keys(es).length) return;
    setBusy(true);
    try { setOtp(await api.post('/auth/admin/login', { email, password: f.password })); setCode(''); }
    catch (ex) { setErr(ex.message); } finally { setBusy(false); }
  };
  const verify = async (e) => {
    e.preventDefault(); setErr('');
    if (!/^\d{6}$/.test(code)) { setErrors({ otp: 'Enter all 6 digits.' }); return; }
    setErrors({}); setBusy(true);
    try { const { user } = await api.post('/auth/admin/verify', { otpId: otp.otpId, code }); onLogin(user); }
    catch (ex) { setErr(ex.message); setBusy(false); }
  };
  const resend = async () => {
    try { setOtp(await api.post('/auth/admin/resend', { otpId: otp.otpId })); setCode(''); setErr(''); toast('A new code was generated.', 'info'); codeRef.current?.focus(); }
    catch (ex) { setErr(ex.message); }
  };

  if (otp) return (
    <form className="stack" noValidate onSubmit={verify} ref={ref}>
      <p>Enter the 6-digit one-time code for <b>{otp.email}</b>.</p>
      {otp.demoCode ? <div className="otp-demo" role="note"><Icon name="info" /><div>Your code: <code className="otp-code">{otp.demoCode}</code><br /><span className="muted small">Expires in {left}</span></div></div>
        : <p className="muted small">Expires in {left}.</p>}
      <Field id="a-otp" label="One-time code" error={errors.otp}><input {...inv('a-otp', errors.otp)} ref={codeRef} inputMode="numeric" autoComplete="one-time-code" maxLength={6} className="otp-input" placeholder="••••••" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} /></Field>
      <FormError>{err}</FormError>
      <BusyButton className="btn btn-primary block" type="submit" busy={busy} busyLabel="Verifying...">Verify and sign in</BusyButton>
      <div className="row-actions"><button type="button" className="btn btn-ghost sm" onClick={resend}>Resend code</button><button type="button" className="btn btn-ghost sm" onClick={() => { setOtp(null); setErr(''); setTimeout(() => emailRef.current?.focus()); }}>Use a different account</button></div>
    </form>
  );
  return (
    <form className="stack" noValidate onSubmit={login} ref={ref}>
      <Field id="a-email" label="Email" error={errors.email}><input {...inv('a-email', errors.email)} ref={emailRef} type="email" autoComplete="username" placeholder="name@example.gov.ph" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
      <Field id="a-pass" label="Password" error={errors.password}><input {...inv('a-pass', errors.password)} ref={pw} type="password" autoComplete="current-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
      <FormError>{err}</FormError>
      <BusyButton className="btn btn-primary block" type="submit" busy={busy} busyLabel="Checking...">Continue</BusyButton>
    </form>
  );
}

function Register() {
  const [f, setF] = useState({ name: '', business: '', stall: '', phone: '', groups: [], password: '', password2: '', ack: false });
  const [errors, setErrors] = useState({}); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const [done, setDone] = useState(null);
  const ref = useRef(null);
  useFocusFirstError(ref, errors);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const submit = async (e) => {
    e.preventDefault(); setErr('');
    const es = {}; const stall = f.stall.trim().toUpperCase();
    if (!f.name.trim()) es.name = 'Enter your full name.';
    if (!f.business.trim()) es.business = 'Enter your business name.';
    if (!stall) es.stall = 'Enter your stall number.'; else if (!STALL_RE.test(stall)) es.stall = 'Use a format like A-01.';
    if (phoneProblem(f.phone.trim())) es.phone = phoneProblem(f.phone.trim());
    if (!f.groups.length) es.groups = 'Select at least one commodity group.';
    const pp = passwordProblem(f.password); if (pp) es.password = pp; else if (f.password !== f.password2) es.password2 = 'Passwords do not match.';
    if (!f.ack) es.ack = 'Please confirm to continue.';
    setErrors(es);
    if (Object.keys(es).length) { setErr(`Please fix ${Object.keys(es).length} item${Object.keys(es).length > 1 ? 's' : ''} below. Your registration has not been sent.`); return; }
    setBusy(true);
    try { const { vendor } = await api.post('/auth/register', { name: f.name, business: f.business, stall, phone: f.phone.trim(), groups: f.groups, password: f.password }); setDone(vendor); }
    catch (ex) { setErrors(ex.errors || {}); setErr(ex.message); } finally { setBusy(false); }
  };
  if (done) return (
    <div className="success-panel"><Icon name="checkCircle" className="big ok" /><h2>Registration received</h2>
      <p>Stall <b>{done.stall}</b> ({done.business}) is now <span className="badge badge-warn"><Icon name="clock" />Pending approval</span>.</p>
      <p className="muted">A MASO administrator must activate the account under <b>Vendors</b> before you can sign in.</p><Link className="btn btn-primary" to="/">Back to market prices</Link></div>
  );
  const txt = (k, label, props = {}) => <Field id={`r-${k}`} label={label} required={!props.optional} optional={props.optional} error={errors[k]} hint={props.hint}><input {...inv(`r-${k}`, errors[k], props.hint)} value={f[k]} onChange={set(k)} {...props.input} /></Field>;
  return (
    <form className="form-grid" noValidate onSubmit={submit} ref={ref}>
      {txt('name', 'Full name', { input: { autoComplete: 'name', maxLength: 80 } })}
      {txt('business', 'Business name', { input: { maxLength: 80 } })}
      {txt('stall', 'Stall number', { input: { placeholder: 'e.g. B-07', maxLength: 10 } })}
      {txt('phone', 'Mobile number', { optional: true, input: { inputMode: 'tel', autoComplete: 'tel', placeholder: '09XX XXX XXXX', maxLength: 13 } })}
      <fieldset className="field span-2"><legend>Commodity groups you sell <span className="req">*</span></legend>
        <div className="check-grid">{GROUPS.map((g, i) => <label key={g.id} className="check"><input type="checkbox" checked={f.groups.includes(g.id)} aria-invalid={i === 0 && errors.groups ? 'true' : undefined} onChange={(e) => setF({ ...f, groups: e.target.checked ? [...f.groups, g.id] : f.groups.filter((x) => x !== g.id) })} /> {g.name}</label>)}</div>
        {errors.groups ? <p className="field-error"><Icon name="alert" />{errors.groups}</p> : null}</fieldset>
      {txt('password', 'Password', { hint: 'At least 8 characters with a letter and a number.', input: { type: 'password', autoComplete: 'new-password' } })}
      {txt('password2', 'Confirm password', { input: { type: 'password', autoComplete: 'new-password' } })}
      <div className="span-2"><label className="check"><input type="checkbox" checked={f.ack} onChange={set('ack')} aria-invalid={errors.ack ? 'true' : undefined} /> I understand my registration must be activated by a MASO administrator before I can sign in.</label>
        {errors.ack ? <p className="field-error"><Icon name="alert" />{errors.ack}</p> : null}</div>
      <FormError className="span-2">{err}</FormError>
      <BusyButton className="btn btn-primary span-2" type="submit" busy={busy} busyLabel="Submitting...">Submit registration</BusyButton>
    </form>
  );
}
