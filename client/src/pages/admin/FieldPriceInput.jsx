import { useRef } from 'react';
import { useApi, useTitle } from '../../hooks.js';
import { fmtDate } from '../../lib/format.js';
import { Money, OriginTag, Empty, PageHead } from '../../components/ui.jsx';
import PriceForm from '../../components/PriceForm.jsx';

export default function FieldPriceInput() {
  useTitle('Field price input');
  const recent = useApi('/field-records?limit=10');
  const listRef = useRef(null);
  return <>
    <PageHead title="Field price input" sub="Prices collected by field staff during market visits." />
    <div className="grid-main-side">
      <PriceForm mode="field" onSaved={recent.reload} onViewList={() => listRef.current?.scrollIntoView({ behavior: 'smooth' })} viewListLabel="View field records" />
      <section className="card" ref={listRef}><div className="card-head"><h2>Recent field records</h2><OriginTag origin="field" /></div>
        {recent.data?.records.length ? <ul className="plist-mini">{recent.data.records.map((r) => <li key={r.id}><div><b>{r.productName}</b><div className="muted small">{r.marketName} · {fmtDate(r.date)} · {r.collector}</div></div><div className="pm-r"><b><Money v={r.price} unit={r.unit} /></b>{r.sample === false ? <span className="badge badge-ok">new</span> : null}</div></li>)}</ul>
          : <Empty>{recent.data ? 'No field records yet.' : 'Loading...'}</Empty>}</section>
    </div>
  </>;
}
