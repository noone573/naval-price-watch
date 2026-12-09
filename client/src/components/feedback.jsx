import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from './ui.jsx';

const ToastCtx = createContext(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const remove = useCallback((id) => setItems((xs) => xs.filter((x) => x.id !== id)), []);
  const toast = useCallback((msg, type = 'ok') => {
    const id = Math.random().toString(36).slice(2);
    setItems((xs) => [...xs, { id, msg, type }]);
    setTimeout(() => { setItems((xs) => xs.map((x) => (x.id === id ? { ...x, out: true } : x))); setTimeout(() => remove(id), 300); }, type === 'error' ? 7000 : 4200);
  }, [remove]);
  return (
    <ToastCtx.Provider value={toast}>
      {children}
      <div className="toasts" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={`toast toast-${t.type} ${t.out ? 'out' : ''}`} role={t.type === 'error' ? 'alert' : 'status'}>
            <Icon name={t.type === 'error' ? 'xCircle' : t.type === 'warn' ? 'alert' : t.type === 'info' ? 'info' : 'checkCircle'} />
            <div>{t.msg}</div>
            <button className="icon-btn sm" aria-label="Dismiss notification" onClick={() => remove(t.id)}><Icon name="x" /></button>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

let openModals = 0;

export function Modal({ title, onClose, onSubmit, submitLabel = 'Save', cancelLabel = 'Cancel', danger = false, wide = false, hideSubmit = false, busy = false, children }) {
  const tid = useId(); const wrap = useRef(null); const prev = useRef(document.activeElement);
  useEffect(() => {
    openModals++; document.body.classList.add('no-scroll');
    const el = wrap.current;
    const t = setTimeout(() => (el.querySelector('[autofocus],.modal-body input:not([type=hidden]),.modal-body select,.modal-body textarea') || el.querySelector('[data-close]'))?.focus(), 20);
    const prevEl = prev.current;
    return () => { clearTimeout(t); if (--openModals === 0) document.body.classList.remove('no-scroll'); prevEl?.focus?.(); };
  }, []);
  const onKeyDown = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onClose(); }
    if (e.key === 'Tab') {
      const f = [...wrap.current.querySelectorAll('button,input,select,textarea,a[href],[tabindex]:not([tabindex="-1"])')].filter((x) => !x.disabled && x.offsetParent !== null);
      if (!f.length) return; const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  };
  return createPortal(
    <div className="modal-backdrop" ref={wrap} onKeyDown={onKeyDown} onMouseDown={(e) => { if (e.target === wrap.current) onClose(); }}>
      <div className={`modal ${wide ? 'modal-wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby={tid}>
        <form noValidate onSubmit={(e) => { e.preventDefault(); if (onSubmit) onSubmit(e); else onClose(); }}>
          <header className="modal-head"><h2 id={tid}>{title}</h2><button type="button" className="icon-btn" data-close aria-label="Close dialog" onClick={onClose}><Icon name="x" /></button></header>
          <div className="modal-body">{children}</div>
          <footer className="modal-foot"><button type="button" className="btn btn-ghost" data-close onClick={onClose}>{cancelLabel}</button>
            {hideSubmit ? null : <button type="submit" className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} disabled={busy}>{busy ? <><span className="spinner" aria-hidden="true" />Working...</> : submitLabel}</button>}</footer>
        </form>
      </div>
    </div>, document.body);
}

const DialogCtx = createContext(null);
export const useDialogs = () => useContext(DialogCtx);

export function DialogProvider({ children }) {
  const [d, setD] = useState(null);
  const confirm = useCallback(({ title, message, confirmLabel = 'Confirm', danger = false }) => new Promise((resolve) => setD({ kind: 'confirm', title, message, confirmLabel, danger, resolve })), []);
  const info = useCallback(({ title, body, closeLabel = 'Done' }) => new Promise((resolve) => setD({ kind: 'info', title, message: body, closeLabel, resolve })), []);
  const close = (v) => { d?.resolve(v); setD(null); };
  return (
    <DialogCtx.Provider value={{ confirm, info }}>
      {children}
      {d ? <Modal title={d.title} onClose={() => close(false)} onSubmit={() => close(true)} submitLabel={d.confirmLabel} danger={d.danger} hideSubmit={d.kind === 'info'} cancelLabel={d.kind === 'info' ? d.closeLabel : 'Cancel'}>
        {typeof d.message === 'string' ? <p>{d.message}</p> : d.message}
      </Modal> : null}
    </DialogCtx.Provider>
  );
}
