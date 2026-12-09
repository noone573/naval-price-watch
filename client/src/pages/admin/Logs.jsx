import { useMemo, useState } from 'react';
import { useApi, useTitle, useDebounced } from '../../hooks.js';
import { fmtDateTime, timeAgo, norm } from '../../lib/format.js';
import { Icon, Table, Pager, paginate, ErrorBox, Loading, PageHead } from '../../components/ui.jsx';

export default function Logs() {
  useTitle('Audit logs');
  const { data, error } = useApi('/system/logs');
  const [q, setQ] = useState(''); const [page, setPage] = useState(1);
  const dq = useDebounced(q);
  const rows = useMemo(() => { const nq = norm(dq); return (data?.logs || []).filter((l) => !nq || norm(`${l.actor} ${l.action} ${l.target}`).includes(nq)); }, [data, dq]);
  const [pageRows, cur] = paginate(rows, page, 15);
  return <>
    <PageHead title="Audit logs" />
    <div className="card"><div className="toolbar"><div className="search-box"><label htmlFor="lg-q" className="sr-only">Search logs</label><Icon name="search" /><input id="lg-q" type="search" placeholder="Search actor, action or target..." value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} /></div></div>
      {error ? <ErrorBox error={error} /> : !data ? <Loading /> : <><Table caption="Audit log" rows={pageRows} empty="No log entries match." cols={[
        { label: 'Time', render: (l) => <>{fmtDateTime(l.time)}<div className="muted small">{timeAgo(l.time)}</div></> },
        { label: 'Actor', render: (l) => <b>{l.actor}</b> },
        { label: 'Action', render: (l) => l.action },
        { label: 'Target', render: (l) => l.target },
      ]} /><Pager total={rows.length} page={cur} size={15} onPage={setPage} /></>}</div>
  </>;
}
