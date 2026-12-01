// Staff screen: café twin, three queues, paper-style order tickets and the guest QR code.
// Every button calls the app's own reducer through shell.act, so dashboard, tickets and 3D share one state.
import qrcode from 'qrcode-generator';
import * as M from './model.js';
import { picker, tap, newCart, cartText } from './picker.js';

const esc = v => String(v ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const time = t => (t ? new Date(t).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' }) : '–');
const people = n => `${n} guest${n > 1 ? 's' : ''}`;
// whole-party buttons: data-party names a shell method
const partyButton = (label, method, args) => `<button type="button" data-party="${method}" data-args="${esc(JSON.stringify(args))}">${esc(label)}</button>`;

// Tables are the whole job: tap "Table free" and the next group that fits is seated by itself.
function tablesCard(data, passed) {
  const open = M.openOrders(data), count = s => open.filter(o => o.status === s).length, held = M.heldFor(data, passed);
  return `<section class="card now" aria-label="Tables"><p class="muted">${M.waiting(data).length} waiting · ${count('Preparing')} preparing · ${count('Ready')} ready · ${M.freeTables(data).length} tables free</p>
    <ul class="tables">${M.tableState(data).map(t => `<li data-table="${t.id}"><b>${esc(t.name)}</b>
      <span class="muted">${t.party ? `${M.code(t.party)} · ${people(t.party.size)} · ${t.status}` : 'Free'}</span>
      ${t.party ? partyButton(t.party.parts.length > 1 ? `Free ${t.party.parts.length} tables` : 'Table free', 'leave', [t.party.id]) + partyButton("Didn't come", 'didntCome', [t.party.id]) : ''}</li>`).join('')}</ul>
    <p class="jump"><a href="#new-order" data-jump>New order</a><a href="#room-qr" data-jump>QR code and room</a></p>
    ${held ? `<p class="held">Keeping free tables for ${M.code(held)} (${people(held.size)}).</p>` : ''}</section>`;
}

function receipt(data, o) {
  // one word per real step: takeaway is made ready, then handed over; dine-in is served; delivery is handed over
  const done = o.status === 'Preparing' ? partyButton(o.type === 'Takeaway' ? 'Ready' : o.type === 'Delivery' ? 'Handed over' : 'Served', 'orderDone', [o.id])
    : o.status === 'Ready' ? partyButton('Handed over', 'orderDone', [o.id]) : '';
  return `<li class="receipt ${o.status.toLowerCase()}">
    <header><b>#${esc(o.number)}</b><span>${esc(M.channelOf(o))}</span></header>
    <p>${esc(M.itemOf(o))}</p>
    <dl><dt>To</dt><dd>${esc(M.destination(data, o))}</dd><dt>Status</dt><dd>${esc(o.status === 'Collected' ? 'Handed off' : o.status)}</dd>
    <dt>In</dt><dd>${time(o.at)}</dd><dt>Ready</dt><dd>${time(o.ready)}</dd><dt>Handoff</dt><dd>${time(o.collected)}</dd></dl>${done}</li>`;
}
const receipts = (data, type) => {
  const list = M.openOrders(data).filter(o => o.type === type && o.status !== 'Collected');
  const last = M.openOrders(data).filter(o => o.type === type && o.status === 'Collected').slice(-2);
  return list.length || last.length ? `<ul class="receipts">${[...list, ...last].map(o => receipt(data, o)).join('')}</ul>` : '<p class="muted">No tickets.</p>';
};

function dineIn(data) {
  const queue = M.waiting(data);
  return `<h3>Waiting for a table (${queue.length})</h3>${queue.length ? `<ol class="rows">${queue.map((g, i) => `<li><div><b>${i + 1}. ${M.code(g)}</b> · ${people(g.size)}<br><span class="muted">needs ${g.parts.length} table${g.parts.length > 1 ? 's' : ''} · ${M.serviceStatus(data, g)}</span></div>${partyButton('Left', 'leave', [g.id])}</li>`).join('')}</ol>` : '<p class="muted">Queue is clear.</p>'}
  <h3>Dine-in tickets</h3>${receipts(data, 'Dine-in')}`;
}

function till(data, order) {
  const open = M.parties(data).filter(p => p.type !== 'Delivery' && !p.parts[0].anonymous);
  return `<form class="till" data-till>
    <label>Order from<select name="who">
      <option value="walk:Takeaway">Till: new takeaway customer</option>
      <option value="walk:Dine-in">Till: new dine-in customer</option>
      ${open.map(p => `<option value="guest:${esc(p.id)}">Till: ${M.code(p)} (${p.type}${M.tableNames(data, p).length ? ', seated' : ''})</option>`).join('')}
      <option value="delivery:Swiggy">Swiggy delivery (simulated)</option>
      <option value="delivery:Zomato">Zomato delivery (simulated)</option>
    </select></label>
    <label class="size">Party<select name="size">${M.BANDS.map(([band, need, sizes]) => `<optgroup label="${band} · ${need}">${sizes.map(n => `<option>${n}</option>`).join('')}</optgroup>`).join('')}</select></label>
    <div class="basket">${picker(order, 'Print ticket')}</div></form>`;
}

function panel(data, order) {
  return `<p class="sim">Practice data. Not connected to the till, Swiggy or Zomato.</p>
    <div class="queues">
      <section class="card" aria-label="Dine-in queue"><h2>1 · Dine-in</h2>${dineIn(data)}</section>
      <section class="card" aria-label="Takeaway queue"><h2>2 · Takeaway</h2>${receipts(data, 'Takeaway')}</section>
      <section class="card" aria-label="Delivery queue"><h2>3 · Delivery / pickup</h2>${receipts(data, 'Delivery')}</section>
    </div>
    <section class="card" id="new-order"><h2>New order</h2>${till(data, order)}</section>`;
}

export function staffScreen(host, shell) {
  const url = new URL('guest/', location.href.split('?')[0]).href;
  const qr = qrcode(0, 'M'); qr.addData(url); qr.make();
  const local = /^(localhost|127\.|\[::1\])/.test(location.hostname);
  host.className = 'staff-flow';
  host.innerHTML = `<div class="section-intro"><div><h1>Guest Flow</h1><p>Free a table, then work the tickets.</p></div></div>
    <div class="next"></div><div class="board"></div>
    <div class="top" id="room-qr">
      <section class="card twin" aria-label="Café twin"><h2>The room <small>demo</small></h2><div class="twin-stage"></div></section>
      <section class="card qr" aria-label="Guest QR code"><h2>Scan at the door</h2><div class="code">${qr.createSvgTag({ cellSize: 4, margin: 8, scalable: true })}</div><p class="scan">Scan to join the queue</p>
        <a href="${esc(url)}" target="_blank" rel="noopener">Open guest page</a><p class="muted">${esc(url)}</p>
        <p class="muted">Demo only: works between tabs on this device. ${local ? 'Phones cannot reach this address.' : 'A phone can open it but cannot talk to this screen yet.'}</p></section>
    </div>`;
  const order = newCart();
  const stage = host.querySelector('.twin-stage'), board = host.querySelector('.board'), top = host.querySelector('.next');
  let data = shell.data, view = null, error = '';
  const view3d = () => ({ layout: data.active, agents: shell.agentsFrom(data), display: { people: true, labels: true } });
  function draw(next) {
    data = next;
    const form = board.querySelector('[data-till]'), kept = form && Object.fromEntries(new FormData(form));
    board.innerHTML = panel(data, order);
    top.innerHTML = (error ? `<p class="err" role="alert">${esc(error)}</p>` : '') + tablesCard(data, shell.passed);
    if (kept) for (const [k, v] of Object.entries(kept)) { const el = board.querySelector(`[name="${k}"]`); if ([...el.options].some(o => o.value === v)) el.value = v; }
    if (view) view.update(view3d());
    else try { view = shell.mount(stage, view3d()); } catch { stage.textContent = '3D is not available in this browser.'; }
  }
  const run = async job => { error = ''; try { await job(); } catch (e) { error = e.message; draw(shell.data); } };
  const click = e => {
    const jump = e.target.closest('[data-jump]');
    if (jump) { e.preventDefault(); host.querySelector(jump.getAttribute('href')).scrollIntoView({ behavior: 'smooth' }); return; }
    const b = e.target.closest('[data-party]');
    if (!b) return;
    const args = JSON.parse(b.dataset.args);
    run(() => shell[b.dataset.party](...args));
  };
  host.addEventListener('click', click);
  board.addEventListener('submit', e => e.preventDefault());
  board.addEventListener('click', e => {
    if (tap(e, order)) return draw(shell.data);
    if (!e.target.closest('[data-send]')) return;
    const f = Object.fromEntries(new FormData(board.querySelector('[data-till]'))), [kind, value] = f.who.split(':');
    const items = cartText(order.cart);
    order.cart.clear();
    run(async () => {
      if (kind === 'delivery') return shell.dispatch('New order', { type: 'Delivery', channel: `${value} (simulated)`, items });
      let id = value;
      if (kind === 'walk') id = await shell.checkIn(value, Number(f.size));
      await shell.dispatch('New order', { guest: id, channel: 'Till', items });
    });
  });
  const stop = shell.subscribe(draw);
  draw(data);
  return () => { stop(); host.removeEventListener('click', click); view?.dispose(); host.innerHTML = ''; };
}
