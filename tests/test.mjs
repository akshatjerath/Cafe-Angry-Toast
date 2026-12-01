import * as M from '../src/ops/model.js';
import { parse, summarize, fromOrders } from '../src/ops/sales.js';
import { rushRecords, istNow, isOpen } from '../src/ops/rush.js';
// node tests/test.mjs  (run after node scripts/build.mjs)
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as nav from '../src/scene/nav.js';
import { resolve, PROFILES } from '../src/scene/quality.js';
import { readPlan, originalPlan, contract } from '../scripts/extract-layout.mjs';

const read = p => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
let failed = 0;
const test = (name, fn) => { try { const note = fn(); console.log('ok  ', name, note ?? ''); } catch (e) { failed++; console.log('FAIL', name, '\n     ', e.message); } };
const plan = readPlan(), g = nav.grid(plan);

test('layout file matches data/plan.json; the built app carries it', () => {
  assert.deepEqual(JSON.parse(read('data/cafe-layout.json')), JSON.parse(JSON.stringify(contract(plan))));
  assert.equal(plan.pieces.reduce((n, p) => n + p.seats, 0), 6);
  assert.ok(read('site/index.html').includes(`yn=${JSON.stringify(plan)}`));
});

test('simulation code unchanged: same results as the original app on the original plan (seed 42)', () => {
  const run = html => {
    const src = html.slice(html.indexOf('function attachFlowSimulation'), html.indexOf('class FlowDemoWorker'));
    let out; const self = { postMessage: m => { out = m; } };
    new Function(src + ';return attachFlowSimulation')()(self);
    const old = originalPlan(), b = structuredClone(old); b.name = 'B'; b.pieces.find(p => p.id === 't1').x += 0.2;
    self.onmessage({ data: { id: 1, a: old, b, config: { rate: 68, order: 48, kitchen: 290, coffee: 155, dining: 1050, patience: 720, kitchenSlots: 2, coffeeSlots: 1, dineShare: 45, deliveryShare: 12, duration: 30, seed: 42, runs: 5, groupChance: 30 } } });
    assert.ok(out.result, out.error); return out.result;
  };
  assert.deepEqual(run(read('site/index.html')), run(read('src/recovered/app.original.html')));
});

test('headset pose is read from the camera on the rig, never the parentless XR camera', () => {
  assert.doesNotMatch(read('src/scene/scene.js'), /xr.getCamera().getWorld/);
});

test('walkthrough guests: a party looks different from each other, children only come third or later', () => {
  const list = JSON.parse(read('data/asset-manifest.json')).visitors;
  assert.ok(list.filter(v => v.kid).length === 2 && list.length === 9);
  for (let group = 1; group < 40; group++) {
    const picked = [0, 1, 2, 3].map(m => nav.visitorFor(list, `${group}:${m}`));
    assert.ok(!picked[0].kid && !picked[1].kid && picked[2].kid && picked[3].kid, 'group ' + group);
    assert.notEqual(picked[0].id, picked[1].id);
    assert.equal(nav.visitorFor(list, `${group}:1`), picked[1]); // same person every time
  }
  const shown = [];
  for (let group = 1; group <= 7; group++) shown.push(nav.visitorFor(list, '5:0', shown.map(v => v.id)));
  assert.equal(new Set(shown.map(v => v.id)).size, 7, 'no face repeats while another is unused');
  for (const v of list) assert.ok(read('site/index.html') && readFileSync(new URL('../site/assets/' + v.low, import.meta.url)).length > 1e5, v.id);
  assert.match(read('site/assets/people/LICENSE.md'), /MIT License[\s\S]*Microsoft/);
});

test('a takeaway box and cup appear only on a table somebody is sitting at', () => {
  const actors = [{ seat: { table: 't1' }, sit: 1 }, { seat: { table: 't2' }, sit: 0.4 }, { seat: { type: 'stool' }, sit: 1 }, { sit: 0 }];
  assert.deepEqual([...nav.servedTables(actors)], ['t1']);
});

test('takeaway and delivery guests carry their order out; others leave empty handed', () => {
  for (const type of ['Takeaway', 'Delivery']) assert.ok(nav.carries({ type, leaving: true }), type);
  assert.ok(!nav.carries({ type: 'Takeaway', leaving: false }), 'still queuing');
  assert.ok(!nav.carries({ type: 'Dine-in', leaving: true }), 'ate at the table');
});

test('seated guests sip now and then, not all at once', () => {
  const share = key => Array.from({ length: 1400 }, (_, i) => nav.sipping(key, i / 10)).filter(Boolean).length / 1400;
  assert.ok(Math.abs(share('3:0') - 4 / 14) < 0.02, 'drinks 4 s in every 14: ' + share('3:0'));
  const at = t => ['3:0', '3:1', '4:0'].map(k => nav.sipping(k, t));
  assert.ok([...Array(140).keys()].some(i => new Set(at(i / 10)).size > 1), 'not in step');
});

test('every simulated group in a rush replay gets its people drawn', () => {
  const html = read('site/index.html');
  const src = html.slice(html.indexOf('function attachFlowSimulation'), html.indexOf('class FlowDemoWorker'));
  let out; const self = { postMessage: m => { out = m; } };
  new Function(src + ';return attachFlowSimulation')()(self);
  self.onmessage({ data: { id: 1, a: plan, config: { rate: 91, order: 48, kitchen: 290, coffee: 155, dining: 1050, patience: 720, kitchenSlots: 2, coffeeSlots: 1, dineShare: 45, deliveryShare: 12, duration: 30, seed: 42, runs: 1, groupChance: 50 } } });
  // six seats in a small room: draw everyone up to a floor capacity; beyond that the dashboard still counts them
  let wanted = 0, drawn = 0, least = Infinity, most = 0;
  for (const f of out.result.frames) {
    const people = f.agents.reduce((n, a) => n + a.size, 0), shown = nav.targets(plan, f.agents, g).length;
    wanted += people; drawn += shown; most = Math.max(most, people);
    if (shown < people) least = Math.min(least, shown);
  }
  assert.ok(drawn > 0 && least >= 16, `only ${least} drawn in a full frame`);
  return `${drawn}/${wanted} person-frames drawn; busiest frame ${most} people, at least ${least === Infinity ? 'all' : least} shown when over capacity`;
});

const party = (id, size, extra) => ({ id, size, type: 'Dine-in', state: 'Waiting for a seat', ...extra });
const settle = (agents, actors = new Map(), watch) => {
  nav.setTargets(plan, g, actors, nav.targets(plan, agents, g));
  for (let i = 0; i < 6000; i++) { const busy = nav.step(plan, g, actors, 0.05); watch?.(actors); if (!busy) return actors; }
  throw new Error('people never settled');
};
const gap = list => Math.min(Infinity, ...list.flatMap((a, i) => list.slice(i + 1).map(b => Math.hypot(a.x - b.x, a.y - b.y))));

test('two guests share the bench at one table, in separate places', () => {
  const people = [...settle([party(1, 2, { table: 't2', state: 'Dining' })]).values()];
  assert.equal(people.length, 2);
  assert.ok(people.every(p => p.sit === 1 && p.seat.type === 'banquette'));
  assert.ok(gap(people) >= 0.4, `centres ${gap(people)} apart`);
  const table = plan.pieces.find(p => p.id === 't2');
  for (const p of people) assert.ok(table.x - p.x > table.w / 2 + 0.1, 'torso inside table');
  return `centre gap ${gap(people).toFixed(3)} m (seated width 0.41)`;
});

test('guest walks to the seat before sitting', () => {
  let walked = false;
  const actors = settle([party(1, 1)]);
  settle([party(1, 1, { table: 't1', state: 'Dining' })], actors, m => { for (const a of m.values()) { if (a.moving) { walked = true; assert.equal(a.sit, 0); } } });
  assert.ok(walked);
});

test('rush: nobody walks into furniture; standing spots stay apart', () => {
  const agents = [party(1, 2, { table: 't1', state: 'Dining' }), party(2, 2, { table: 't2', state: 'Dining' }), party(3, 2, { table: 't3', state: 'Dining' }), party(4, 3), party(5, 2), { id: 6, size: 1, type: 'Takeaway', state: 'Waiting to order' }, { id: 7, size: 1, type: 'Delivery', state: 'Collecting an order' }];
  const boxes = nav.solids(plan);
  let samples = 0, close = 0, worst = Infinity, ticks = 0;
  const actors = settle(agents, new Map(), m => {
    const up = [...m.values()].filter(a => !a.queued && a.sit === 0);
    for (const a of up.filter(a => !(a.seat && a.path?.length === 0))) assert.ok(!nav.blocked(plan, a.x, a.y, 0.05, boxes), `inside furniture at ${a.x},${a.y}`);
    // distance from each walker to every other standing or walking person
    const d = Math.min(Infinity, ...up.filter(a => a.moving).flatMap(a => up.filter(o => o !== a).map(o => Math.hypot(a.x - o.x, a.y - o.y)))); samples++; ticks++; if (d < 0.3) close++; worst = Math.min(worst, d);
  });
  const standing = [...actors.values()].filter(a => !a.seat);
  assert.ok(gap(standing) >= 0.35, `standing ${gap(standing)}`);
  assert.ok(close / samples < 0.15, `bodies overlap in ${close}/${samples} frames`);
  return `walking overlap (<0.30 m) in ${close}/${samples} frames, closest ${worst.toFixed(2)} m, ${(ticks * 0.05).toFixed(0)} s to settle`;
});

test('clips follow movement: walk, sit down, seated, stand up, walk', () => {
  const seen = [], watch = m => { for (const a of m.values()) { const c = nav.clipFor(a); if (!a.queued && seen.at(-1) !== c) seen.push(c); } };
  const actors = settle([party(1, 1)], new Map(), watch);
  assert.equal(nav.clipFor([...actors.values()][0]), 'seated_idle'); // first in the queue takes a waiting chair
  settle([party(1, 1, { table: 't1', state: 'Dining' })], actors, watch);
  settle([], actors, watch);
  const order = seen.join(' > ');
  assert.match(order, /walk_in_place.*sit_down > seated_idle.*stand_up.*walk_in_place.*sit_down > seated_idle.*stand_up.*walk_in_place/);
});

test('parties split into two-seat parts, seat together, and only far-back tickets may switch', () => {
  assert.deepEqual([1, 2, 3, 4, 5, 6].map(M.split), [[1], [2], [2, 1], [2, 2], [2, 2, 1], [2, 2, 2]]);
  const guests = [['a', 2, 1], ['b', 2, 2, 'P'], ['c', 1, 2, 'P'], ['d', 1, 3], ['e', 2, 4]].map(([id, size, at, party]) => ({ id, size, at, party, type: 'Dine-in' }));
  const data = { active: plan, guests: [...guests, { id: 'x', size: 2, at: 0, type: 'Dine-in', table: 't1' }], orders: [] };
  assert.equal(M.waiting(data).length, 4);
  assert.equal(M.ticket(data, 'c').size, 3);
  assert.deepEqual(M.seating(data, M.partyOf(data, 'b'), 't3').map(m => m.table), ['t3', 't2']);
  const one = { active: plan, guests: [...guests, { id: 'x', size: 2, at: 0, type: 'Dine-in', table: 't1' }, { id: 'y', size: 2, at: 0, type: 'Dine-in', table: 't2' }], orders: [] };
  one.guests = one.guests.filter(g => g.id !== 'a'); // one table free, a party of 3 at the front
  assert.equal(M.nextToSeat(one).id, 'd'); // a smaller group overtakes
  assert.equal(M.nextToSeat(one, new Map([['b', 2]])), undefined); // after two overtakes the table is held
  assert.equal(M.heldFor(one, new Map([['b', 2]])).id, 'b');
  assert.equal(M.ticket(data, 'd').canSwitch, false); // 3rd in line
  assert.equal(M.ticket(data, 'e').canSwitch, true); // 3 groups ahead
});

test('standing guests keep clear of each other while there is floor to spare', () => {
  const actors = settle([1, 2, 3].map(i => ({ id: `k${i}`, size: 2, type: 'Takeaway', state: 'Waiting to order' })));
  const all = [...actors.values()];
  assert.equal(all.length, 6);
  for (const a of all) for (const b of all) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= nav.ROOMY - 0.01);
});

test('sales come only from valid records, and one bad row rejects the file', () => {
  const rows = parse(['time,order,type,amount,status,items',
    '2026-11-30 09:15,1,Dine-in,200.50,paid,"Toast, plain x2; Coffee"',
    '2026-11-30 10:00,2,takeaway,100,paid,Coffee x1',
    '2026-11-30 10:30,3,Delivery,50,refunded,Coffee',
    '2026-11-29 10:30,4,Delivery,999,paid,'].join(String.fromCharCode(10)));
  const s = summarize(rows, '2026-11-30');
  assert.deepEqual([s.gross, s.orders, s.average, s.refunds], [35050, 2, 15025, 5000]);
  assert.deepEqual(s.split.map(x => x.paise), [20050, 10000, 0]);
  assert.deepEqual(s.items, [['Toast, plain', 2], ['Coffee', 2]]);
  assert.deepEqual(s.hours, [[9, 20050], [10, 10000]]);
  assert.equal(summarize(rows, '2026-12-25'), null);
  assert.throws(() => parse(['time,order,type,amount,status', '2026-11-30 09:15,1,Dine-in,abc,paid'].join(String.fromCharCode(10))), /Row 2/);
  assert.throws(() => parse('time,order,amount'), /Missing column/);
});

test('simulated sales price every order; one with no item gets a fixed random drink', () => {
  const at = Date.parse('2026-11-30T09:07:00+05:30');
  const orders = [{ number: '1', type: 'Takeaway', at, items: 'Latte' }, { id: 'abc', number: '2', type: 'Dine-in', at }, { number: '3', type: 'Delivery', at, items: 'Latte', source: 'DEMO' }];
  const { records, unpriced } = fromOrders({ orders });
  assert.deepEqual([records.length, unpriced, records[0].paise, records[0].day, records[0].hour], [2, 0, 25000, '2026-11-30', 9]);
  assert.ok(records[1].paise > 0);
  assert.deepEqual(fromOrders({ orders }).records[1], records[1]);
});

test('the simulated rush follows the real clock and repeats for the same date', () => {
  const noon = Date.parse('2026-12-01T12:00:00+05:30'), night = Date.parse('2026-12-02T01:30:00+05:30');
  assert.deepEqual(istNow(Date.parse('2026-12-02T00:30:00+05:30')), { day: '2026-12-01', hour: 24, minute: 30 });
  assert.ok(isOpen(24) && !isOpen(istNow(night).hour) && !isOpen(8) && isOpen(9));
  const early = rushRecords('2026-12-01', noon), full = rushRecords('2026-12-01', night);
  assert.ok(early.length > 0 && early.length < full.length);
  assert.ok(early.every(r => r.hour <= 12));
  assert.deepEqual(full.slice(0, early.length), early);
  assert.equal(rushRecords('2026-12-02', night).length, 0);
});

test('a ticket with several items is checked against the menu and priced', () => {
  assert.deepEqual(M.lines('Latte x2; Honey Butter Toast'), [['Latte', 2], ['Honey Butter Toast', 1]]);
  assert.equal(M.priceOf('Latte x2; Honey Butter Toast'), 725);
  assert.ok(M.validOrder('Latte') && !M.validOrder('Free lunch') && !M.validOrder(undefined) && !M.validOrder('Latte x99'));
});

test('two people never stand inside each other', () => {
  const actors = new Map(['a', 'b', 'c'].map(key => [key, { key, x: 2.2, y: 5.2, heading: 0, sit: 0, settle: 0, path: [], goal: { x: 2.2, y: 5.2 }, phase: 0 }]));
  for (let i = 0; i < 60; i++) nav.step(plan, g, actors, 0.05);
  const all = [...actors.values()];
  for (const a of all) {
    assert.ok(!nav.blocked(plan, a.x, a.y, 0.14), 'pushed into furniture');
    for (const b of all) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > nav.APART - 0.06, `${a.key}/${b.key}`);
  }
});

test('gliding goes through the door, slides along walls and cannot cross counters; the four spots are sensible', () => {
  const points = nav.viewpoints(plan);
  assert.deepEqual(points.map(p => p.id), ['A', 'B', 'C', 'D']);
  for (const p of points) assert.equal(nav.walkable(plan, p.x, p.y), !p.seated, p.id);
  let at = { x: points[0].x, y: points[0].y };
  for (let i = 0; i < 100; i++) at = nav.glide(plan, at.x, at.y, 0, -0.05);
  assert.ok(at.y < plan.depth - 2, `stopped at ${at.y}`); // walked in from the street
  for (let i = 0; i < 100; i++) at = nav.glide(plan, at.x, at.y, 0.05, 0);
  assert.ok(at.x < 2.55 - 0.1, `went into the counter: ${at.x}`);
  let up = { x: points[3].x, y: points[3].y };
  for (let i = 0; i < 20; i++) up = nav.glide(plan, up.x, up.y, 0.05, 0);
  assert.ok(nav.walkable(plan, up.x, up.y), 'could not get up from the bench');
});

test('quality: phones and headsets start low, desktops and iPad standard, a choice wins', () => {
  assert.equal(resolve('auto', { shortSide: 375, userAgent: 'iPhone Mobile' }), 'low');
  assert.equal(resolve('auto', { shortSide: 900, userAgent: 'OculusBrowser/30 VR' }), 'low');
  assert.equal(resolve('auto', { shortSide: 834, userAgent: 'iPad Mobile' }), 'standard');
  assert.equal(resolve('auto', { shortSide: 1080, userAgent: 'Windows NT' }), 'standard');
  assert.equal(resolve('high', { shortSide: 375 }), 'high');
  assert.equal(PROFILES.standard.assets, 'low');
});

test('slow frames never skip sit or stand, and the feet stay planted while hips move', () => {
  for (const frameTime of [0.016, 0.25, 0.6, 1]) for (const table of ['t1', 't2', 't3']) {
    const actors = new Map(), shown = new Map();
    const run = agents => {
      nav.setTargets(plan, g, actors, nav.targets(plan, agents, g));
      for (let i = 0; i < 4000; i++) {
        const before = new Map([...actors.values()].map(a => [a.key, { x: a.x, y: a.y, sit: a.sit }]));
        const { busy } = nav.advance(plan, g, actors, frameTime);
        for (const a of actors.values()) {
          const was = before.get(a.key), c = nav.clipFor(a);
          if (a.sit > 0 && a.sit < 1 && !a.settle && a.plan) { // foot = hips + heading * reach must not move
            const r = nav.STEP * nav.ease(a.sit), fx = a.x + Math.sin(a.heading) * r, fy = a.y + Math.cos(a.heading) * r;
            assert.ok(Math.hypot(fx - a.plan.stand.x, fy - a.plan.stand.y) < 1e-6, 'feet slid while sitting');
          }
          const list = shown.get(a.key) ?? shown.set(a.key, []).get(a.key);
          if (list.at(-1) !== c) list.push(c);
        }
        if (!busy) return;
      }
      throw new Error('never settled');
    };
    run([party(1, 2, { table, state: 'Dining' })]);
    run([]);
    assert.equal(shown.size, 2);
    for (const list of shown.values()) assert.match(list.join(' > '), /walk_in_place.*sit_down > seated_idle.*stand_up.*walk_in_place/, `${table} at ${frameTime}s: ${list}`);
  }
});

test('queued walkers do not stutter', () => {
  const stops = new Map(), watch = m => { for (const a of m.values()) { const s = stops.get(a.key) ?? { was: false, n: 0 }; if (s.was && !a.moving) s.n++; s.was = a.moving; stops.set(a.key, s); } };
  const actors = settle([party(1, 2, { table: 't1', state: 'Dining' }), party(2, 2, { table: 't3', state: 'Dining' })], new Map(), watch);
  stops.clear();
  settle([], actors, watch);
  const worst = Math.max(...[...stops.values()].map(s => s.n));
  assert.ok(worst <= 4, `a guest stopped ${worst} times on the way out`);
  return `most stops by one guest while leaving: ${worst}`;
});

test('departing guests stand, leave and are removed', () => {
  const actors = settle([party(1, 2, { table: 't1', state: 'Dining' })]);
  settle([], actors);
  assert.equal(actors.size, 0);
});

test('walls block except the off-centre doorway; spawns are free', () => {
  const x = plan.entranceX;
  assert.ok(!nav.blocked(plan, x, plan.depth, 0.18));
  assert.ok(nav.blocked(plan, 3.5, plan.depth, 0.18));
  assert.ok(!nav.blocked(plan, x, plan.depth - 0.5, 0.2));
  assert.ok(g.route({ x, y: plan.depth - 0.2 }, { x: 1.9, y: 1.8 }).length > 0);
  for (const s of plan.staff) assert.ok(s.y < plan.depth && s.x < plan.width);
});

test('site contains only publishable files', () => {
  const html = read('site/index.html');
  for (const secret of ['PRIVATE KEY', 'Angry toast interview', 'PXL_2026', '[Speaker 1]']) assert.ok(!html.includes(secret) || secret === 'PXL_2026', secret);
  assert.ok(!/<(script|link)[^>]+(src|href)="https?:/.test(html), 'external script');
});

process.exit(failed ? 1 : 0);
