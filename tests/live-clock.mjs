// "Real time business" at a pretend India time, open and closed.  node tests/live-clock.mjs
import { serve, browser, PAGE } from './browser.mjs';
const site = await serve();
let failed = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${ok ? '' : JSON.stringify(detail)}`); failed += !ok; };
for (const [label, at, open] of [['open Saturday 21:30', '2026-12-05T21:30:00+05:30', true], ['closed at 03:00', '2026-12-06T03:00:00+05:30', false]]) {
  const b = await browser();
  await b.send('Page.addScriptToEvaluateOnNewDocument', { source: PAGE + `{ const real = Date.now, shift = ${Date.parse(at)} - real(); Date.now = () => real() + shift;
    const D = Date; window.Date = new Proxy(D, { construct: (T, a) => (a.length ? new T(...a) : new T(D.now())) }); }` });
  await b.size(1194, 834); await b.goto(site.url + '?mode=tab');
  await b.evaluate(`QA.until(() => !!document.querySelector('.day-controls select')).then(Boolean)`);
  await b.evaluate(`(async () => { QA.set(document.querySelector('.day-controls select'), '-1'); await QA.wait(25000); })()`);
  const s = await b.evaluate(`(() => { const view = document.querySelector('.orbit').cafe, d = window.CafeShell.data;
    return { shut: document.documentElement.hasAttribute('data-closed'), guests: d.guests.length, made: d.orders.filter(o => o.source !== 'DEMO').length,
      note: document.querySelector('.day-controls').innerText, shown: view?.visible?.() ?? null }; })()`);
  if (open) check(`${label}: people and orders arrive`, !s.shut && s.guests > 0 && s.made > 0, s);
  else {
    check(`${label}: shut, empty, no open orders`, s.shut && s.guests === 0 && /closed now/.test(s.note), s);
    check(`${label}: no characters are shown`, s.shown?.guests === 0 && s.shown?.staff === 0, s.shown);
  }
  await b.evaluate(`document.querySelector('.orbit').scrollIntoView({ block: 'center' })`);
  await b.evaluate(`QA.wait(800)`);
  await b.shot(`review-screenshots/qa/after/live-${open ? 'open' : 'closed'}.png`);
  check(`${label}: no page errors`, !b.errors.length, b.errors);
  await b.close();
}
site.close();
console.log(failed ? `${failed} failed` : 'all passed'); process.exitCode = failed ? 1 : 0;
