// Pure layout maths: footprints, seat anchors, walkable grid, spots, actor movement.
// Plan axes: x = left to right seen from the street, y = far end to street. In 3D: X = x, Z = y, Y = up.
export const SEAT_H = 0.46; // modelling assumption, not measured
export const TABLE_H = 0.74;
export const CHAIR_DX = 0.25; // chair centre beyond the table's +x edge (from the iPad build)
export const SPACING = 0.45; // minimum centre distance between standing people
export const ROOMY = 0.65; // preferred distance while there is floor to spare

export const size = p => (p.rotation % 180 ? { w: p.h, h: p.w } : { w: p.w, h: p.h });

// Same rule as the app's dn(): a table's footprint includes its +x chairs.
export function footprint(p) {
  const { w, h } = size(p);
  const extra = p.kind === 'table' && p.seats > 0 && !p.benchOnly ? 0.47 : 0;
  return { x: p.x + extra / 2, y: p.y, w: w + extra, h };
}

export function seatAnchors(layout, table) {
  const { w, h } = size(table);
  const rows = Math.ceil(table.seats / 2);
  const bench = layout.pieces.find(p => p.kind === 'bench');
  const out = [];
  if (table.benchOnly) { // places side by side on the long bench, 0.42 apart, facing the table
    for (let i = 0; i < table.seats; i++) out.push({
      id: `${table.id}.s${i + 1}`, table: table.id, type: 'banquette',
      x: +(bench.x + bench.w / 2 - 0.15).toFixed(3), y: +(table.y + (i - (table.seats - 1) / 2) * 0.42).toFixed(3),
      height: SEAT_H, facing: [1, 0], side: i < table.seats / 2 ? -1 : 1,
    });
    return out;
  }
  for (let i = 0; i < table.seats; i++) {
    const row = Math.floor(i / 2), chair = i % 2 === 0;
    const y = table.y - h / 2 + ((row + 0.25) * h) / rows;
    // Banquette place only if the banquette is on this table's -x side; otherwise a chair on that side.
    const benchX = bench && bench.x < table.x ? bench.x + 0.1 : table.x - w / 2 - CHAIR_DX;
    out.push({
      id: `${table.id}.s${i + 1}`, table: table.id,
      type: chair ? 'chair' : 'banquette',
      x: +(chair ? table.x + w / 2 + CHAIR_DX : benchX).toFixed(3), y: +y.toFixed(3),
      height: SEAT_H, facing: chair ? [-1, 0] : [1, 0], side: row === 0 ? -1 : 1,
    });
  }
  return out;
}

// waiting sitters are drawn 8 cm along, off the kitchen partition, which real shoulders would otherwise enter
export const waitSeats = layout => (layout.waitSeats ?? []).map((s, i) => ({ id: `wait.s${i + 1}`, type: 'stool', x: s.x, y: s.y + 0.08, height: SEAT_H, facing: [1, 0], side: 0 }));

export const solids = layout => layout.pieces.filter(p => p.kind !== 'zone' || p.role === 'staff').map(footprint);
const doorX = layout => layout.entranceX ?? layout.width / 2;

export function blocked(layout, x, y, radius, boxes = solids(layout)) {
  if (x < radius || y < radius || x > layout.width - radius) return true;
  const doorHalf = layout.entrance / 2 - radius;
  // street wall: only the doorway lets you through
  if (y > layout.depth - radius && (y < layout.depth + radius ? Math.abs(x - doorX(layout)) > doorHalf : false)) return true;
  return boxes.some(b => Math.abs(x - b.x) < b.w / 2 + radius && Math.abs(y - b.y) < b.h / 2 + radius);
}

const CELL = 0.1;
export function grid(layout, radius = 0.2) {
  const cols = Math.ceil(layout.width / CELL), rows = Math.ceil(layout.depth / CELL);
  const boxes = solids(layout);
  const point = i => ({ x: ((i % cols) + 0.5) * CELL, y: (Math.floor(i / cols) + 0.5) * CELL });
  const open = Array.from({ length: cols * rows }, (_, i) => {
    const p = point(i);
    return !blocked(layout, p.x, p.y, radius, boxes);
  });
  const nearest = at => {
    let best = -1, d = Infinity;
    open.forEach((ok, i) => {
      if (!ok) return;
      const p = point(i), q = (p.x - at.x) ** 2 + (p.y - at.y) ** 2;
      if (q < d) { d = q; best = i; }
    });
    return best;
  };
  // cheapest route over open cells; cells beside a standing person cost far more, so people walk round when they can
  const route = (from, to, others = []) => {
    const a = nearest(from), b = nearest(to);
    if (a < 0 || b < 0) return [];
    const toll = open.map((ok, i) => {
      if (!ok || !others.length) return 1;
      const p = point(i);
      return others.some(o => Math.hypot(o.x - p.x, o.y - p.y) < SPACING) ? 40 : 1;
    });
    const cost = new Array(open.length).fill(Infinity), prev = new Int32Array(open.length).fill(-1), buckets = [[a]];
    cost[a] = 0;
    for (let d = 0; d < buckets.length && !(cost[b] <= d); d++) {
      for (const c of buckets[d] ?? []) {
        if (cost[c] !== d) continue;
        const cx = c % cols;
        for (const n of [cx > 0 ? c - 1 : -1, cx < cols - 1 ? c + 1 : -1, c - cols, c + cols]) {
          if (n < 0 || n >= open.length || !open[n] || d + toll[n] >= cost[n]) continue;
          cost[n] = d + toll[n]; prev[n] = c; (buckets[cost[n]] ??= []).push(n);
        }
      }
    }
    if (cost[b] === Infinity) return [];
    const path = [];
    for (let c = b; c !== a; c = prev[c]) path.unshift(point(c));
    return path;
  };
  return { open, point, nearest, route, depth: layout.depth };
}

// `count` open standing spots, nearest to `at`, each at least SPACING from every spot in `taken`.
export function spots(g, at, count, taken, apart = SPACING) {
  const cells = [];
  g.open.forEach((ok, i) => { if (ok) { const p = g.point(i); cells.push([Math.hypot(p.x - at.x, p.y - at.y), p]); } });
  cells.sort((a, b) => a[0] - b[0]);
  const out = [];
  for (const [, p] of cells) { // spots stay clear of the doorway
    if (out.length === count) break;
    const betweenSeats = p.x < 1.5 && p.y > 2.5; // keep the way to every seat open
    if (!betweenSeats && p.y < g.depth - 0.8 && taken.every(t => Math.hypot(t.x - p.x, t.y - p.y) >= apart)) { out.push(p); taken.push(p); }
  }
  return out;
}

const zoneAt = (layout, role, fx, fy) => layout.pieces.find(p => p.role === role) ?? { x: layout.width * fx, y: layout.depth * fy };

// Turns operational groups into one target per rendered person. Never invents groups, states or timers.
export function targets(layout, agents, g = grid(layout)) {
  const taken = [], out = [], used = new Map(), chairs = waitSeats(layout);
  for (const a of agents) {
    const table = a.table && layout.pieces.find(p => p.id === a.table);
    const seated = table && a.state !== 'Waiting for a seat';
    const seats = seated ? seatAnchors(layout, table) : [];
    const from = used.get(a.table) ?? 0;
    const here = seats.slice(from, from + a.size);
    if (seated) used.set(a.table, from + here.length);
    const zone = a.state === 'Collecting an order' ? zoneAt(layout, 'pickup', 0.66, 0.28)
      : a.state === 'Waiting to order' || a.state === 'Ordering' || a.type === 'Takeaway' ? zoneAt(layout, 'order', 0.66, 0.56)
      : a.state === 'Leaving' ? { x: layout.width / 2, y: layout.depth - 0.3 }
      : zoneAt(layout, 'wait', 0.5, 0.77);
    // extra members of an over-capacity group stand and wait
    // the first people waiting for a table use the three waiting chairs, in queue order
    if (!seated && a.type === 'Dine-in' && a.state === 'Waiting for a seat') here.push(...chairs.splice(0, a.size));
    const standing = spots(g, zone, a.size - here.length, taken, ROOMY);
    standing.push(...spots(g, zone, a.size - here.length - standing.length, taken));
    for (let m = 0; m < a.size; m++) {
      const seat = here[m], spot = seat ?? standing[m - here.length];
      if (!spot) continue; // room is physically full: the dashboard still counts them
      out.push({ key: `${a.id}:${m}`, group: a.id, x: spot.x, y: spot.y, seat: seat ?? null, type: a.type });
    }
  }
  return out;
}

export const WALK_SPEED = 1.2;
const ROOM_TO_MOVE = 2.4;
export const door = layout => ({ x: doorX(layout), y: layout.depth - 0.2 });

// Advance actors toward their targets. Mutates `actors` (Map key -> actor).
export function setTargets(layout, g, actors, list) {
  const wanted = new Set(list.map(t => t.key));
  // new arrivals are queued farthest-first, so nobody has to walk through someone already waiting by the door
  const far = t => Math.hypot(t.x - door(layout).x, t.y - door(layout).y);
  for (const t of [...list].sort((p, q) => far(q) - far(p))) {
    let a = actors.get(t.key);
    if (!a) { a = { key: t.key, x: door(layout).x, y: door(layout).y, heading: Math.PI, sit: 0, settle: 0, path: [], phase: 0, moving: false, queued: true }; actors.set(t.key, a); }
    const same = a.goal && Math.hypot(a.goal.x - t.x, a.goal.y - t.y) < 0.01 && !a.leaving;
    a.type = t.type; a.seat = t.seat; a.leaving = false;
    if (!same) { a.goal = { x: t.x, y: t.y }; a.path = null; }
  }
  for (const a of actors.values()) if (!wanted.has(a.key) && !a.leaving) { a.leaving = true; a.seat = null; a.goal = door(layout); a.path = null; }
}

// Getting into a seat without passing through furniture. Guests walk through the gap between tables to `stand`,
// sit down there (feet planted, hips moving back onto the seat), then settle: swivel round on a chair, or
// shuffle along the banquette. Leaving runs the same steps backwards.
export const STEP = 0.43; // feet are this far in front of the hips when seated
export const ease = t => t * t * (3 - 2 * t); // same easing as the sit_down clip
export function seatMove(layout, seat) {
  const table = layout.pieces.find(p => p.id === seat.table);
  const final = Math.atan2(seat.facing[0], seat.facing[1]);
  const end = { x: seat.x, y: seat.y };
  if (seat.type === 'stool') { // nothing in front of a waiting chair: sit straight down
    const stand = { x: seat.x + STEP, y: seat.y };
    return { end, sit: end, stand, via: { x: layout.aisleX ?? 2.35, y: seat.y }, h0: final, h1: final, seconds: 0.05 };
  }
  // `via` makes the last steps run along the gap, so a swinging leg points past the furniture, not into it
  if (seat.type === 'chair') { // approach beside the chair, sitting slightly forward so arms clear the backrest
    const sit = { x: seat.x - 0.07, y: seat.y }, stand = { x: sit.x, y: seat.y + seat.side * STEP };
    return { end, sit, stand, via: { x: layout.aisleX ?? 2.35, y: stand.y }, h0: Math.atan2(0, seat.side), h1: final, seconds: 0.5 };
  }
  const y = table.y + seat.side * 0.62; // clear of the round table top
  const sit = { x: seat.x + 0.1, y }, stand = { x: sit.x + STEP, y };
  return { end, sit, stand, via: { x: layout.aisleX ?? 2.35, y }, h0: final, h1: final, seconds: Math.abs(y - seat.y) / 0.6 };
}

// Where the hips are and which way the body faces, for a given sit/settle progress.
export function place(a) {
  const m = a.plan;
  if (a.settle > 0) {
    const k = ease(a.settle), turn = Math.atan2(Math.sin(m.h1 - m.h0), Math.cos(m.h1 - m.h0));
    a.x = m.sit.x + (m.end.x - m.sit.x) * k; a.y = m.sit.y + (m.end.y - m.sit.y) * k; a.heading = m.h0 + turn * k;
  } else {
    const k = ease(a.sit);
    a.x = m.stand.x + (m.sit.x - m.stand.x) * k; a.y = m.stand.y + (m.sit.y - m.stand.y) * k; a.heading = m.h0;
  }
}

// Which realistic model plays an actor key ("group:member"): same person every time, a party's members differ,
// and children are only ever the third or later member, never someone on their own. `used` = ids already on screen:
// the least-shown face wins, so nobody appears twice while another is unused.
export function visitorFor(list, key, used = []) {
  const at = key.lastIndexOf(':'), member = +key.slice(at + 1);
  const seed = [...key.slice(0, at)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 0);
  const kids = list.filter(v => v.kid), pool = member >= 2 && kids.length ? kids : list.filter(v => !v.kid);
  const shown = v => used.filter(id => id === v.id).length;
  const order = pool.map((_, i) => pool[(seed + member + i) % pool.length]);
  return order.reduce((best, v) => (shown(v) < shown(best) ? v : best));
}

// tables with someone fully seated: only these show a takeaway box and cup
export const servedTables = actors => new Set([...actors].filter(a => a.sit >= 1 && a.seat?.table).map(a => a.seat.table));

// walking out with a takeaway cup and bag
export const carries = a => !!a.leaving && (a.type === 'Takeaway' || a.type === 'Delivery');

// a seated guest lifts their cup for 4 s out of every 14, each starting at their own moment
export const SIP = 4, SIP_EVERY = 14;
export const sipping = (key, seconds) => (seconds + [...key].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 997, 0)) % SIP_EVERY < SIP;

// Which animation clip an actor's operational movement calls for.
export const clipFor = a => a.moving ? 'walk_in_place' : a.sit >= 1 ? 'seated_idle' : a.sit > 0 ? (a.rising ? 'stand_up' : 'sit_down') : 'idle_standing';

// Advance by real elapsed time in small steps, but stop early whenever someone starts, is part-way through, or finishes
// sitting or standing, so a delayed frame can never jump over a transition: it is drawn before time moves on.
export function advance(layout, g, actors, dt) {
  let busy = false, spent = 0;
  for (let left = dt; left > 1e-6; left -= 0.05) {
    const before = [...actors.values()].map(a => [a, clipFor(a)]);
    const s = Math.min(0.05, left);
    busy = step(layout, g, actors, s); spent += s;
    const changed = before.some(([a, c]) => { const now = clipFor(a); return now !== c && /sit|stand_up|seated/.test(now + c); });
    const midway = spent > 0.099 && [...actors.values()].some(a => (a.sit > 0 && a.sit < 1) || (a.settle > 0 && a.settle < 1));
    if (changed || midway) break;
  }
  return { busy, spent };
}

// ---- walkthrough movement ----
export const EYE = 1.6, SEATED_EYE = 1.15, GLIDE = 1.3; // metres, metres, metres per second
// Places to jump to. yaw 0 looks toward the kitchen; -PI/2 looks toward the counter side.
export function viewpoints(layout) {
  const door = layout.entranceX ?? layout.width / 2, d = layout.depth;
  return [
    { id: 'A', name: 'Outside', x: door, y: d + 1.9, yaw: 0 },
    { id: 'B', name: 'Door', x: door, y: d - 0.7, yaw: 0 },
    { id: 'C', name: 'Till', x: 1.95, y: 3.0, yaw: -Math.PI / 2 },
    { id: 'D', name: 'Bench', x: 0.36, y: 5.55, yaw: -Math.PI / 2, seated: true },
  ];
}
export const walkable = (layout, x, y, boxes = solids(layout)) => x > 0.15 && x < layout.width - 0.15 && y < layout.depth + 2.5 && !blocked(layout, x, y, 0.14, boxes);
// One gliding step: blocked directions are dropped one at a time, so you slide along a wall instead of stopping.
// From a spot that is itself solid (sitting on the bench) any step is allowed, so you can always get up.
export function glide(layout, x, y, dx, dy, boxes = solids(layout)) {
  const stuck = !walkable(layout, x, y, boxes);
  const ok = (a, b) => stuck || walkable(layout, a, b, boxes);
  if (ok(x + dx, y)) x += dx;
  if (ok(x, y + dy)) y += dy;
  return { x, y };
}

export const APART = 0.44; // closer than this and two bodies visibly merge
// Nudges people apart, never into furniture. Only someone standing with nowhere to go is moved: walkers and people
// heading for a seat keep their planned path, so the bystander makes way.
function separate(layout, all, dt, boxes = solids(layout)) {
  const free = a => !a.queued && !a.sit && !a.seat && !a.moving && !a.leaving;
  const up = all.filter(a => !a.queued && !a.sit); // walkers count too: whoever is standing still steps aside for them
  let moved = false;
  for (let i = 0; i < up.length; i++) for (let j = i + 1; j < up.length; j++) {
    const p = up[i], q = up[j];
    let dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy);
    if (d >= APART || !(free(p) || free(q))) continue;
    if (d < 1e-3) { dx = Math.cos(i * 2.4 + j); dy = Math.sin(i * 2.4 + j); d = 1; } else { dx /= d; dy /= d; }
    const push = (APART - Math.hypot(q.x - p.x, q.y - p.y)) * Math.min(1, dt * 8) / (free(p) && free(q) ? 2 : 1);
    for (const [a, sign] of [[p, -1], [q, 1]]) {
      if (!free(a)) continue;
      // straight away from the other person, or sideways if that way is furniture
      for (const [ux, uy] of [[sign * dx, sign * dy], [-dy * sign, dx * sign], [dy * sign, -dx * sign]]) {
        const x = a.x + ux * push, y = a.y + uy * push;
        if (blocked(layout, x, y, 0.15, boxes)) continue;
        a.x = x; a.y = y; moved ||= push > 0.002;
        break;
      }
    }
  }
  return moved;
}

// Walk into the seat, then sit down on the spot.
export function step(layout, g, actors, dt) {
  let busy = false;
  const all = [...actors.values()];
  // people already mid-move keep the floor; others start only when no mover is near
  const walkers = all.filter(a => !a.queued && a.active);
  const clear = a => walkers.every(w => w === a || Math.hypot(w.x - a.x, w.y - a.y) >= ROOM_TO_MOVE);
  for (const a of all) {
    if (a.queued) { // outside: come through the door one at a time
      busy = true;
      a.held = (a.held ?? 0) + dt; // never let someone standing by the door lock everyone out
      if (!clear(a) || (a.held < 6 && all.some(o => o !== a && !o.queued && Math.hypot(o.x - a.x, o.y - a.y) < SPACING))) continue;
      a.queued = false;
    }
    // shortcut: movers keep well apart instead of steering round each other; use reciprocal avoidance if crowds lag the dashboard
    const changing = !a.path || a.path.length || (a.sit > 0 && a.sit < 1) || (a.seat && (a.sit < 1 || a.settle < 1)) || a.leaving;
    if (changing) {
      const first = walkers.indexOf(a);
      // once stopped, wait for a real gap before setting off again, or queued walkers stutter step by step
      const gap = a.blocked ? ROOM_TO_MOVE + 0.5 : ROOM_TO_MOVE;
      const near = w => w !== a && Math.hypot(w.x - a.x, w.y - a.y) < gap;
      a.blocked = (first < 0 ? walkers : walkers.slice(0, first)).some(near);
      if (a.blocked) { a.moving = false; busy = true; continue; }
      if (first < 0) { walkers.push(a); if (a.path?.length && !a.sit) a.path = null; } // re-route around whoever is standing now
    }
    if (a.sit > 0 && !a.path) { // new destination while seated: undo the settle, then stand up
      if (a.settle > 0) a.settle = Math.max(0, a.settle - dt / a.plan.seconds);
      else { a.sit = Math.max(0, a.sit - dt * 2.5); a.rising = true; }
      if (!a.sit) a.exit = [{ ...a.plan.via }];
      place(a);
      a.active = true; a.moving = false; busy = true; continue;
    }
    if (!a.path) {
      a.plan = a.seat ? seatMove(layout, a.seat) : null;
      const to = a.plan ? a.plan.via : a.goal;
      const others = all.filter(o => o !== a && !o.moving && !o.queued);
      // someone who has just stood up leaves along the same gap they came in by
      const out = a.exit ?? [];
      const from = out.at(-1) ?? a;
      const arrived = a.plan ? Math.hypot(a.plan.stand.x - a.x, a.plan.stand.y - a.y) < 0.01 : Math.hypot(to.x - a.x, to.y - a.y) < 0.01;
      a.path = arrived ? [] : g.route(from, to, others);
      if (a.path.length) a.path[a.path.length - 1] = { ...to };
      if (a.plan && !arrived) a.path.push({ ...a.plan.stand });
      if (!arrived) a.path.unshift(...out);
      a.exit = null;
    }
    const next = a.path[0];
    if (next) {
      const dx = next.x - a.x, dy = next.y - a.y, d = Math.hypot(dx, dy);
      const move = Math.min(d, WALK_SPEED * dt);
      busy = true; a.active = true;
      if (d > 1e-6) { a.x += (dx / d) * move; a.y += (dy / d) * move; a.heading = Math.atan2(dx, dy); }
      a.phase += move; a.moving = true; a.rising = false;
      if (move >= d) a.path.shift();
      continue;
    }
    a.moving = false; a.active = false;
    if (a.seat && (a.sit < 1 || a.settle < 1)) {
      a.plan ??= seatMove(layout, a.seat);
      if (a.sit < 1) { a.sit = Math.min(1, a.sit + dt * 2.5); a.rising = false; }
      else a.settle = Math.min(1, a.settle + dt / a.plan.seconds);
      place(a);
      a.active = a.settle < 1; busy = true;
    }
    if (a.leaving) actors.delete(a.key);
  }
  return separate(layout, [...actors.values()], dt) || busy;
}
