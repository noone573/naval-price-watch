import { useEffect, useMemo, useRef, useState } from 'react';
import { GROUPS, groupById, productLabel } from '@npw/shared/catalog.js';
import { projection } from '@npw/shared/analytics.js';
import { api } from '../../api.js';
import { useApi, useTitle } from '../../hooks.js';
import { fmtDate, norm, chartPoints } from '../../lib/format.js';
import { Icon, Money, Pct, Table, Empty, ErrorBox, Loading } from '../../components/ui.jsx';
import { PublicHeader, PublicFooter } from '../../components/Layout.jsx';
import { LineChart, ChartTable, Sparkline, SERIES_COLORS } from '../../components/charts.jsx';
import { GroupChips, GroupIndexChart, PeriodSelect, fromWeek } from '../../components/Trends.jsx';
import Assistant from '../../components/Assistant.jsx';

const sub = (p) => (p.subgroup && !productLabel(p).includes(p.subgroup) ? p.subgroup : '');
const pesoFmt = (v) => '₱' + v.toFixed(2);

export default function PublicDashboard() {
  useTitle('Naval Public Market Price Watch | Weekly market prices in Naval, Biliran', { full: true });
  const { data, error } = useApi('/public/summary');
  const [group, setGroup] = useState('vegetables');
  const [q, setQ] = useState(''); const [search, setSearch] = useState('');
  const [trend, setTrend] = useState({ mode: 'groups', groups: ['rice', 'vegetables', 'pork', 'fish'], product: 'rice:nfa-rice-nfa-rice-well-milled', period: '26', proj: false });
  const sumRef = useRef(null); const trendsRef = useRef(null); const sumSelect = useRef(null);
  useEffect(() => { const t = setTimeout(() => setSearch(q), 180); return () => clearTimeout(t); }, [q]);

  const products = data?.products || [];
  const byGroup = useMemo(() => Object.fromEntries(GROUPS.map((g) => [g.id, products.filter((p) => p.groupId === g.id)])), [products]);
  const hits = useMemo(() => { const v = norm(search.trim()); return v ? products.filter((p) => norm(`${p.name} ${p.subgroup} ${groupById(p.groupId).name}`).includes(v)).slice(0, 20) : null; }, [search, products]);
  const showTrend = (pid) => { setTrend((t) => ({ ...t, mode: 'product', product: pid })); trendsRef.current?.scrollIntoView({ behavior: 'smooth' }); };
  const pickGroup = (gid) => { setGroup(gid); sumRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); sumSelect.current?.focus({ preventScroll: true }); };

  return (
    <>
      <PublicHeader home />
      <main id="main">
        <section className="hero"><div className="wrap">
          <p className="eyebrow"><Icon name="clock" />Week of {data ? fmtDate(data.weekStart, { month: 'long', day: 'numeric', year: 'numeric' }) : '...'}</p>
          <h1>Naval Public Market Agricultural Price Watch</h1>
          <p className="lead">This week's prices for rice, vegetables, meat, fish and more.</p>
          <div className="hero-search" role="search"><label htmlFor="pub-q" className="sr-only">Search commodities by name</label><Icon name="search" />
            <input id="pub-q" type="search" placeholder="Search a commodity - e.g. red onion, bangus, liempo" autoComplete="off" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') setSearch(q); if (e.key === 'Escape') { setQ(''); setSearch(''); } }} />
            <button className="btn btn-primary" onClick={() => setSearch(q)}>Search</button></div>
          <div aria-live="polite">{hits ? (hits.length ? (
            <div className="search-results card"><p className="muted small">{hits.length === 20 ? 'First 20' : hits.length} result{hits.length === 1 ? '' : 's'} for "{search.trim()}" - highest price recorded this week</p>
              <ul>{hits.map((p) => <li key={p.id}><button type="button" className="sr-item" onClick={() => showTrend(p.id)}><span><b>{productLabel(p)}</b><span className="muted small"> · {groupById(p.groupId).name}{sub(p) ? ' · ' + sub(p) : ''}</span></span><span className="sr-price"><Money v={p.price} unit={p.unit} /> <Pct v={p.change} /></span><span className="sr-go"><Icon name="chart" /><span className="sr-only">Show trend</span></span></button></li>)}</ul></div>
          ) : <div className="search-results card empty"><Icon name="search" /><p>No commodity matches "{search.trim()}". Try another spelling, e.g. "kamatis" or "tomato".</p></div>) : null}</div>
        </div></section>

        {error ? <div className="wrap section"><ErrorBox error={error} /></div> : null}

        <section className="wrap section" id="prices" aria-labelledby="groups-h">
          <div className="section-head"><h2 id="groups-h">Commodity groups</h2><p className="muted">Highest vendor price this week and average change per group.</p></div>
          <div className="gcards">{data ? data.groups.map((gs) => {
            const g = groupById(gs.id); const top = products.find((p) => p.id === gs.topProductId);
            return <button key={g.id} type="button" className="gcard" onClick={() => pickGroup(g.id)} aria-label={`${g.name}: average change ${gs.avgChange == null ? 'not available' : gs.avgChange.toFixed(1) + '%'}. Show products.`}>
              <span className={`gt-ico g-${g.id}`}><Icon name={g.icon} /></span>
              <span className="gc-body"><span className="gc-name">{g.name}</span>
                <span className="gc-sample muted small">{top ? <>{productLabel(top)}: <b><Money v={top.price} unit={top.unit} /></b></> : 'No prices yet'}</span>
                <span className="gc-meta"><Pct v={gs.avgChange} /><span className="muted small">avg · {gs.reported}/{gs.total} reported</span></span></span>
              <Sparkline points={gs.spark} /></button>;
          }) : <Loading>Loading prices...</Loading>}</div>
        </section>

        <section className="wrap section" aria-labelledby="sum-h" ref={sumRef}>
          <div className="card">
            <div className="card-head wrap-gap"><div><h2 id="sum-h">Weekly price summary</h2><p className="muted small">Highest approved vendor price, week of {data ? fmtDate(data.weekStart) : '...'}.</p></div>
              <div className="field inline"><label htmlFor="sum-group">Group</label><select id="sum-group" ref={sumSelect} value={group} onChange={(e) => setGroup(e.target.value)}>{GROUPS.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select></div></div>
            {data ? <Table caption={`Weekly price summary for ${groupById(group).name}`} empty="No products in this group." rows={byGroup[group] || []} cols={[
              { label: 'Product', render: (p) => <><b>{productLabel(p)}</b>{sub(p) ? <div className="muted small">{p.subgroup}</div> : null}</> },
              { label: 'Unit', render: (p) => p.unit },
              { label: 'Highest this week', cls: 'num', render: (p) => (p.price != null ? <b><Money v={p.price} /></b> : <span className="muted">No approved report</span>) },
              { label: 'Last week (highest)', cls: 'num', render: (p) => <Money v={p.prev} /> },
              { label: 'Change', cls: 'num', render: (p) => <Pct v={p.change} /> },
              { label: 'Vendor reports', cls: 'num', render: (p) => p.count || '-' },
            ]} /> : <Loading />}
          </div>
        </section>

        <section className="wrap section" id="trends" aria-labelledby="trend-h" ref={trendsRef}>
          {data ? <TrendCard trend={trend} setTrend={setTrend} products={products} curWeek={data.curWeek} /> : null}
        </section>

        <section className="wrap section"><Assistant products={products} /></section>

        <section className="wrap section" id="guide" aria-labelledby="guide-h">
          <div className="section-head"><h2 id="guide-h">How to use this site</h2></div>
          <ol className="guide-steps">
            <li><span className="n">1</span><div><b>Search or browse</b><p>Search for a commodity or open a group.</p></div></li>
            <li><span className="n">2</span><div><b>Read the weekly price</b><p>The highest vendor price this week and the change from last week.</p></div></li>
            <li><span className="n">3</span><div><b>Check the trend</b><p>See how prices moved over weeks or years.</p></div></li>
            <li><span className="n">4</span><div><b>Vendors</b><p>Sign in with your stall number to submit prices.</p></div></li>
          </ol>
        </section>

        <section className="wrap section two-col" id="faq">
          <div><h2>Frequently asked questions</h2>
            <div className="faq">
              <details><summary>Where do these prices come from?</summary><p>Vendors submit them each week and MASO reviews them. MASO staff also record prices during market visits.</p></details>
              <details><summary>Why is the highest price shown instead of the average?</summary><p>So buyers know the most they may pay this week.</p></details>
              <details><summary>How often are prices updated?</summary><p>Weekly. A price appears once MASO approves it.</p></details>
              <details><summary>Are the forecasts official?</summary><p>No. The dashed line is a simple trend projection.</p></details>
              <details><summary>Do I need an account?</summary><p>No. Only vendors and MASO staff sign in.</p></details>
            </div></div>
          <div id="support"><h2>Support</h2>
            <div className="card support">
              <p>Questions about prices, vendor registration or corrections? Contact MASO.</p>
              <dl className="dl">
                <dt><Icon name="map" />Office</dt><dd>Municipal Agricultural Services Office, Naval, Biliran</dd>
              </dl>
            </div></div>
        </section>
      </main>
      <PublicFooter />
    </>
  );
}

function TrendCard({ trend, setTrend, products, curWeek }) {
  const set = (patch) => setTrend((t) => ({ ...t, ...patch }));
  const from = fromWeek(curWeek, trend.period);
  const p = products.find((x) => x.id === trend.product) || products[0];
  const [pGroup, setPGroup] = useState(p?.groupId || 'rice');
  useEffect(() => { if (p) setPGroup(p.groupId); }, [p]);
  const [hist, setHist] = useState(null);
  useEffect(() => {
    if (trend.mode !== 'product' || !p) return;
    let live = true; setHist(null);
    api.get(`/public/history/${encodeURIComponent(p.id)}`).then((d) => live && setHist(d.points)).catch(() => live && setHist([]));
    return () => { live = false; };
  }, [trend.mode, p]);
  const series = useMemo(() => {
    if (trend.mode !== 'product' || !hist || !p) return null;
    const s = [{ name: productLabel(p), color: SERIES_COLORS[0], points: chartPoints(hist.filter((x) => x.week >= from)) }];
    if (trend.proj) { const pr = projection(hist, 8); if (pr.length) s.push({ name: 'Projection', color: SERIES_COLORS[1], points: chartPoints(pr), dashed: true }); }
    return s;
  }, [trend.mode, trend.proj, hist, p, from]);
  const sub = trend.mode === 'groups' ? 'Group price index, first week = 100.' : p ? `${productLabel(p)} - highest recorded vendor price per ${p.unit}, by week.` : '';
  const tabs = (mode) => ({ role: 'tab', 'aria-selected': trend.mode === mode, onClick: () => set({ mode }) });

  return (
    <div className="card">
      <div className="card-head"><div><h2 id="trend-h">Weekly price trends</h2><p className="muted small">{sub}</p></div></div>
      <div className="filters" role="group" aria-label="Trend filters">
        <div className="seg" role="tablist" aria-label="Trend view" onKeyDown={(e) => { if (['ArrowLeft', 'ArrowRight'].includes(e.key)) { const m = trend.mode === 'groups' ? 'product' : 'groups'; set({ mode: m }); e.currentTarget.querySelector(`[data-mode=${m}]`).focus(); } }}>
          <button data-mode="groups" {...tabs('groups')}>Compare groups</button><button data-mode="product" {...tabs('product')}>One product</button></div>
        {trend.mode === 'product' ? <div className="field inline"><label htmlFor="tf-group">Group</label>
          <select id="tf-group" value={pGroup} onChange={(e) => { setPGroup(e.target.value); const first = products.find((x) => x.groupId === e.target.value); if (first) set({ product: first.id }); }}>{GROUPS.map((g) => <option key={g.id} value={g.id}>{g.short}</option>)}</select>
          <label htmlFor="tf-prod">Product</label>
          <select id="tf-prod" value={p?.id} onChange={(e) => set({ product: e.target.value })}>{products.filter((x) => x.groupId === pGroup).map((x) => <option key={x.id} value={x.id}>{productLabel(x)}{sub2(x)}</option>)}</select></div> : null}
        <PeriodSelect id="tf-period" value={trend.period} onChange={(period) => set({ period })} />
        {trend.mode === 'product' ? <label className="check"><input type="checkbox" checked={trend.proj} onChange={(e) => set({ proj: e.target.checked })} /> Show projection</label> : null}
      </div>
      {trend.mode === 'groups' ? <>
        <GroupChips selected={trend.groups} onChange={(groups) => set({ groups })} />
        <GroupIndexChart groups={trend.groups} from={from} ariaLabel={sub} />
      </> : series ? <>
        <LineChart series={series} format={pesoFmt} ariaLabel={sub} />
        {trend.proj ? <p className="muted small">Dashed line: projected trend, not a forecast.</p> : null}
        <ChartTable series={series} format={pesoFmt} />
      </> : hist && !hist.length ? <Empty icon="chart">No price history for this product yet.</Empty> : <div className="chart-box"><Loading>Loading chart...</Loading></div>}
    </div>
  );
}
const sub2 = (x) => (x.subgroup && !productLabel(x).includes(x.subgroup) ? ` (${x.subgroup})` : '');
