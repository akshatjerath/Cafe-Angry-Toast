// Real headless-Chrome checks against the production build, served from a GitHub Pages-style subpath.
//   node tests/e2e.mjs            (run after npm run build)
// Screenshots, journey.webm and results.json go to review-screenshots/final/ (not published).
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { serve, browser, PAGE } from './browser.mjs';

const OUT = fileURLToPath(new URL('../review-screenshots/final/', import.meta.url));
mkdirSync(OUT, { recursive: true });
const results = [];
const check = (name, pass, evidence) => { results.push({ name, pass: !!pass, evidence }); console.log(pass ? 'PASS' : 'FAIL', name, JSON.stringify(evidence)); };

const server = await serve(), b = await browser();
const { evaluate } = b;
await b.send('Page.addScriptToEvaluateOnNewDocument', { source: PAGE });

async function load(query = '') {
  await b.goto(server.url + query);
  await evaluate(`QA.until(() => QA.view().clips().available.staff && !document.querySelector('.asset-status')?.textContent)`);
  await evaluate(`(async () => { QA.button('Pause day')?.click(); await QA.wait(300); })()`);
}

// ---- one party: arrive, walk, wait, sit, order ready, leave ----
const START = `(async () => {
  // send demo-day groups home first, so the pair under test is the only queue
  for (const g of [...window.CafeShell.data.guests]) await window.CafeShell.dispatch('Customer left', { guest: g.id });
  await QA.wait(300);
  const before = new Set(QA.view().clips().guests.map(p => p.key));
  window.J = { log: {}, keys: [] };
  J.record = () => { for (const p of QA.view().clips().guests) if (J.keys.includes(p.key)) J.log[p.key] = p.history.join(' > '); };
  J.timer = setInterval(J.record, 30);
  await QA.act('Customer arrived', t => t === 'Dine-in', 2);
  await QA.until(() => { J.keys = QA.view().clips().guests.map(p => p.key).filter(k => !before.has(k)); return J.keys.length === 2; });
})()`;
const mine = `QA.view().clips().guests.filter(p => J.keys.includes(p.key))`;
const WAITED = `QA.until(() => ${mine}.every(p => p.playing === 'seated_idle' && p.history.includes('walk_in_place')), 90000)`;
const ORDER = `(async () => { await QA.act('New order', t => /2 guests/.test(t)); return QA.until(() => QA.view().clips().staff.every(s => s.playing === 'staff_work'), 15000); })()`;
const SEAT = `(async () => {
  const free = await QA.act('Customer seated', t => /2 guests|Table \\d · 2 seats/.test(t));
  const ok = await QA.until(() => ${mine}.every(p => p.playing === 'seated_idle') && QA.view().debug().actors.filter(a => J.keys.includes(a.key)).every(a => a.seat?.startsWith('t')), 120000);
  const table = QA.view().debug().actors.find(a => J.keys.includes(a.key))?.seat?.split('.')[0];
  return { ok: !!ok, table, picked: free };
})()`;
const READY = `(async () => {
  for (let i = 0; i < 12; i++) { const picked = await QA.act('Order ready'); if (!picked || !picked.length) break; }
  for (let i = 0; i < 12; i++) { const picked = await QA.act('Order collected'); if (!picked || !picked.length) break; }
  return !!(await QA.until(() => QA.view().clips().staff.every(s => s.playing === 'idle_standing'), 20000));
})()`;
const LEAVE = `(async () => {
  await QA.act('Customer left', t => /2 guests/.test(t));
  const gone = await QA.until(() => { J.record(); return !${mine}.length; }, 120000);
  clearInterval(J.timer);
  return { gone: !!gone, histories: Object.values(J.log) };
})()`;
const FULL = /walk_in_place.*sit_down > seated_idle.*stand_up.*walk_in_place.*sit_down > seated_idle.*stand_up.*walk_in_place/; // chair, then table
const Z = { t1: 6.45, t2: 4.95, t3: 3.45 };

async function journey(label, between = async () => {}) {
  await evaluate(START);
  check(`${label}: arrival walks, then waits on the chairs`, await evaluate(WAITED), await evaluate(`${mine}.map(p => p.playing)`));
  await between('waiting');
  check(`${label}: staff work while an order is preparing`, await evaluate(ORDER), await evaluate(`QA.view().clips().staff.map(s => s.playing)`));
  const seat = await evaluate(SEAT);
  check(`${label}: both walk in and sit`, seat.ok, seat);
  await between('seated', seat.table);
  check(`${label}: staff return to idle when nothing is preparing`, await evaluate(READY), await evaluate(`QA.view().clips().staff.map(s => s.playing)`));
  const left = await evaluate(LEAVE);
  check(`${label}: both stand up, walk out and are removed`, left.gone && left.histories.length === 2 && left.histories.every(h => FULL.test(h)), left);
  await between('left');
}

try {
  await b.size(1194, 834);
  await load('?mode=tab');
  const gpu = await evaluate(`(() => { const g = document.createElement('canvas').getContext('webgl2'); return g.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL); })()`);

  await journey('Tab', async (stage, table) => {
    if (table) await evaluate(`QA.view().look(1.14, ${Z[table] ?? 3.77}, 0, 0, 4)`);
    await b.shot(`${OUT}tab-${stage}.png`);
    if (table) await evaluate(`QA.view().look(2.55, 4.1, 0, 0, 1)`);
  });

  await load('?mode=vr');
  await journey('VR walkthrough', async (stage, table) => {
    await evaluate(table ? `QA.view().look(2.7, ${(Z[table] ?? 3.77) + 1.1}, 0.95, -0.45)` : `QA.view().look(2.55, 7.9, 0, -0.18)`);
    await b.shot(`${OUT}vr-${stage}.png`);
    if (table) {
      await evaluate(`QA.view().look(3.2, ${Z[table] ?? 3.77}, 1.5708, -0.4)`); // from the side
      await b.shot(`${OUT}vr-seated-side.png`);
    }
  });

  // ---- throttled rendering: one frame every 600 ms and every 1000 ms, three sit/leave cycles each ----
  for (const ms of [600, 1000]) {
    await load('?mode=tab');
    const cycles = [];
    for (let i = 0; i < 3; i++) {
      await evaluate(`window.__slow = 0`);
      await evaluate(START); await evaluate(WAITED);
      await evaluate(`window.__slow = ${ms}`);
      const seat = await evaluate(SEAT), left = await evaluate(LEAVE);
      cycles.push({ seated: seat.ok, gone: left.gone, standUp: left.histories.filter(h => /sit_down > seated_idle > (idle_standing > )?stand_up.*walk_in_place/.test(h)).length });
    }
    check(`Throttled ${ms} ms frames: seated > stand_up > walk shown for both guests, 3 cycles`, cycles.every(c => c.seated && c.gone && c.standUp === 2), cycles);
  }

  // ---- side view of the sit-down itself ----
  await load('?mode=vr');
  await evaluate(START); await evaluate(WAITED);
  await evaluate(`QA.act('Customer seated', t => /2 guests|Table 3 · 2 seats/.test(t))`);
  await evaluate(`QA.until(() => ${mine}.some(p => p.playing === 'sit_down'), 90000)`);
  await evaluate(`window.__slow = 100000; QA.view().look(2.9, 5.0, 1.5708, -0.45)`);
  await b.shot(`${OUT}vr-sitting-down-side.png`);
  await evaluate(`clearInterval(J.timer)`);

  // ---- mode switch and quality selector, iPad landscape and portrait ----
  for (const [name, w, h] of [['landscape', 1194, 834], ['portrait', 834, 1194]]) for (const mode of ['tab', 'general']) {
    await b.size(w, h);
    await load(`?mode=${mode}`);
    const layout = await evaluate(`(() => {
      const box = e => e.getBoundingClientRect(), bar = box(document.querySelector('.mode-switch'));
      const hit = [...document.querySelectorAll('.topbar *')].filter(e => !e.children.length || /BUTTON|SELECT/.test(e.tagName))
        .filter(e => { const r = box(e); return r.width && r.height && r.left < bar.right && r.right > bar.left && r.top < bar.bottom && r.bottom > bar.top; }).map(e => e.textContent.trim().slice(0, 30) || e.tagName);
      const controls = [...document.querySelectorAll('.mode-switch button, .mode-switch select')].map(e => ({ t: e.tagName === 'SELECT' ? 'quality' : e.textContent, w: Math.round(box(e).width), h: Math.round(box(e).height), clipped: e.scrollWidth > e.clientWidth + 1 }));
      return { overlap: hit, inside: bar.left >= 0 && bar.right <= innerWidth, sideways: document.documentElement.scrollWidth - innerWidth, controls };
    })()`);
    const small = mode === 'tab' ? 44 : 40;
    check(`Switch + quality, ${mode} ${name} ${w}x${h}`, !layout.overlap.length && layout.inside && layout.sideways <= 0 && layout.controls.every(c => c.h >= small && c.w >= 40 && !c.clipped), layout);
    await b.shot(`${OUT}${mode}-${name}.png`);
  }
  await b.size(834, 1194); await load('?mode=tab');
  const levels = [];
  for (const q of ['low', 'high', 'auto']) levels.push(await evaluate(`(async () => { const s = document.getElementById('detail-level'); QA.set(s, '${q}'); await QA.wait(1500); return ['${q}', QA.view().profile, s.value]; })()`));
  check('Quality selector changes the 3D profile', levels[0][1] === 'low' && levels[1][1] === 'high' && levels[2][1] === 'standard', levels);

  // ---- GitHub Pages-style subpath, refresh ----
  await b.size(1194, 834);
  await evaluate(`localStorage.removeItem('flow-display')`);
  for (const pass of ['first load', 'refresh', 'refresh again']) {
    server.requests.length = 0;
    await b.send('Network.enable'); await b.send('Network.setCacheDisabled', { cacheDisabled: true });
    if (pass === 'first load') await load('?mode=tab');
    else {
      if (pass === 'refresh again') { await b.goto(server.url); await evaluate(`QA.until(() => QA.view().clips().available.staff)`); server.requests.length = 0; } // no query: the saved mode must come back
      await b.reload();
      await evaluate(`QA.until(() => QA.view().clips().available.staff)`);
    }
    await evaluate(`QA.wait(800)`);
    const glb = server.requests.filter(r => r[1].endsWith('.glb'));
    const bad = server.requests.filter(r => r[0] !== 200 && r[1] !== '/favicon.ico');
    const mode = await evaluate(`document.documentElement.dataset.mode`);
    check(`Subpath ${server.url.replace(/^http:\/\/[^/]+/, '')}: ${pass}`, glb.length === 11 && !bad.length && mode === 'tab', { glb: glb.length, bad, mode, status: await evaluate(`document.querySelector('.asset-status')?.textContent ?? ''`) });
  }

  // ---- recording of the connected journey (Tab, then walkthrough, then back) ----
  await load('?mode=tab');
  const frames = [];
  b.on('Page.screencastFrame', f => { frames.push({ at: f.metadata.timestamp, data: f.data }); b.send('Page.screencastFrameAck', { sessionId: f.sessionId }); });
  await b.send('Page.startScreencast', { format: 'jpeg', quality: 60, maxWidth: 1194, maxHeight: 834 });
  await evaluate(START); await evaluate(WAITED); await evaluate(ORDER);
  const seat = await evaluate(SEAT);
  await evaluate(`(async () => { await QA.wait(1500); document.getElementById('mode-vr').click(); await QA.until(() => document.querySelector('.vr-stage')?.cafe.clips().available.staff); QA.view().look(2.7, ${(Z[seat.table] ?? 3.77) + 1.1}, 0.95, -0.45); await QA.wait(3500); document.getElementById('mode-tab').click(); await QA.wait(800); })()`);
  await evaluate(READY); await evaluate(LEAVE); await evaluate(`QA.wait(1000)`);
  await b.send('Page.stopScreencast');

  const kept = frames.filter((f, i) => i === 0 || f.at - frames[i - 1].at > 0 ).reduce((list, f) => (!list.length || f.at - list.at(-1).at >= 0.1 ? [...list, f] : list), []);
  await b.goto('about:blank');
  await evaluate(`(() => { const c = document.createElement('canvas'); c.width = 1194; c.height = 834; document.body.append(c);
    const stream = c.captureStream(0), rec = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp9', videoBitsPerSecond: 2500000 });
    const chunks = []; rec.ondataavailable = e => chunks.push(e.data);
    window.R = { g: c.getContext('2d'), track: stream.getVideoTracks()[0], rec, chunks }; rec.start(); })()`);
  for (let i = 0; i < kept.length; i++) {
    const hold = Math.min(1.5, (kept[i + 1]?.at ?? kept[i].at + 1) - kept[i].at);
    await evaluate(`(async () => { const img = new Image(); img.src = 'data:image/jpeg;base64,${kept[i].data}'; await img.decode(); const t = performance.now();
      R.g.drawImage(img, 0, 0, 1194, 834); R.track.requestFrame(); await new Promise(r => setTimeout(r, Math.max(0, ${hold * 1000} - (performance.now() - t)))); R.track.requestFrame(); })()`);
  }
  const video = await evaluate(`new Promise(done => { R.rec.onstop = async () => { const blob = new Blob(R.chunks, { type: 'video/webm' });
    const v = document.createElement('video'); v.src = URL.createObjectURL(blob); await new Promise(r => v.onloadedmetadata = r);
    if (!isFinite(v.duration)) { v.currentTime = 1e7; await new Promise(r => v.ontimeupdate = r); }
    const fr = new FileReader(); fr.onload = () => done({ seconds: v.duration, width: v.videoWidth, data: fr.result.split(',')[1] }); fr.readAsDataURL(blob); }; R.rec.stop(); })`);
  writeFileSync(`${OUT}journey.webm`, Buffer.from(video.data, 'base64'));
  check('Screen recording saved and playable', video.seconds > 10 && video.width === 1194, { seconds: Math.round(video.seconds), frames: kept.length, kB: Math.round(video.data.length * 0.75 / 1024) });

  check('No uncaught page errors', !b.errors.length, b.errors.slice(0, 5));
  writeFileSync(`${OUT}results.json`, JSON.stringify({ when: new Date().toISOString(), gpu, browser: 'headless Chrome on Windows 11', results }, null, 2));
} finally {
  await b.close(); server.close();
}
const failed = results.filter(r => !r.pass).length;
console.log(`${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
