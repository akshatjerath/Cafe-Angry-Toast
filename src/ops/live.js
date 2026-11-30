// "Real time business": plays today's simulated rush (the same orders Sales shows) onto the floor as the clock reaches them.
import * as M from './model.js';
import { rushRecords, istNow, level, isOpen, hhmm } from './rush.js';

const MIN = 60000, READY_AFTER = 5 * MIN, STAY = 20 * MIN, GIVE_UP = 25 * MIN, CATCH_UP = 20; // minutes replayed on switching on

export function liveFeed(shell) {
  let timer = null, played = new Set(), born = new Map(), working = false;
  // the 3D views read this to show the cafe as shut
  const mark = () => {
    const shut = timer !== null && !isOpen(istNow().hour);
    document.documentElement.toggleAttribute('data-closed', shut);
    shell.wake?.();
  };
  // send everyone home and finish every open ticket
  async function empty() {
    for (const g of [...shell.data.guests]) await shell.dispatch('Customer left', { guest: g.id }).catch(() => {});
    for (const o of [...M.openOrders(shell.data)]) {
      if (o.status === 'Collected') continue;
      await shell.orderDone(o.id).catch(() => {});
      if (o.type === 'Takeaway') await shell.orderDone(o.id).catch(() => {});
    }
  }

  async function arrive(r) {
    const known = new Set(shell.data.orders.map(o => o.id));
    const items = r.items[0][0];
    if (r.type === 'Delivery') await shell.dispatch('New order', { type: 'Delivery', channel: 'Delivery app (simulated)', items });
    else {
      const guest = await shell.checkIn(r.type, r.type === 'Dine-in' ? 1 + (Number(r.order) % 2) : 1);
      await shell.dispatch('New order', { guest, channel: r.type === 'Dine-in' ? 'Table (simulated)' : 'Till (simulated)', items });
    }
    for (const o of shell.data.orders) if (!known.has(o.id)) { shell.stamps.delete(o.id); born.set(o.id, Date.now()); } // already counted in Sales
    for (const g of shell.data.guests) if (!born.has(g.id)) born.set(g.id, Date.now());
  }

  async function tick() {
    if (working) return;
    working = true;
    try {
      const now = istNow(), minutes = now.hour * 60 + now.minute;
      mark();
      if (!isOpen(now.hour)) { await empty(); working = false; return; } // closing time
      for (const r of rushRecords(now.day)) {
        const key = `${r.day}-${r.order}`;
        if (played.has(key)) continue;
        played.add(key);
        if (minutes - (r.hour * 60 + r.minute) <= CATCH_UP) await arrive(r);
      }
      // the café moves on: drinks get made, tables empty, some people stop waiting
      const age = id => Date.now() - (born.get(id) ?? Date.now());
      for (const o of [...shell.data.orders]) if (born.has(o.id) && o.status !== 'Collected' && age(o.id) > READY_AFTER) await shell.orderDone(o.id).catch(() => {});
      for (const p of M.parties(shell.data)) {
        const seated = p.parts.some(g => g.table);
        if (born.has(p.id) && p.type === 'Dine-in' && age(p.id) > (seated ? STAY : GIVE_UP)) await shell.leave(p.id).catch(() => {});
      }
    } catch (err) { console.warn('real time feed', err.message); }
    working = false;
  }

  return {
    get on() { return timer !== null; },
    note() { const n = istNow(); return isOpen(n.hour) ? level(n.day, n.hour).toLowerCase() : 'closed now, opens 09:00'; },
    clock() { const n = istNow(); return hhmm(n.hour, n.minute); },
    async start() {
      this.stop();
      played = new Set(); born = new Map();
      timer = setInterval(tick, 15000);
      await new Promise(r => setTimeout(r, 500)); // let the app finish resetting the demo day before clearing it
      mark();
      shell.pause?.(); // the 50x demo day must not keep adding people underneath
      await new Promise(r => setTimeout(r, 300));
      await empty();
      await tick();
    },
    stop() { clearInterval(timer); timer = null; mark(); },
  };
}
