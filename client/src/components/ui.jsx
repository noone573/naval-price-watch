import { useEffect, useRef, useState } from 'react';
import { ICONS } from '../lib/icons.js';
import { pesoText } from '../lib/format.js';

export function Icon({ name, className = '' }) {
  return <svg className={`ico ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false" dangerouslySetInnerHTML={{ __html: ICONS[name] || ICONS.info }} />;
}

export function Money({ v, unit }) {
  if (v == null || Number.isNaN(v)) return '-';
  return <>{pesoText(v)}{unit ? <span className="unit">/{unit}</span> : null}</>;
}

export function Pct({ v, arrow = true }) {
  if (v == null || Number.isNaN(v)) return <span className="chg chg-flat">-</span>;
  const r = Math.round(v * 10) / 10;
  const cls = r > 0 ? 'chg-up' : r < 0 ? 'chg-down' : 'chg-flat';
  const a = arrow ? (r > 0 ? '▲ ' : r < 0 ? '▼ ' : '■ ') : '';
  const label = r > 0 ? 'up' : r < 0 ? 'down' : 'no change';
  return <span className={`chg ${cls}`} title={`${label} ${Math.abs(r)}% vs last week`}>{a}{r > 0 ? '+' : ''}{r.toFixed(1)}%</span>;
}

const STATUS = { pending: ['warn', 'clock', 'Pending'], approved: ['ok', 'checkCircle', 'Approved'], rejected: ['bad', 'xCircle', 'Rejected'], active: ['ok', 'checkCircle', 'Active'], inactive: ['muted', 'power', 'Inactive'] };
export function StatusBadge({ status, label }) {
  const [c, i, l] = STATUS[status] || ['muted', 'info', status];
  return <span className={`badge badge-${c}`}><Icon name={i} />{label || l}</span>;
}
export const OriginTag = ({ origin }) => origin === 'field'
  ? <span className="badge badge-field" title="Collected by field staff during market visits"><Icon name="clipboard" />Field-collected</span>
  : <span className="badge badge-vendor" title="Entered by a vendor for their own stall"><Icon name="store" />Vendor-submitted</span>;

export const Empty = ({ icon = 'search', children, className = '' }) => <div className={`empty ${className}`}><Icon name={icon} /><p>{children}</p></div>;
export const Spinner = () => <span className="spinner" aria-hidden="true" />;
export const Loading = ({ children = 'Loading...' }) => <div className="loading-line" role="status">{children}</div>;
export const ErrorBox = ({ error, children }) => <div className="alert alert-bad" role="alert"><Icon name="xCircle" /><div>{children || error?.message || String(error)}</div></div>;

export function Table({ cols, rows, empty = 'No records found.', caption = '', rowKey = (r) => r.id, compact = false }) {
  if (!rows.length) return <Empty>{empty}</Empty>;
  return (
    <div className="table-wrap"><table className={`tbl ${compact ? 'compact' : ''}`}>
      {caption ? <caption className="sr-only">{caption}</caption> : null}
      <thead><tr>{cols.map((c, i) => <th key={i} scope="col" className={c.cls || ''}>{c.label}</th>)}</tr></thead>
      <tbody>{rows.map((r, ri) => <tr key={rowKey(r, ri)}>{cols.map((c, i) => <td key={i} className={c.cls || ''} data-label={c.labelText ?? (typeof c.label === 'string' ? c.label : '')}><div className="cell">{c.render ? c.render(r) : r[c.key]}</div></td>)}</tr>)}</tbody>
    </table></div>
  );
}

const pageList = (page, pages) => {
  const keep = [...new Set([1, page - 1, page, page + 1, pages])].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
  return keep.flatMap((n, i) => (i && n - keep[i - 1] > 1 ? [-n, n] : [n]));
};

export function Pager({ total, page, size, onPage, noun = 'record' }) {
  const ref = useRef(null);
  const pages = Math.max(1, Math.ceil(total / size));
  if (pages <= 1) return total ? <p className="pager-info">{total} {noun}{total === 1 ? '' : 's'}</p> : null;
  const go = (n) => {
    onPage(n);
    const box = ref.current?.closest('.modal-body') ? null : ref.current?.closest('.card, section, main');
    if (box && box.getBoundingClientRect().top < 0) box.scrollIntoView({ block: 'start', behavior: 'smooth' });
  };
  return (
    <nav className="pager" aria-label="Pagination" ref={ref}><span className="pager-info">{(page - 1) * size + 1}-{Math.min(total, page * size)} of {total}</span>
      <button type="button" className="btn btn-ghost sm" onClick={() => go(page - 1)} disabled={page <= 1} aria-label="Previous page"><Icon name="chevronLeft" /></button>
      {pageList(page, pages).map((n) => (n < 0 ? <span key={n} className="pager-gap" aria-hidden="true">...</span>
        : <button type="button" key={n} className={`btn sm pager-num ${n === page ? 'btn-primary' : 'btn-ghost'}`} aria-current={n === page ? 'page' : undefined} aria-label={`Page ${n}`} onClick={() => n !== page && go(n)}>{n}</button>))}
      <button type="button" className="btn btn-ghost sm" onClick={() => go(page + 1)} disabled={page >= pages} aria-label="Next page"><Icon name="chevronRight" /></button></nav>
  );
}
export const paginate = (rows, page, size) => { const pages = Math.max(1, Math.ceil(rows.length / size)); const p = Math.min(page, pages); return [rows.slice((p - 1) * size, p * size), p]; };

export function usePaged(rows, size, resetKey = '', noun) {
  const [st, setSt] = useState({ page: 1, key: resetKey });
  const [pageRows, cur] = paginate(rows, st.key === resetKey ? st.page : 1, size);
  const pager = <Pager total={rows.length} page={cur} size={size} noun={noun} onPage={(page) => setSt({ page, key: resetKey })} />;
  return [pageRows, pager];
}

export function Field({ id, label, required, optional, error, hint, className = '', children }) {
  return (
    <div className={`field ${className}`}>
      {label != null ? <label htmlFor={id}>{label} {required ? <span className="req" aria-hidden="true">*</span> : optional ? <span className="opt">optional</span> : null}</label> : null}
      {children}
      {hint ? <p className="hint" id={`${id}-hint`}>{hint}</p> : null}
      {error ? <p className="field-error" id={`${id}-err`}><Icon name="alert" />{error}</p> : null}
    </div>
  );
}
export const inv = (id, error, hint) => ({ id, 'aria-invalid': error ? 'true' : undefined, 'aria-describedby': [error ? `${id}-err` : null, hint ? `${id}-hint` : null].filter(Boolean).join(' ') || undefined });

export function FormError({ children, warn = false, className = '' }) {
  if (!children) return null;
  return <div className={`form-error ${warn ? 'warn' : ''} ${className}`} role="alert"><Icon name="alert" />{children}</div>;
}

export function useFocusFirstError(ref, errors) {
  useEffect(() => { if (errors && Object.keys(errors).length) ref.current?.querySelector('[aria-invalid="true"]')?.focus(); }, [errors, ref]);
}

export function PageHead({ title, sub, actions }) {
  return <div className="page-head"><div><h1>{title}</h1>{sub ? <p className="muted">{sub}</p> : null}</div><div className="page-actions">{actions}</div></div>;
}

export function BusyButton({ busy, busyLabel, children, className = 'btn btn-primary', ...rest }) {
  return <button className={className} disabled={busy || rest.disabled} {...rest}>{busy ? <><Spinner />{busyLabel}</> : children}</button>;
}

export function useTablistKeys(onMove) {
  const ref = useRef(null);
  const onKeyDown = (e) => {
    if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    const tabs = [...ref.current.querySelectorAll('[role=tab]')]; const i = tabs.indexOf(document.activeElement);
    const next = tabs[(i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length];
    if (next) { e.preventDefault(); next.focus(); onMove?.(next); }
  };
  return { ref, onKeyDown };
}
