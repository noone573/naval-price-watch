import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api.js';
import { useApi, useTitle } from '../../hooks.js';
import { timeAgo } from '../../lib/format.js';
import { Icon, Empty, ErrorBox, Loading, PageHead, usePaged } from '../../components/ui.jsx';
import { useToast } from '../../components/feedback.jsx';
import { useShell } from '../../components/Layout.jsx';

const ICON = { anomaly: 'alert', overdue: 'clock', report: 'file', account: 'user' };

export default function Notifications() {
  useTitle('Notifications');
  const { data, error, reload } = useApi('/system/notifications');
  const toast = useToast(); const { refreshBadges } = useShell();
  const [f, setF] = useState('all');
  const all = data?.notices || [];
  const after = () => { reload(); refreshBadges(); };
  const markRead = (ids) => api.post('/system/notifications/read', { ids }).then(after).catch((e) => toast(e.message, 'error'));
  const readAll = () => api.post('/system/notifications/read', { all: true }).then(() => { toast('All notifications marked as read.'); after(); }).catch((e) => toast(e.message, 'error'));
  const dismiss = (id) => api.post('/system/notifications/dismiss', { id }).then(() => { toast('Notification dismissed.', 'info'); after(); }).catch((e) => toast(e.message, 'error'));
  const F = [['all', 'All', all.length], ['unread', 'Unread', all.filter((n) => !n.read).length], ['anomaly', 'Anomalies', all.filter((n) => n.type === 'anomaly').length], ['overdue', 'Overdue', all.filter((n) => n.type === 'overdue').length], ['report', 'Reports', all.filter((n) => n.type === 'report').length], ['account', 'Accounts', all.filter((n) => n.type === 'account').length]];
  const list = all.filter((n) => f === 'all' || (f === 'unread' ? !n.read : n.type === f));
  const [shown, pager] = usePaged(list, 8, f, 'notification');
  return <>
    <PageHead title="Notifications" sub="Price alerts, overdue vendors and new registrations." actions={<button className="btn btn-ghost" onClick={readAll}><Icon name="check" />Mark all as read</button>} />
    <div className="tabs" role="tablist" aria-label="Filter notifications">{F.map(([id, l, c]) => <button key={id} role="tab" aria-selected={f === id} onClick={() => setF(id)}>{l} <span className="count">{c}</span></button>)}</div>
    {error ? <ErrorBox error={error} /> : !data ? <Loading /> : <div className="notice-list">{list.length ? shown.map((n) => (
      <article key={n.id} className={`notice ${n.read ? '' : 'unread'} sev-${n.sev}`} aria-label={`${n.read ? '' : 'Unread: '}${n.title}`}>
        <span className="n-ico"><Icon name={ICON[n.type]} /></span>
        <div className="n-body"><h2>{n.read ? null : <><span className="sr-only">Unread. </span><span className="udot" aria-hidden="true" /></>}{n.title}</h2><p>{n.body}</p>
          <dl className="n-meta">{Object.entries(n.meta).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></div>
        <div className="n-actions"><span className="muted small">{timeAgo(n.time)}</span>
          {n.link ? <Link className="btn btn-ghost xs" to={n.link} onClick={() => { if (!n.read) api.post('/system/notifications/read', { ids: [n.id] }).catch(() => {}); }}>{n.linkLabel}</Link> : null}
          {n.read ? null : <button className="btn btn-ghost xs" onClick={() => markRead([n.id])}><Icon name="check" />Mark read</button>}
          <button className="icon-btn sm" onClick={() => dismiss(n.id)} aria-label={`Dismiss: ${n.title}`}><Icon name="x" /></button></div>
      </article>)) : <Empty icon="bell" className="card">No notifications in this view.</Empty>}</div>}
    {data && !error ? pager : null}
  </>;
}
