import { useId, useState } from 'react';
import { answer, EXAMPLES } from '../lib/assistant.js';

export default function Assistant({ products }) {
  const id = useId(); const [q, setQ] = useState(''); const [out, setOut] = useState(null);
  const run = async (text) => {
    const v = text.trim(); if (!v) return;
    setOut({ loading: true });
    try { setOut({ q: v, html: await answer(v, products || []) }); }
    catch { setOut({ error: true }); }
  };
  return (
    <section className="card ai-card" aria-labelledby={`${id}-h`}>
      <div className="card-head"><h2 id={`${id}-h`}>Ask about prices</h2></div>
      <form className="ai-form" role="search" onSubmit={(e) => { e.preventDefault(); if (!q.trim()) { e.currentTarget.q.focus(); return; } run(q); }}>
        <label className="sr-only" htmlFor={`${id}-q`}>Ask a question about prices</label>
        <input id={`${id}-q`} name="q" type="search" placeholder="e.g. Which vegetables increased the most this week?" autoComplete="off" maxLength={200} value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn btn-primary" type="submit">Ask</button>
      </form>
      <div className="ai-chips" aria-label="Example questions">{EXAMPLES.map((e) => <button key={e} type="button" className="chip" onClick={() => { setQ(e); run(e); }}>{e}</button>)}</div>
      <div className="ai-out" aria-live="polite">
        {out?.loading ? <div className="loading-line" role="status">Looking through the price data...</div> : null}
        {out?.error ? <div className="alert alert-bad">Something went wrong while computing the answer.</div> : null}
        {out?.html ? <><div className="ai-q">"{out.q}"</div><div className="ai-a" dangerouslySetInnerHTML={{ __html: out.html }} /></> : null}
      </div>
    </section>
  );
}
