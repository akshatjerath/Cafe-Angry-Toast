// Mode switch (General / Tab / VR Preview) and the walkthrough overlay.
// The app stays mounted underneath, so switching modes never loses state.
import { mount } from './scene.js';
import { resolve } from './quality.js';
import * as M from '../ops/model.js';
import { staffScreen } from '../ops/staff.js';
import { salesScreen } from '../ops/sales.js';
import { liveFeed } from '../ops/live.js';

const MODES = [['general', 'General'], ['tab', 'Tab'], ['vr', 'VR Preview']];
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };
let flow = null, preview = null, flat = 'general';
let setting = store.get('flow-quality') ?? 'auto';
const current = () => resolve(setting, { userAgent: navigator.userAgent, shortSide: Math.min(screen.width, screen.height, innerWidth) });
const views = new Set();

// Every 3D view goes through here so a quality change can rebuild it (disposing the old models first).
function open(host, props, fixed) {
  let api = mount(host, { ...props, quality: fixed ?? current() });
  const handle = {
    update(next) { props = next; api.update(next); },
    rebuild(quality) { api.dispose(); api = mount(host, { ...props, quality: quality ?? current() }); },
    get profile() { return api.profile; },
    wake: () => api.wake(), move: (f, s) => api.move(f, s), reset: () => api.reset(), goTo: id => api.goTo(id), enterVR: done => api.enterVR(done),
    dispose() { api.dispose(); views.delete(handle); },
  };
  views.add(handle);
  return handle;
}

// Same grouping the dashboard uses: operational guests only, nothing invented.
export function agentsFrom(data) {
  return data.guests.map(g => {
    const order = data.orders.find(o => o.guest === g.id);
    return { id: g.id, size: g.size, type: g.type, table: g.table, state: g.table ? 'Dining' : order?.status === 'Ready' ? 'Collecting an order' : g.type === 'Dine-in' ? 'Waiting for a seat' : 'Waiting to order' };
  });
}

const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };

const bar = el('nav', { className: 'mode-switch' });
bar.setAttribute('aria-label', 'Display mode');
for (const [id, name] of MODES) bar.append(el('button', { type: 'button', textContent: name, onclick: () => setMode(id), id: `mode-${id}` }));

const detail = el('select', { id: 'detail-level', onchange: () => {
  setting = detail.value; store.set('flow-quality', setting);
  for (const v of views) v.rebuild();
} });
detail.setAttribute('aria-label', '3D detail level');
for (const [value, name] of [['auto', 'Auto'], ['low', 'Low'], ['standard', 'Standard'], ['high', 'High']]) detail.append(el('option', { value, textContent: name }));
detail.value = setting;
bar.append(detail);

function setMode(mode) {
  if (mode !== 'vr') { flat = mode; store.set('flow-display', mode); closePreview(); }
  document.documentElement.dataset.mode = flat;
  for (const [id] of MODES) document.getElementById(`mode-${id}`).setAttribute('aria-pressed', String(id === mode));
  if (mode === 'vr') openPreview();
  dispatchEvent(new Event('resize'));
}

function view() {
  const real = flow.data.layouts?.find(l => l.id === 'original') ?? flow.data.active; // not a rearrangement being tried out
  return { layout: real, agents: agentsFrom(flow.data).filter(a => !a.table || real.pieces.some(p => p.id === a.table)), display: { people: true }, walk: true };
}

function openPreview() {
  if (preview || !flow) return;
  const stage = el('div', { className: 'vr-stage' });
  const note = el('p', { className: 'vr-note', textContent: 'Touch walkthrough (not VR). Drag to look, hold arrows or W A S D to walk.' });
  const vr = el('button', { type: 'button', textContent: 'Enter VR', disabled: true, id: 'enter-vr' });
  const why = el('span', { className: 'vr-why', textContent: 'Checking headset support…' });
  const reset = el('button', { type: 'button', textContent: 'Reset position', onclick: () => preview.scene.reset() });
  const exit = el('button', { type: 'button', textContent: 'Exit preview', onclick: () => setMode(flat) });
  const pad = el('div', { className: 'vr-pad' });
  const jumps = el('div', { className: 'vr-jumps' }, ...[['A', 'Outside'], ['B', 'Door'], ['C', 'Till'], ['D', 'Bench']].map(([id, name]) =>
    el('button', { type: 'button', textContent: `${id} ${name}`, onclick: () => preview.scene.goTo(id) })));
  jumps.setAttribute('aria-label', 'Jump to a spot');
  const keys = new Set();
  const drive = () => preview?.scene.move((keys.has('w') ? 1 : 0) - (keys.has('s') ? 1 : 0), (keys.has('d') ? 1 : 0) - (keys.has('a') ? 1 : 0));
  for (const [k, glyph, name] of [['w', '▲', 'Forward'], ['a', '◀', 'Step left'], ['s', '▼', 'Back'], ['d', '▶', 'Step right']]) {
    const b = el('button', { type: 'button', textContent: glyph, className: `pad-${k}` });
    b.setAttribute('aria-label', name);
    b.onpointerdown = e => { b.setPointerCapture(e.pointerId); keys.add(k); drive(); };
    b.onpointerup = b.onpointercancel = b.onlostpointercapture = () => { keys.delete(k); drive(); };
    pad.append(b);
  }
  const arrows = { arrowup: 'w', arrowdown: 's', arrowleft: 'a', arrowright: 'd' };
  const key = on => e => {
    const k = arrows[e.key.toLowerCase()] ?? e.key.toLowerCase();
    if (e.key === 'Escape' && on) return setMode(flat);
    if ('wasd'.includes(k) && k.length === 1) { on ? keys.add(k) : keys.delete(k); drive(); e.preventDefault(); }
  };
  const onDown = key(true), onUp = key(false), blur = () => { keys.clear(); drive(); };
  addEventListener('keydown', onDown); addEventListener('keyup', onUp); addEventListener('blur', blur);
  const root = el('section', { className: 'vr-preview' }, stage, el('div', { className: 'vr-controls' }, vr, why, reset, exit), jumps, note, pad);
  root.setAttribute('aria-label', 'VR preview');
  document.body.append(root);
  document.documentElement.classList.add('previewing');
  let scene;
  try { scene = open(stage, view()); }
  catch (err) { console.warn(err); stage.append(el('p', { className: 'vr-error', textContent: '3D is not available in this browser. The dashboard still works.' })); scene = { move() {}, reset() {}, update() {}, dispose() {} }; }
  preview = { root, scene, off: () => { removeEventListener('keydown', onDown); removeEventListener('keyup', onUp); removeEventListener('blur', blur); } };

  (navigator.xr?.isSessionSupported('immersive-vr') ?? Promise.resolve(false)).catch(() => false).then(ok => {
    vr.disabled = !ok;
    why.textContent = ok ? 'Headset: left stick glides, right stick turns, A/X next spot, trigger teleports, B/Y exits.'
      : !isSecureContext ? 'Immersive VR needs HTTPS.' : 'Immersive VR is not supported on this device. Use the walkthrough.';
  });
  vr.onclick = () => {
    if (setting !== 'high' && preview.scene.profile !== 'low') preview.scene.rebuild('low'); // headsets start on the light assets unless High is picked
    preview.scene.enterVR().catch(err => { why.textContent = `Could not start VR: ${err.message}`; });
  };
}

function closePreview() {
  if (!preview) return;
  preview.off(); preview.scene.dispose(); preview.root.remove(); preview = null;
  document.documentElement.classList.remove('previewing');
  for (const v of views) v.wake(); // the dashboard view was paused behind the preview
}

// ---- one queue of actions into the app's own reducer ----
const seen = new Set();
let printed = 0;
const stamps = new Map(); // order id -> real time it was placed in this browser
let known = null;
const listeners = new Set();
let published = () => {}, chain = Promise.resolve();
const channel = 'BroadcastChannel' in window ? new BroadcastChannel(M.CHANNEL) : null;

// Runs one app action and resolves once the app has published the new state (it refuses by publishing nothing).
function dispatch(type, args = {}) {
  const job = chain.then(() => new Promise((resolve, reject) => {
    const before = flow.data;
    const timer = setTimeout(() => { published = () => {}; reject(new Error(`Not possible right now: ${type}. Check the queue and table.`)); }, 1500);
    published = data => { if (data === before) return; clearTimeout(timer); published = () => {}; resolve(data); };
    window.CafeShell.pause?.(); // staff are now driving: stop the demo day moving guests by itself
    window.CafeShell.act(type, args);
  }));
  chain = job.catch(() => {});
  return job;
}
async function checkIn(type, size) {
  const known = new Set(flow.data.guests.map(g => g.id));
  const parts = M.split(size), party = parts.length > 1 ? crypto.randomUUID() : undefined;
  let data;
  for (const part of parts) data = await dispatch('Customer arrived', { type, size: part, party });
  const id = data.guests.find(g => !known.has(g.id)).id;
  if (type === 'Dine-in') await autoSeat();
  return id;
}
// One tap: after anything that changes tables or the queue, the next group that fits is seated by itself.
const passed = new Map();
async function autoSeat(skip) {
  for (let p; (p = M.nextToSeat(flow.data, passed, skip)); ) {
    const queue = M.waiting(flow.data);
    for (const earlier of queue.slice(0, queue.findIndex(w => w.id === p.id))) passed.set(earlier.id, (passed.get(earlier.id) ?? 0) + 1);
    await seat(p.id);
  }
}
// whole-party actions
async function seat(guestId, first) {
  const moves = M.seating(flow.data, M.partyOf(flow.data, guestId), first);
  if (!moves) throw new Error('Not enough free tables for this group.');
  for (const m of moves) await dispatch('Customer seated', m);
}
// table freed, or a waiting group gave up
async function leave(guestId) {
  for (const id of M.partyOf(flow.data, guestId)?.ids ?? []) await dispatch('Customer left', { guest: id });
  await autoSeat();
}
async function didntCome(guestId) {
  for (const part of M.partyOf(flow.data, guestId)?.parts.filter(g => g.table) ?? []) await dispatch('Unseat', { guest: part.id });
  await autoSeat(guestId);
}
// dine-in and delivery: done means handed over. Takeaway: done means ready, then collected.
async function orderDone(orderId) {
  let order = flow.data.orders.find(o => o.id === orderId);
  if (!order) throw new Error('That ticket is gone.');
  if (order.status === 'Preparing') {
    await dispatch('Order ready', { order: orderId });
    if (order.type === 'Takeaway') return;
  }
  await dispatch('Order collected', { order: orderId });
}
async function toTakeaway(guestId) {
  if (!M.ticket(flow.data, guestId)?.canSwitch) throw new Error(`Takeaway switch opens only with ${M.SWITCH_AFTER} or more groups ahead.`);
  for (const id of M.partyOf(flow.data, guestId).ids) await dispatch('Switch to takeaway', { guest: id });
}

// Guest pages in this browser. New check-ins go to the staff tab used last; after that a ticket stays with its tab.
const sid = Math.random().toString(36).slice(2);
let frontDesk = false, claims = 0;
function claim() {
  const mine = ++claims; // taking it again from ourselves rejects the older request: that one must not switch us off
  navigator.locks?.request('angry-toast-staff', { steal: true }, () => { frontDesk = true; return new Promise(() => {}); })
    .catch(() => { if (mine === claims) frontDesk = false; });
}
// say on screen that something arrived from a guest page
function announce(guestId) {
  const t = M.ticket(flow.data, guestId);
  if (!t) return;
  const last = t.orders.at(-1);
  const note = el('p', { className: 'guest-toast', textContent: last ? `Guest ${t.code}: order #${last.number}, ${last.items}` : `Guest ${t.code} joined the queue` });
  note.setAttribute('role', 'status');
  document.querySelector('.guest-toast')?.remove();
  document.body.append(note);
  setTimeout(() => note.remove(), 6000);
}
async function answer({ data: m }) {
  if (m.kind !== 'request' || !flow || (m.to ? m.to !== sid : !frontDesk)) return;
  const reply = extra => channel.postMessage({ kind: 'reply', from: sid, rid: m.rid, ticket: M.ticket(flow.data, extra.id ?? m.ticket), ...extra });
  try {
    if (m.op === 'checkin') {
      if (!['Dine-in', 'Takeaway'].includes(m.type) || !Number.isInteger(m.size) || m.size < 1 || m.size > M.MAX_PARTY) throw new Error(`Choose dine-in or takeaway, for 1 to ${M.MAX_PARTY} people.`);
      const id = await checkIn(m.type, m.size);
      if (m.type === 'Takeaway' && M.validOrder(m.items)) await dispatch('New order', { guest: id, channel: 'Guest page', items: m.items });
      announce(id);
      reply({ id });
    } else if (m.op === 'order') {
      if (!M.validOrder(m.items) || !flow.data.guests.some(g => g.id === m.ticket)) throw new Error('That ticket is no longer open.');
      await dispatch('New order', { guest: m.ticket, channel: 'Guest page', items: m.items });
      announce(m.ticket);
      reply({});
    } else if (m.op === 'cancel') {
      await leave(m.ticket);
      reply({});
    } else if (m.op === 'collected') {
      const party = M.partyOf(flow.data, m.ticket);
      if (party?.type !== 'Takeaway') throw new Error('Only a takeaway order can be collected here.');
      for (const order of M.ordersFor(flow.data, party).filter(o => o.status === 'Ready')) await orderDone(order.id);
      reply({});
    } else if (m.op === 'switch') {
      await toTakeaway(m.ticket);
      reply({});
    } else reply({});
  } catch (e) { reply({ error: e.message }); }
}
if (channel) {
  channel.onmessage = answer;
  claim();
  addEventListener('focus', claim);
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && claim());
}

window.CafeShell = {
  mount: open,
  orders: {},
  agentsFrom,
  dispatch,
  checkIn,
  seat,
  leave,
  didntCome,
  orderDone,
  autoSeat,
  passed,
  toTakeaway,
  staff: host => staffScreen(host, window.CafeShell),
  sales: host => salesScreen(host, window.CafeShell),
  stamps,
  wake() { for (const v of views) v.wake(); },
  get feed() { return (this._feed ??= liveFeed(this)); },
  subscribe: fn => { listeners.add(fn); return () => listeners.delete(fn); },
  get data() { return flow?.data; },
  // called by the app on every state change
  publish(data) {
    if (known) for (const o of data.orders) if (!known.has(o.id)) stamps.set(o.id, Date.now());
    known = new Set(data.orders.map(o => o.id));
    const first = !flow;
    flow = { data };
    const real = M.openOrders(data);
    // a newly printed ticket keeps the till busy for a few seconds (app timestamps are simulated, so use our own clock)
    const ids = real.filter(o => o.status === 'Preparing').map(o => o.id);
    if (ids.some(id => !seen.has(id))) printed = Date.now();
    for (const id of ids) seen.add(id);
    this.orders = { preparing: ids.length > 0, ready: real.some(o => o.status === 'Ready'), get fresh() { return Date.now() - printed < 4000; } };
    published(data);
    for (const fn of listeners) fn(data);
    channel?.postMessage({ kind: 'changed' });
    for (const v of views) v.wake();
    if (preview) preview.scene.update(view());
    if (first) {
      document.body.append(bar);
      const asked = new URLSearchParams(location.search).get('mode') ?? store.get('flow-display');
      const tablet = matchMedia('(pointer:coarse)').matches && Math.min(innerWidth, innerHeight) >= 700;
      setMode(MODES.some(([id]) => id === asked) ? asked : tablet ? 'tab' : 'general');
    }
  },
};
