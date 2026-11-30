// Sales page: empty state, import, bad file, Tab fit.  node tests/sales-ui.mjs
import { serve, browser, PAGE } from './browser.mjs';
const OUT = 'review-screenshots/qa/after/', site = await serve(), b = await browser();
let failed = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${ok ? '' : JSON.stringify(detail)}`); failed += !ok; };
const text = () => b.evaluate(`document.querySelector('.sales').innerText`);
const give = csv => b.evaluate(`(async () => { const i = document.querySelector('[data-file]'), d = new DataTransfer(); d.items.add(new File([${JSON.stringify(csv)}], 'test-fixture.csv', { type: 'text/csv' })); i.files = d.files; i.dispatchEvent(new Event('change', { bubbles: true })); await QA.wait(600); })()`);
try {
  await b.send('Page.addScriptToEvaluateOnNewDocument', { source: PAGE });
  await b.size(1194, 834); await b.goto(site.url + 'vr/');
  check('headset link opens the walkthrough', await b.evaluate(`new Promise(r => setTimeout(r, 4000)).then(() => !!document.querySelector('.vr-preview'))`));
  await b.goto(site.url + '?mode=tab');
  await b.evaluate(`QA.until(() => !!document.querySelector('nav button[aria-label="Sales"]')).then(Boolean)`);
  await b.evaluate(`(async () => { document.querySelector('nav button[aria-label="Sales"]').click(); await QA.until(() => !!document.querySelector('.sales .figure')); })()`);
  let t = await text();
  check('simulated view is labelled', /Simulated/.test(t) && /Not real takings/.test(t), t);
  await b.evaluate(`(async () => { const s = window.CafeShell; const id = await s.checkIn('Takeaway', 1); await s.dispatch('New order', { guest: id, channel: 'Till', items: 'Latte' }); await QA.wait(600); })()`);
  t = await text();
  check('demo orders and the placed order are all priced', /1 placed here/.test(t), t);
  await b.shot(OUT + 'sales-simulated.png');
  await b.evaluate(`(async () => { const s = document.querySelector('[data-source]'); QA.set(s, 'file'); await QA.wait(600); })()`);
  t = await text();
  check('empty state shows dashes, no money', /No file imported/.test(t) && !/₹/.test(t), t);
  await b.shot(OUT + 'sales-empty.png');
  // made-up rows for this test only, in a throwaway browser profile
  await give('time,order,type,amount,status,items\n2026-11-30 09:15,1,Dine-in,200,paid,Test item A x2\n2026-11-30 11:00,2,Takeaway,100,paid,Test item B\n2026-11-30 11:20,3,Delivery,50,refunded,Test item B\n');
  t = await text();
  check('import shows figures and source', /₹350/.test(t) && /test-fixture\.csv/.test(t) && /last updated/.test(t), t);
  await b.shot(OUT + 'sales-with-test-fixture.png');
  await give('time,order,type,amount,status\n2026-11-30 09:15,1,Dine-in,oops,paid\n');
  t = await text();
  check('bad file is rejected and old figures stay', /Row 2/.test(t) && /₹350/.test(t), t);
  for (const [w, h] of [[1194, 834], [834, 1194]]) {
    await b.size(w, h); await b.evaluate(`QA.wait(500)`);
    check(`no sideways scroll at ${w}x${h}`, await b.evaluate(`document.documentElement.scrollWidth <= innerWidth`));
  }
  await b.size(1194, 834); await b.goto(site.url + '?mode=tab');
  await b.evaluate(`QA.until(() => [...document.querySelectorAll('.day-controls option')].some(o => o.textContent === 'Real time business')).then(Boolean)`);
  await b.evaluate(`(async () => { QA.set(document.querySelector('.day-controls select'), '-1'); await QA.wait(9000); })()`);
  const live = await b.evaluate(`({ on: window.CafeShell.feed.on, menu: document.querySelector('.day-controls select').value, text: document.querySelector('.day-controls').innerText, guests: window.CafeShell.data.guests.length })`);
  check('real time option stays selected and says so', live.on && live.menu === '-1' && /Simulated · (rush|busy|quiet|closed)/.test(live.text), live);
  console.log('floor now:', live.guests, 'guests;', live.text.split(String.fromCharCode(10)).slice(0, 2).join(' '));
  const shut = await b.evaluate(`({ attr: document.documentElement.hasAttribute('data-closed'), says: getComputedStyle(document.querySelector('.orbit'), '::after').content, note: document.querySelector('.day-controls').innerText })`);
  const after = await b.evaluate(`({ guests: window.CafeShell.data.guests.length, open: window.CafeShell.data.orders.filter(o => o.status !== 'Collected' && o.source !== 'DEMO').length, wide: document.querySelector('.orbit').clientWidth })`);
  check('closed cafe is empty and the 3D view keeps its size', !/closed now/.test(shut.note) || (after.guests === 0 && after.open === 0 && after.wide > 500), after);
  check('3D view says Closed exactly when the cafe is shut', shut.attr === /closed now/.test(shut.note) && (!shut.attr || /Closed/.test(shut.says)), shut);
  await b.evaluate(`document.querySelector('.orbit').scrollIntoView({ block: 'center' })`);
  await b.shot(OUT + 'live-real-time.png');
  check('no page errors', !b.errors.length, b.errors);
} finally { await b.close(); site.close(); }
console.log(failed ? `${failed} failed` : 'all passed'); process.exitCode = failed ? 1 : 0;
