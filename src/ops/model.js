// Read-only views over the app's one operational state. Nothing here stores or invents anything.
export const CHANNEL = 'angry-toast-demo'; // same-browser messages between the guest page and the staff app
import menu from '../../data/menu.json' with { type: 'json' };
export const GROUPS = menu.groups;
export const MENU = GROUPS.flatMap(g => g.items.map(i => i[0]));
export const PRICE = new Map(GROUPS.flatMap(g => g.items));
const DRINKS = [...PRICE].filter(([, price]) => price).map(([name]) => name);
// A simulated order with no item chosen gets a random menu item. Derived from its id, so it never changes once shown.
export function itemOf(order) {
  if (order.items) return order.items;
  let h = 0;
  for (const c of String(order.id)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return DRINKS[h % DRINKS.length];
}
export const MAX_QTY = 9, MAX_LINES = 12;
export const lines = items => items.split('; ').map(l => { const m = l.match(/^(.*) x([1-9])$/); return m ? [m[1], Number(m[2])] : [l, 1]; });
// anything arriving from a guest page is checked against the menu
export const validOrder = items => typeof items === 'string' && lines(items).length <= MAX_LINES && lines(items).every(([name]) => PRICE.has(name));
export const priceOf = items => lines(items).reduce((n, [name, q]) => n + (PRICE.get(name) ?? 0) * q, 0);
export const channelOf = order => order.channel ?? (order.type === 'Delivery' ? 'Delivery app (simulated)' : 'Till (simulated)');
export const label = ([name, price]) => (price ? `${name} · ₹${price}` : name);
export const options = () => GROUPS.map(g => `<optgroup label="${g.group}">${g.items.map(i => `<option value="${i[0]}">${label(i)}</option>`).join('')}</optgroup>`).join('');

export const BANDS = [['1–2', 'one table', [1, 2]], ['3–4', 'two tables', [3, 4]], ['5–6', 'three tables', [5, 6]]];
export const MAX_PARTY = 6;
export const MAX_PASSED = 2; // a group too big for the free tables is passed this often, then tables are held for it
export const SWITCH_AFTER = 3; // the takeaway switch is offered only with this many groups ahead (4th in line or later)

// A party bigger than a table is stored as two-seat parts sharing `party`, so seats, KPIs and 3D need no special case.
export const split = size => Array.from({ length: Math.ceil(size / 2) }, (_, i) => Math.min(2, size - i * 2));
export function parties(data) {
  const map = new Map();
  for (const g of data.guests) {
    const key = g.party ?? g.id;
    const p = map.get(key) ?? map.set(key, { id: g.id, ids: [], parts: [], size: 0, type: g.type, at: g.at }).get(key);
    p.ids.push(g.id); p.parts.push(g); p.size += g.size;
  }
  return [...map.values()];
}
export const partyOf = (data, guestId) => parties(data).find(p => p.ids.includes(guestId));
export const code = party => 'Q' + party.id.slice(-3).toUpperCase();
export const tables = data => data.active.pieces.filter(p => p.kind === 'table').sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
export const waiting = data => parties(data).filter(p => p.type === 'Dine-in' && p.parts.some(g => !g.table)).sort((a, b) => a.at - b.at);
export const openOrders = data => data.orders.filter(o => o.source !== 'DEMO');
export const ordersFor = (data, party) => openOrders(data).filter(o => party.ids.includes(o.guest));
const tableName = (data, id) => data.active.pieces.find(p => p.id === id)?.name;
export const tableNames = (data, party) => party.parts.filter(g => g.table).map(g => tableName(data, g.table));
export const freeTables = data => tables(data).filter(t => !data.guests.some(g => g.table === t.id));

// where a ticket goes once packed
export function destination(data, order) {
  if (order.type === 'Delivery') return 'Delivery handoff window';
  if (order.type === 'Takeaway') return 'Pickup counter';
  const party = partyOf(data, order.guest);
  if (!party) return 'Dine-in';
  return tableNames(data, party).join(' + ') || 'Waiting chairs';
}

// pending (nothing ordered) | Preparing | Ready | Served
export function serviceStatus(data, party) {
  const list = ordersFor(data, party);
  if (!list.length) return 'Order pending';
  if (list.some(o => o.status === 'Preparing')) return 'Preparing';
  if (list.some(o => o.status === 'Ready')) return 'Ready';
  return 'Served';
}

export function tableState(data) {
  return tables(data).map(t => {
    const guest = data.guests.find(g => g.table === t.id);
    const party = guest && partyOf(data, guest.id);
    return { id: t.id, name: t.name, seats: t.seats, party, status: party ? serviceStatus(data, party) : 'Free' };
  });
}

// Which part of a waiting party goes to which free table (the chosen one first); null if they cannot all sit.
export function seating(data, party, first) {
  const free = freeTables(data).sort((a, b) => (b.id === first) - (a.id === first));
  const moves = [];
  for (const g of party.parts.filter(g => !g.table)) {
    const at = free.findIndex(t => t.seats >= g.size);
    if (at < 0) return null;
    moves.push({ guest: g.id, table: free.splice(at, 1)[0].id });
  }
  return moves;
}
// The longest-waiting group that can all sit now. `passed` counts how often a group has been overtaken.
export function nextToSeat(data, passed = new Map(), skip) {
  for (const p of waiting(data)) {
    if (p.id === skip) continue;
    if (seating(data, p)) return p;
    if (p.parts.length <= tables(data).length && (passed.get(p.id) ?? 0) >= MAX_PASSED) return undefined; // hold the tables
  }
}
export const heldFor = (data, passed) => waiting(data).find(p => !seating(data, p) && p.parts.length <= tables(data).length && (passed.get(p.id) ?? 0) >= MAX_PASSED);

export function ticket(data, guestId) {
  const party = partyOf(data, guestId);
  if (!party) return null;
  const queue = waiting(data), at = queue.findIndex(p => p.id === party.id);
  const ahead = Math.max(at, 0);
  const names = tableNames(data, party);
  return {
    id: party.id, code: code(party), type: party.type, size: party.size,
    table: at < 0 && names.length ? names.join(' + ') : null,
    groupsAhead: ahead, peopleAhead: queue.slice(0, ahead).reduce((n, p) => n + p.size, 0),
    canSwitch: at >= SWITCH_AFTER,
    tablesNeeded: party.parts.length,
    orders: ordersFor(data, party).map(o => ({ number: o.number, items: itemOf(o), status: o.status })),
    fits: party.parts.length <= tables(data).length,
  };
}
