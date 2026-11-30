// Sales: either simulated from the orders placed in this app (menu prices), or recorded rows the manager imports.
// The two are never mixed, and the screen always says which one it is showing.
import { openOrders, itemOf, priceOf, lines } from './model.js';
import { rushRecords, istNow, level, isOpen, hhmm } from './rush.js';
const KEY = 'angry-toast-sales';
const TYPES = ['Dine-in', 'Takeaway', 'Delivery'];
export const TEMPLATE = 'time,order,type,amount,status,items\nYYYY-MM-DD HH:MM,101,Dine-in,0.00,paid,Item name x1; Other item x2\n';

// one CSV line into fields, with "quoted, fields"
const fields = line => line.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/) // commas outside quotes
  .map(f => f.trim()).map(f => (f.startsWith('"') && f.endsWith('"') ? f.slice(1, -1).replaceAll('""', '"') : f));

// All rows must be valid, or nothing is imported: a half-read file would give wrong totals.
export function parse(text) {
  const lines = text.replace(/^﻿/, '').split(/\r?\n/).filter(l => l.trim());
  const head = fields(lines.shift() ?? '').map(h => h.toLowerCase());
  const missing = ['time', 'order', 'type', 'amount', 'status'].filter(h => !head.includes(h));
  if (missing.length) throw new Error(`Missing column: ${missing.join(', ')}.`);
  if (!lines.length) throw new Error('The file has no transactions.');
  const seen = new Set();
  return lines.map((line, i) => {
    const f = fields(line), get = h => f[head.indexOf(h)] ?? '';
    const bad = what => { throw new Error(`Row ${i + 2}: ${what}.`); };
    const time = get('time').match(/^(\d{4}-\d{2}-\d{2})[ T]([01]\d|2[0-3]):[0-5]\d/) ?? bad('time must look like 2026-11-30 09:15');
    const type = TYPES.find(t => t.toLowerCase() === get('type').toLowerCase()) ?? bad(`type must be ${TYPES.join(', ')}`);
    const amount = /^\d+(\.\d{1,2})?$/.test(get('amount')) ? Math.round(Number(get('amount')) * 100) : bad('amount must be a number such as 250 or 250.50');
    const status = ['paid', 'refunded'].find(s => s === get('status').toLowerCase()) ?? bad('status must be paid or refunded');
    const order = get('order') || bad('order number is empty');
    if (seen.has(order + time[1])) bad(`order ${order} appears twice on ${time[1]}`);
    seen.add(order + time[1]);
    const items = get('items').split(';').map(s => s.trim()).filter(Boolean).map(s => { const m = s.match(/^(.*?)\s*[x×]\s*(\d+)$/i); return m ? [m[1], Number(m[2])] : [s, 1]; });
    return { day: time[1], hour: Number(time[2]), order, type, paise: amount, status, items };
  });
}

// Money is kept in paise. gross = every sale rung up, including ones later refunded.
export function summarize(records, day) {
  const rows = records.filter(r => r.day === day);
  if (!rows.length) return null;
  const sum = list => list.reduce((n, r) => n + r.paise, 0);
  const paid = rows.filter(r => r.status === 'paid'), refunded = rows.filter(r => r.status === 'refunded');
  const sold = new Map(), hours = new Map();
  for (const r of paid) {
    for (const [name, n] of r.items) sold.set(name, (sold.get(name) ?? 0) + n);
    hours.set(r.hour, (hours.get(r.hour) ?? 0) + r.paise);
  }
  return {
    gross: sum(rows), orders: paid.length, average: paid.length ? Math.round(sum(paid) / paid.length) : null, refunds: sum(refunded), refundCount: refunded.length,
    split: TYPES.map(type => ({ type, paise: sum(paid.filter(r => r.type === type)), orders: paid.filter(r => r.type === type).length })),
    items: [...sold].sort((a, b) => b[1] - a[1]).slice(0, 5),
    hours: [...hours].sort((a, b) => a[0] - b[0]),
  };
}

// Orders placed here, treated as paid at menu price. Orders without a priced item are counted apart, not guessed.
// `stamps` holds the real time each order was placed here; scripted demo-day orders have none and are skipped.
export function fromOrders(data, stamps) {
  const records = [];
  let unpriced = 0;
  for (const o of openOrders(data)) {
    const at = stamps ? stamps.get(o.id) : o.at;
    if (!at) continue;
    const item = itemOf(o), price = priceOf(item);
    if (!price) { unpriced++; continue; }
    const { day, hour } = istNow(at); // the trading day, so 00:30 counts with the evening before
    records.push({ day, hour, order: String(o.number), type: o.type, paise: price * 100, status: 'paid', items: lines(item) });
  }
  return { records, unpriced };
}

const esc = v => String(v ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const money = p => (p == null ? '–' : `₹${(p / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`);
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };

export function salesScreen(host, shell) {
  let book = load(), day = null, error = '', note = '', source = 'sim';
  const draw = () => {
    const live = source === 'sim', placed = fromOrders(shell.data, shell.stamps).records, now = istNow();
    const shown = day ?? (live ? now.day : book?.records.map(r => r.day).sort().at(-1) ?? now.day);
    const records = live ? [...rushRecords(shown), ...placed.filter(r => r.day === shown)] : book?.records ?? [];
    const mine = placed.filter(r => r.day === shown).length;
    const s = summarize(records, shown);
    const bar = (value, max) => `<span class="bar" style="width:${max ? Math.round((value / max) * 100) : 0}%"></span>`;
    const card = (label, value, hint) => `<div class="card figure"><span>${label}</span><b>${value}</b><small>${hint}</small></div>`;
    const peak = s ? Math.max(...s.hours.map(h => h[1]), 0) : 0;
    host.innerHTML = `<div class="section-intro"><div><h1>Sales</h1><p>${live ? 'A made-up rush on today\'s clock, plus orders placed here. Not real takings.' : 'Only what is in your file.'}</p></div></div>
      <section class="card source"><label>Showing <select data-source><option value="sim"${live ? ' selected' : ''}>Simulated orders</option><option value="file"${live ? '' : ' selected'}>Imported records</option></select></label>
        <label>Day <input type="date" data-day value="${esc(shown)}"></label>
        <p>${live ? `<b class="tag">Simulated</b> ${shown === now.day ? `${isOpen(now.hour) ? `Right now: ${level(now.day, now.hour).toLowerCase()}` : 'Closed now. This is the last day that traded'}, ${hhmm(now.hour, now.minute)}. ` : ''}${s?.orders ?? 0} order${s?.orders === 1 ? '' : 's'}${mine ? `, ${mine} placed here` : ''}.`
    : book ? `Source: imported file <b>${esc(book.file)}</b> · ${book.records.length} records · last updated ${esc(book.at)}` : 'No file imported. No POS link exists.'}</p>
        ${live ? '' : `<label class="import">Import CSV<input type="file" accept=".csv,text/csv" data-file></label>
        <a download="sales-template.csv" href="data:text/csv;charset=utf-8,${encodeURIComponent(TEMPLATE)}">Download template</a>
        ${book ? '<button type="button" data-clear>Remove imported sales</button>' : ''}`}</section>
      ${error ? `<p class="err" role="alert">${esc(error)} Nothing was imported.</p>` : ''}${note ? `<p class="sim" role="status">${esc(note)}</p>` : ''}
      ${s ? '' : `<p class="sim" role="status">${live ? (shown === now.day ? 'Just opened. No orders yet.' : 'Nothing to show for that day.') : `No recorded transactions for ${esc(shown)}.`}</p>`}
      <div class="figures">${card('Gross sales', money(s?.gross), 'before refunds')}${card('Paid orders', s ? s.orders : '–', 'not refunded')}${card('Average bill', money(s?.average), 'per paid order')}${card('Refunds', money(s?.refunds), s ? `${s.refundCount} order${s.refundCount === 1 ? '' : 's'}` : 'refunded orders')}</div>
      <section class="card"><h2>By order type <small>paid sales</small></h2><div class="figures three">${['Dine-in', 'Takeaway', 'Delivery'].map((type, i) => card(type, money(s?.split[i].paise), s ? `${s.split[i].orders} paid` : 'no records')).join('')}</div></section>
      <div class="queues two"><section class="card"><h2>Top items <small>quantity sold</small></h2>${s?.items.length ? `<ol>${s.items.map(([name, n]) => `<li class="line"><span>${esc(name)}</span><b>${n}</b></li>`).join('')}</ol>` : '<p class="muted">No items yet.</p>'}</section>
        <section class="card"><h2>Sales by hour <small>paid sales</small></h2>${s?.hours.length ? `<ul>${s.hours.map(([h, p]) => `<li class="hour"><span>${hhmm(h)}</span><div>${bar(p, peak)}</div><b>${money(p)}</b></li>`).join('')}</ul>` : '<p class="muted">No sales yet.</p>'}</section></div>
      <p class="muted">${live ? 'Busy hours follow Google Maps popular times; order counts are our estimate.' : 'Imported records stay in this browser.'}</p>`;
  };
  const change = async e => {
    if (e.target.matches('[data-source]')) { source = e.target.value; day = null; error = note = ''; return draw(); }
    if (e.target.matches('[data-day]')) { day = e.target.value || null; error = note = ''; return draw(); }
    const file = e.target.matches('[data-file]') && e.target.files[0];
    if (!file) return;
    error = note = '';
    try {
      const records = parse(await file.text());
      book = { file: file.name, at: new Date().toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' }) + ' IST', records };
      day = records.map(r => r.day).sort().at(-1);
      try { localStorage.setItem(KEY, JSON.stringify(book)); } catch { note = 'Could not save in this browser: the import lasts until you leave this page.'; }
    } catch (err) { error = err.message; }
    draw();
  };
  const click = e => {
    if (!e.target.closest('[data-clear]') || !confirm('Remove the imported sales records from this browser?')) return;
    try { localStorage.removeItem(KEY); } catch { /* private mode */ }
    book = null; error = note = ''; draw();
  };
  host.className = 'staff-flow sales';
  host.addEventListener('change', change); host.addEventListener('click', click);
  draw();
  const unsubscribe = shell.subscribe(() => { if (source === 'sim') draw(); });
  const tick = setInterval(() => { if (source === 'sim') draw(); }, 60000);
  const stop = () => { unsubscribe(); clearInterval(tick); };
  return () => { stop(); host.removeEventListener('change', change); host.removeEventListener('click', click); host.innerHTML = ''; };
}
