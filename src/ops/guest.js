// The entrance-QR page. It holds only a ticket id; all state lives in the staff app and arrives over BroadcastChannel.
// Same browser only: a real deployment needs a shared backend (see docs/GUEST_FLOW.md).
import { CHANNEL, BANDS } from './model.js';
import { picker, tap, newCart, cartText } from './picker.js';

const app = document.getElementById('app');
const channel = new BroadcastChannel(CHANNEL);
const store = { get: () => { try { return sessionStorage.getItem('toast-ticket'); } catch { return null; } }, set: v => { try { v ? sessionStorage.setItem('toast-ticket', v) : sessionStorage.removeItem('toast-ticket'); } catch { /* private mode */ } } };
const esc = v => String(v ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const desk = { get: () => { try { return sessionStorage.getItem('toast-desk'); } catch { return null; } }, set: v => { try { v ? sessionStorage.setItem('toast-desk', v) : sessionStorage.removeItem('toast-desk'); } catch { /* private mode */ } } };
let staff = desk.get(), finished = false, sent = '';
let id = store.get(), choice = null, state = null, online = false, error = '', busy = false, seen = false, asking = false, menu = false;
const order = newCart();
const pending = new Map();

const send = (op, extra = {}) => new Promise((resolve, reject) => {
  const rid = Math.random().toString(36).slice(2);
  const timer = setTimeout(() => { pending.delete(rid); reject(new Error('The staff screen did not answer. Open it in another tab of this browser.')); }, 6000);
  pending.set(rid, m => { clearTimeout(timer); staff = m.from; desk.set(staff); m.error ? reject(new Error(m.error)) : resolve(m); });
  channel.postMessage({ kind: 'request', rid, op, ticket: id, to: id ? staff : null, ...extra });
});

channel.onmessage = ({ data: m }) => {
  if (m.kind === 'reply') { pending.get(m.rid)?.(m); pending.delete(m.rid); }
  else if (m.kind === 'changed') hello();
};
function apply(m) {
  online = true;
  state = m.ticket;
  if (state) {
    seen = true;
    // ready, handed over or seated: if the ticket then closes, that is a normal end of the visit
    finished = state.table !== null || (state.orders.length > 0 && state.orders.every(o => o.status !== 'Preparing'));
  } else sent = '';
  draw();
}

const act = async job => {
  if (busy) return;
  busy = true; error = ''; draw();
  try { await job(); } catch (e) { error = e.message; }
  busy = false; draw();
};

// the menu stays closed until asked for, so the ticket is not buried under it
const orderForm = label => (menu ? `<h3>${label}</h3>${picker(order, busy ? 'Sending' : 'Send order')}<button class="link" data-menu>Close menu</button>` : `<button data-menu>${label}</button>`);
const orders = list => list.length ? `<ul>${list.map(o => `<li><b>#${esc(o.number)}</b> ${esc(o.items)}<span class="chip ${o.status.toLowerCase()}">${o.status === 'Collected' ? 'Done' : o.status}</span></li>`).join('')}</ul>` : '';

function screen() {
  if (!online) return `<h2>Looking for the café screen</h2><p>This demo works when the staff app is open in another tab of this browser. We keep trying every few seconds.</p><button data-retry>Try again now</button>`;
  if (id && !state) return `<h2>${finished ? 'Visit complete' : 'Ticket no longer on the café screen'}</h2><p>${finished ? 'Thank you. Your ticket is closed.' : 'The staff screen was reloaded or the demo was reset, so this ticket is gone. Please order again.'}</p><button data-reset>Start again</button>`;
  if (!id) {
    if (choice !== 'Dine-in' && choice !== 'Takeaway') return `<h2>Eating here or taking away?</h2><button data-choose="Dine-in">Dine-in</button><button data-choose="Takeaway">Takeaway</button>`;
    if (choice === 'Dine-in') return `<h2>How many of you?</h2><p class="note">Tap a number to join the queue.</p>${BANDS.map(([band, need, sizes]) => `<fieldset><legend>${band} people · ${need}</legend><div class="row">${sizes.map(n => `<button data-size="${n}" aria-label="${n} ${n > 1 ? 'people' : 'person'}" ${busy ? 'disabled' : ''}>${n}</button>`).join('')}</div></fieldset>`).join('')}<button class="link" data-back>Back</button>`;
    return `<h2>Takeaway</h2>${picker(order, busy ? 'Sending' : 'Check in and order')}<button class="link" data-back>Back</button>`;
  }
  const t = state, ready = t.orders.some(o => o.status === 'Ready'), done = t.orders.length && t.orders.every(o => o.status === 'Collected');
  if (t.type === 'Takeaway') return `<p class="ticket">${t.code}</p><h2>${ready ? 'Ready: collect at the pickup counter' : done ? 'Collected' : t.orders.length ? 'Being prepared' : 'Order not sent yet'}</h2>${orders(t.orders)}${ready ? '<button data-collected>I have collected it</button>' : ''}${t.orders.length ? '' : orderForm('Order now')}`;
  if (t.table) return `<p class="ticket">${t.code}</p><h2>${esc(t.table)} is yours</h2><p>Please move to your table.</p>${orders(t.orders)}${orderForm(t.orders.length ? 'Add more' : 'Order to your table')}`;
  const offer = !t.canSwitch ? '' : asking
    ? `<section class="offer"><b>Switch to takeaway?</b><p>You give up your place for a table.</p><button data-switch ${busy ? 'disabled' : ''}>Yes, make it takeaway</button><button class="link" data-keep>Keep my place</button></section>`
    : `<button class="link" data-ask>Switch to takeaway</button>`;
  return `<p class="ticket">${t.code}</p><p class="note">${t.size} ${t.size > 1 ? 'people' : 'person'} · ${t.tablesNeeded} table${t.tablesNeeded > 1 ? 's' : ''}</p>
    <div class="ahead"><b>${t.groupsAhead}</b><span>group${t.groupsAhead === 1 ? '' : 's'} ahead${t.groupsAhead ? ` · ${t.peopleAhead} ${t.peopleAhead > 1 ? 'people' : 'person'}` : ''}</span></div>
    <h2>${t.groupsAhead ? `You are number ${t.groupsAhead + 1} in line` : 'You are next'}</h2>${offer}
    <p>Take one of the three chairs by the bench. Fine to eat from a box there.</p>${t.fits ? '' : '<p class="note">There are not enough tables for your group. Please speak to staff.</p>'}${orders(t.orders)}${orderForm(t.orders.length ? 'Add more' : 'Order while you wait')}`;
}

// the 3-second status poll must not reset a half-made choice
let shown = '';
function draw() {
  const html = `<header><div class="signboard"><span lang="hi">एंग्री टोस्ट</span> <span>ANGRY TOAST</span></div><p>No one's nice when they're hungry. Waterfield Road</p></header><p class="sim">Practice demo. Nothing reaches the café.</p>${error ? `<p class="err" role="alert">${esc(error)}</p>` : ''}<main aria-live="polite">${sent ? `<p class="sent" role="status">${esc(sent)}</p>` : ''}${screen()}</main>`;
  if (html === shown) return;
  app.innerHTML = shown = html;
  if (id && state) app.insertAdjacentHTML('beforeend', '<button class="link" data-cancel>Cancel my ticket and start over</button>');
}

app.addEventListener('click', e => {
  const c = e.target.closest('[data-choose]');
  if (c) { choice = c.dataset.choose; draw(); }
  if (e.target.closest('[data-back]')) { choice = null; draw(); }
  if (e.target.closest('[data-collected]')) act(async () => apply(await send('collected')));
  if (e.target.closest('[data-ask]')) { asking = true; draw(); }
  if (e.target.closest('[data-keep]')) { asking = false; draw(); }
  if (e.target.closest('[data-switch]')) act(async () => { apply(await send('switch')); asking = false; });
  const size = e.target.closest('[data-size]');
  if (size) act(async () => { const reply = await send('checkin', { type: 'Dine-in', size: Number(size.dataset.size) }); id = reply.id; store.set(id); apply(reply); });
  if (e.target.closest('[data-reset]')) restart();
  if (e.target.closest('[data-cancel]')) act(async () => { await send('cancel'); restart(); });
});
app.addEventListener('click', e => {
  if (e.target.closest('[data-retry]')) return hello();
  if (tap(e, order)) return draw();
  if (e.target.closest('[data-menu]')) { menu = !menu; return draw(); }
  if (!e.target.closest('[data-send]')) return;
  const items = cartText(order.cart);
  act(async () => {
    let reply;
    if (!id) {
      reply = await send('checkin', { type: 'Takeaway', size: 1, items });
      id = reply.id; store.set(id);
    } else reply = await send('order', { items });
    order.cart.clear(); menu = false;
    sent = `Order #${reply.ticket.orders.at(-1)?.number} is on the café screen.`;
    apply(reply);
  });
});

draw();
// One status check at a time, so a slow answer from a closed tab cannot overwrite a newer one. If the staff tab
// that made the ticket is gone, ask whichever tab is open now instead of waiting for ever.
let polling = false;
async function hello() {
  if (polling) return;
  polling = true;
  const asked = id;
  // an answer about "no ticket" that arrives after one was made is out of date
  const take = reply => { if (asked === id) apply(reply); };
  try {
    take(await send('status'));
  } catch {
    try {
      if (!staff) throw new Error('no answer');
      staff = null; desk.set(null);
      take(await send('status'));
    } catch { online = false; draw(); }
  }
  polling = false;
}
function restart() { id = null; state = null; choice = null; seen = false; finished = false; sent = ''; menu = false; staff = null; desk.set(null); store.set(null); order.cart.clear(); draw(); }
hello();
setInterval(() => { if (!busy && (!online || id)) hello(); }, 3000);
