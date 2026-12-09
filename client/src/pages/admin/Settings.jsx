import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { DAYS, isoDate } from '@npw/shared/dates.js';
import { api } from '../../api.js';
import { useAuth } from '../../auth.jsx';
import { useApi, useTitle, useUnsavedWarning } from '../../hooks.js';
import { fmtDateTime, download } from '../../lib/format.js';
import { Icon, ErrorBox, Loading, PageHead, Field, inv, useFocusFirstError } from '../../components/ui.jsx';
import { useDialogs, useToast } from '../../components/feedback.jsx';

const KEYS = ['anomalyThreshold', 'overdueDays', 'deadlineDay', 'deadlineTime', 'reportDay', 'weightUnit', 'autoBackup', 'backupRetention'];

export default function Settings() {
  useTitle('Settings');
  const { data, error, reload } = useApi('/system/settings');
  const { refreshMeta, setUser } = useAuth(); const toast = useToast(); const { confirm } = useDialogs(); const navigate = useNavigate();
  const [f, setF] = useState(null); const [dirty, setDirty] = useState(false); const [saved, setSaved] = useState(false); const [errors, setErrors] = useState({}); const [busy, setBusy] = useState(false);
  const ref = useRef(null);
  useFocusFirstError(ref, errors);
  useUnsavedWarning(dirty);
  useEffect(() => { if (data) setF(Object.fromEntries(KEYS.map((k) => [k, String(data.settings[k] ?? '')]))); }, [data]);
  if (error) return <ErrorBox error={error} />;
  if (!data || !f) return <Loading />;
  const s = data.settings;
  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setDirty(true); setSaved(false); };

  const save = async (e) => {
    e.preventDefault(); setBusy(true);
    try {
      const r = await api.put('/system/settings', { ...f, anomalyThreshold: f.anomalyThreshold.trim() === '' ? '' : Number(f.anomalyThreshold), overdueDays: f.overdueDays.trim() === '' ? '' : Number(f.overdueDays), backupRetention: f.backupRetention.trim() === '' ? '' : Number(f.backupRetention) });
      setErrors({}); setDirty(false); setSaved(true); refreshMeta(); reload();
      toast(r.changes ? `Settings saved (${r.changes} change${r.changes > 1 ? 's' : ''}).` : 'No changes to save.', r.changes ? 'ok' : 'info');
    } catch (ex) { setErrors(ex.errors || {}); toast(ex.message, 'error'); } finally { setBusy(false); }
  };
  const backup = async () => {
    try { const b = await api.get('/system/backup'); download(`price-watch-backup-${isoDate(new Date())}.json`, new Blob([JSON.stringify(b, null, 2)], { type: 'application/json' })); toast('Backup downloaded.'); reload(); }
    catch (ex) { toast(ex.message, 'error'); }
  };
  const restore = async (e) => {
    const file = e.target.files[0]; e.target.value = ''; if (!file) return;
    if (!(await confirm({ title: 'Restore backup', danger: true, confirmLabel: 'Restore', message: <p>Replace <b>all data in the database</b> with <b>{file.name}</b>? Accounts and passwords will also be replaced.</p> }))) return;
    try { await api.post('/system/restore', JSON.parse(await file.text())); toast('Backup restored.'); navigate('/admin/dashboard'); }
    catch (ex) { toast('Restore failed: ' + (ex instanceof SyntaxError ? 'the file is not valid JSON.' : ex.message), 'error'); }
  };
  const reset = async () => {
    if (!(await confirm({ title: 'Reset sample data', danger: true, confirmLabel: 'Reset everything', message: 'Delete everything in the database (submissions, reviews, products, accounts, settings) and reload the sample data? Everyone, including you, will need to sign in again.' }))) return;
    try { await api.post('/system/reset'); setUser(null); toast('Sample data reloaded.'); navigate('/'); } catch (ex) { toast(ex.message, 'error'); }
  };
  const num = (k, id, label, unit, hint, inputMode = 'decimal') => <Field id={id} label={label} error={errors[k]} hint={hint}><div className="input-unit"><input {...inv(id, errors[k], hint)} inputMode={inputMode} value={f[k]} onChange={set(k)} />{unit ? <span className="u">{unit}</span> : null}</div></Field>;

  return <>
    <PageHead title="Settings" sub="Alert thresholds, deadlines, report schedule, units and backups." />
    <div className="alert alert-info"><Icon name="info" /><div>Automatic backups and report emails are not active yet.</div></div>
    <form className="settings" noValidate onSubmit={save} ref={ref}>
      <fieldset className="card"><legend><h2><Icon name="alert" />Alerts</h2></legend><div className="form-grid">
        {num('anomalyThreshold', 's-thr', 'Price anomaly threshold', '%', 'Flag submissions that differ from last week by more than this.')}
        {num('overdueDays', 's-od', 'Overdue after', 'days', 'Notify when a vendor has not submitted for this many days.', 'numeric')}</div></fieldset>
      <fieldset className="card"><legend><h2><Icon name="clock" />Vendor submission deadline</h2></legend><div className="form-grid">
        <Field id="s-dd" label="Day"><select id="s-dd" value={f.deadlineDay} onChange={set('deadlineDay')}>{DAYS.map((d) => <option key={d}>{d}</option>)}</select></Field>
        <Field id="s-dt" label="Time" error={errors.deadlineTime}><input {...inv('s-dt', errors.deadlineTime)} type="time" value={f.deadlineTime} onChange={set('deadlineTime')} /></Field></div></fieldset>
      <fieldset className="card"><legend><h2><Icon name="file" />Reports</h2></legend><div className="form-grid">
        <Field id="s-rd" label="Weekly report day"><select id="s-rd" value={f.reportDay} onChange={set('reportDay')}>{DAYS.map((d) => <option key={d}>{d}</option>)}</select></Field></div></fieldset>
      <fieldset className="card"><legend><h2><Icon name="tag" />Units &amp; currency</h2></legend><div className="form-grid">
        <Field id="s-cur" label="Currency" hint="Only PHP is supported."><select id="s-cur" aria-describedby="s-cur-hint" defaultValue="PHP"><option value="PHP">Philippine peso (PHP, ₱)</option></select></Field>
        <Field id="s-wu" label="Default weight unit"><select id="s-wu" value={f.weightUnit} onChange={set('weightUnit')}>{['kg', 'g', 'sack'].map((u) => <option key={u}>{u}</option>)}</select></Field>
        <Field id="s-dec" label="Price decimals"><select id="s-dec" defaultValue="2"><option value="2">2 (₱0.00)</option></select></Field></div>
        <p className="muted small">Product units are managed under <Link to="/admin/products">Products → Units</Link>.</p></fieldset>
      <fieldset className="card"><legend><h2><Icon name="database" />Backup</h2></legend><div className="form-grid">
        <Field id="s-ab" label="Automatic backup frequency" hint="Preference only - no scheduler runs yet. Use the manual backup below."><select id="s-ab" aria-describedby="s-ab-hint" value={f.autoBackup} onChange={set('autoBackup')}>{[['off', 'Off'], ['daily', 'Daily'], ['weekly', 'Weekly'], ['monthly', 'Monthly']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
        {num('backupRetention', 's-ret', 'Backups to keep', null, null, 'numeric')}</div>
        <div className="row-actions"><button type="button" className="btn btn-ghost" onClick={backup}><Icon name="download" />Download backup now (.json)</button>
          <label className="btn btn-ghost file-btn"><Icon name="upload" />Restore from file<input type="file" accept="application/json,.json" className="sr-only" onChange={restore} /></label>
          <button type="button" className="btn btn-danger-ghost" onClick={reset}><Icon name="trash" />Reset sample data</button></div>
        <p className="muted small">Last manual backup: {s.lastBackup ? fmtDateTime(s.lastBackup) : 'never'}</p></fieldset>
      <div className="sticky-save">
        {dirty ? <span className="warn-text small"><Icon name="alert" />Unsaved changes</span> : saved ? <span className="ok-text small"><Icon name="checkCircle" />Saved</span> : <span className="muted small">No unsaved changes</span>}
        <button type="button" className="btn btn-ghost" onClick={() => { setF(Object.fromEntries(KEYS.map((k) => [k, String(s[k] ?? '')]))); setErrors({}); setDirty(false); }}>Discard changes</button>
        <button className="btn btn-primary" type="submit" disabled={busy}><Icon name="check" />Save settings</button></div>
    </form>
  </>;
}
