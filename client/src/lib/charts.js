const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const NS = 'http://www.w3.org/2000/svg';
const observers = new WeakMap();

function niceTicks(min, max, count = 5) {
  if (min === max) { min -= 1; max += 1; }
  const span = max - min; const step0 = span / count; const mag = 10 ** Math.floor(Math.log10(step0));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => span / s <= count) || mag * 10;
  const lo = Math.floor(min / step) * step; const hi = Math.ceil(max / step) * step;
  const out = []; for (let v = lo; v <= hi + step / 2; v += step) out.push(+v.toFixed(6));
  return out;
}

function monthTicks(t0, t1, width) {
  const months = (new Date(t1).getFullYear() - new Date(t0).getFullYear()) * 12 + new Date(t1).getMonth() - new Date(t0).getMonth();
  const maxTicks = Math.max(2, Math.floor(width / 70));
  const out = [];
  if (months <= 2) {
    const step = Math.ceil(((t1 - t0) / 604800000) / maxTicks) || 1;
    for (let t = t0, i = 0; t <= t1; t += 604800000, i++) if (i % step === 0) out.push({ t, label: new Date(t).toLocaleDateString('en-PH', { month: 'short', day: 'numeric' }) });
    return out;
  }
  const stepM = [1, 2, 3, 6, 12].find((s) => months / s <= maxTicks) || 12;
  const d = new Date(t0); d.setDate(1); d.setMonth(d.getMonth() + 1);
  while (d.getTime() <= t1) {
    if (d.getMonth() % stepM === 0 || stepM === 1) out.push({ t: d.getTime(), label: stepM >= 12 || d.getMonth() === 0 ? String(d.getFullYear()) : d.toLocaleDateString('en-PH', { month: 'short' }) + (months > 14 ? " '" + String(d.getFullYear()).slice(2) : '') });
    d.setMonth(d.getMonth() + 1);
  }
  return out;
}

export function lineChart(el, { series, height = 280, format = (v) => v.toFixed(2), ariaLabel = 'Line chart', yTitle = '' }) {
  const draw = () => {
    const width = Math.max(280, el.clientWidth || 600);
    el.innerHTML = '';
    el.classList.add('chart');
    const all = series.flatMap((s) => s.points);
    if (!all.length) { el.innerHTML = '<div class="empty">No price data for this selection.</div>'; return; }
    const direct = width >= 640 && series.length <= 4;
    const m = { l: 58, r: direct ? 112 : 16, t: 14, b: 30 };
    const W = width - m.l - m.r, H = height - m.t - m.b;
    const t0 = Math.min(...all.map((p) => +p.date)), t1 = Math.max(...all.map((p) => +p.date));
    const vals = all.map((p) => p.price);
    const yt = niceTicks(Math.min(...vals) * 0.98, Math.max(...vals) * 1.02, 5);
    const y0 = yt[0], y1 = yt[yt.length - 1];
    const X = (t) => m.l + (t1 === t0 ? W / 2 : ((t - t0) / (t1 - t0)) * W);
    const Y = (v) => m.t + H - ((v - y0) / (y1 - y0)) * H;

    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${width} ${height}`); svg.setAttribute('width', width); svg.setAttribute('height', height);
    svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', ariaLabel);
    let s = '';
    yt.forEach((v) => { s += `<line class="grid" x1="${m.l}" x2="${m.l + W}" y1="${Y(v)}" y2="${Y(v)}"/><text class="axis" x="${m.l - 8}" y="${Y(v) + 4}" text-anchor="end">${esc(format(v))}</text>`; });
    monthTicks(t0, t1, W).forEach(({ t, label }) => { s += `<text class="axis" x="${X(t)}" y="${height - 8}" text-anchor="middle">${esc(label)}</text>`; });
    s += `<line class="baseline" x1="${m.l}" x2="${m.l + W}" y1="${m.t + H}" y2="${m.t + H}"/>`;
    const ends = [];
    series.forEach((se) => {
      if (!se.points.length) return;
      const d = se.points.map((p, i) => `${i ? 'L' : 'M'}${X(+p.date).toFixed(1)},${Y(p.price).toFixed(1)}`).join('');
      s += `<path d="${d}" fill="none" style="stroke:${se.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" ${se.dashed ? 'stroke-dasharray="5 4"' : ''}/>`;
      const last = se.points[se.points.length - 1];
      if (!se.dashed) { s += `<circle cx="${X(+last.date)}" cy="${Y(last.price)}" r="4" style="fill:${se.color};stroke:var(--surface)" stroke-width="2"/>`; ends.push({ y: Y(last.price), name: se.name, color: se.color }); }
    });
    if (direct) {
      ends.sort((a, b) => a.y - b.y);
      for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 14) ends[i].y = ends[i - 1].y + 14;
      ends.forEach((e) => { const n = e.name.length > 15 ? e.name.slice(0, 14) + '...' : e.name; s += `<text class="dlabel" x="${m.l + W + 8}" y="${e.y + 4}">${esc(n)}</text>`; });
    }
    s += `<line class="xhair" x1="0" x2="0" y1="${m.t}" y2="${m.t + H}" visibility="hidden"/><g class="hdots"></g>`;
    s += `<rect class="hit" x="${m.l}" y="${m.t}" width="${W}" height="${H}" fill="transparent" tabindex="0" aria-label="Chart data. Use left and right arrow keys to read values."/>`;
    svg.innerHTML = s;
    el.appendChild(svg);

    if (series.length >= 2) {
      const lg = document.createElement('div'); lg.className = 'legend';
      lg.innerHTML = series.map((se) => `<span class="lg-item"><i style="background:${se.color}" class="${se.dashed ? 'dashed' : ''}"></i>${esc(se.name)}</span>`).join('');
      el.appendChild(lg);
    }
    const tip = document.createElement('div'); tip.className = 'tip'; tip.hidden = true; el.appendChild(tip);
    const xs = [...new Set(all.map((p) => +p.date))].sort((a, b) => a - b);
    const hit = svg.querySelector('.hit'), xh = svg.querySelector('.xhair'), dots = svg.querySelector('.hdots');
    let idx = xs.length - 1;
    const show = (i) => {
      idx = Math.max(0, Math.min(xs.length - 1, i)); const t = xs[idx];
      xh.setAttribute('x1', X(t)); xh.setAttribute('x2', X(t)); xh.setAttribute('visibility', 'visible');
      let rows = '', dh = '';
      series.forEach((se) => { const p = se.points.find((q) => +q.date === t); if (!p) return; dh += `<circle cx="${X(t)}" cy="${Y(p.price)}" r="4.5" style="fill:${se.color};stroke:var(--surface)" stroke-width="2"/>`; rows += `<div class="tip-row"><i style="background:${se.color}"></i><span>${esc(se.name)}</span><b>${esc(format(p.price))}</b></div>`; });
      dots.innerHTML = dh;
      tip.innerHTML = `<div class="tip-h">Week of ${new Date(t).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' })}</div>${rows}`;
      tip.hidden = false;
      const left = X(t) + 12 + 200 > width ? X(t) - 212 : X(t) + 12;
      tip.style.left = Math.max(0, left) + 'px'; tip.style.top = m.t + 'px';
    };
    const hide = () => { xh.setAttribute('visibility', 'hidden'); dots.innerHTML = ''; tip.hidden = true; };
    hit.addEventListener('mousemove', (e) => {
      const r = svg.getBoundingClientRect(); const px = (e.clientX - r.left) * (width / r.width);
      const t = t0 + ((px - m.l) / W) * (t1 - t0);
      let best = 0; xs.forEach((x, i) => { if (Math.abs(x - t) < Math.abs(xs[best] - t)) best = i; }); show(best);
    });
    hit.addEventListener('mouseleave', hide);
    hit.addEventListener('focus', () => show(idx));
    hit.addEventListener('blur', hide);
    hit.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') { e.preventDefault(); show(idx - 1); } if (e.key === 'ArrowRight') { e.preventDefault(); show(idx + 1); } if (e.key === 'Home') show(0); if (e.key === 'End') show(xs.length - 1); });
  };
  draw();
  observe(el, draw);
}

export function divergingBars(el, rows, { format = (v) => (v > 0 ? '+' : '') + v.toFixed(1) + '%', ariaLabel = 'Bar chart' } = {}) {
  const draw = () => {
    const width = Math.max(280, el.clientWidth || 500);
    el.innerHTML = ''; el.classList.add('chart');
    if (!rows.length) { el.innerHTML = '<div class="empty">No data.</div>'; return; }
    const lw = width < 420 ? 92 : 132, vw = 56, bh = 18, gap = 10;
    const W = width - lw - vw * 2; const H = rows.length * (bh + gap);
    const max = Math.max(1, ...rows.map((r) => Math.abs(r.value ?? 0)));
    const zero = lw + vw + W / 2;
    const sc = (v) => (v / max) * (W / 2);
    let s = `<line class="baseline" x1="${zero}" x2="${zero}" y1="0" y2="${H}"/>`;
    rows.forEach((r, i) => {
      const y = i * (bh + gap); const v = r.value ?? 0; const w = Math.abs(sc(v));
      const x = v >= 0 ? zero : zero - w;
      const col = v > 0.05 ? 'var(--up)' : v < -0.05 ? 'var(--down)' : 'var(--muted-mark)';
      s += `<g class="bar-row" tabindex="0" role="listitem" aria-label="${esc(r.label)}: ${esc(r.value == null ? 'no data' : format(v))}">
        <title>${esc(r.label)}: ${esc(r.value == null ? 'no data' : format(v))}</title>
        <rect class="bar-hit" x="0" y="${y - gap / 2}" width="${width}" height="${bh + gap}" fill="transparent"/>
        <text class="axis lbl" x="${lw - 6}" y="${y + bh / 2 + 4}" text-anchor="end">${esc(r.label.length > (lw < 100 ? 12 : 18) ? r.label.slice(0, lw < 100 ? 11 : 17) + '...' : r.label)}</text>
        <rect x="${x}" y="${y}" width="${Math.max(w, 1.5)}" height="${bh}" rx="3" style="fill:${col}"/>
        <text class="val" x="${v >= 0 ? zero + w + 6 : zero - w - 6}" y="${y + bh / 2 + 4}" text-anchor="${v >= 0 ? 'start' : 'end'}">${esc(r.value == null ? '-' : format(v))}</text></g>`;
    });
    el.innerHTML = `<svg viewBox="0 0 ${width} ${H}" width="${width}" height="${H}" role="list" aria-label="${esc(ariaLabel)}">${s}</svg>
      <div class="legend"><span class="lg-item"><i style="background:var(--up)"></i>Price increase</span><span class="lg-item"><i style="background:var(--down)"></i>Price decrease</span></div>`;
  };
  draw(); observe(el, draw);
}

export function unobserve(el) { observers.get(el)?.disconnect(); observers.delete(el); }

function observe(el, draw) {
  observers.get(el)?.disconnect();
  let w = el.clientWidth;
  const ro = new ResizeObserver(() => { if (Math.abs(el.clientWidth - w) > 8) { w = el.clientWidth; draw(); } });
  ro.observe(el); observers.set(el, ro);
}

export const SERIES_COLORS = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)'];
