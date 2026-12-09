import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api.js';

export function useApi(path) {
  const [state, setState] = useState({ data: null, error: null, loading: !!path });
  const seq = useRef(0);
  const load = useCallback(async () => {
    if (!path) return;
    const n = ++seq.current;
    setState((s) => ({ ...s, loading: true, error: null }));
    try { const data = await api.get(path); if (n === seq.current) setState({ data, error: null, loading: false }); }
    catch (error) { if (n === seq.current) setState((s) => ({ ...s, error, loading: false })); }
  }, [path]);
  useEffect(() => { load(); }, [load]);
  return { ...state, reload: load, setData: (fn) => setState((s) => ({ ...s, data: typeof fn === 'function' ? fn(s.data) : fn })) };
}

export function useTitle(title, { full = false } = {}) {
  useEffect(() => {
    document.title = full ? title : `${title} · Naval Public Market Price Watch`;
    const path = window.location.pathname;
    document.querySelector('link[rel="canonical"]')?.setAttribute('href', window.location.origin + path);
    document.querySelector('meta[name="robots"]')?.setAttribute('content', path === '/' ? 'index, follow' : 'noindex, nofollow');
  }, [title, full]);
}

export function useDebounced(value, ms = 150) {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
}

export function useUnsavedWarning(dirty) {
  useEffect(() => {
    if (!dirty) return;
    const h = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', h); return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);
}
