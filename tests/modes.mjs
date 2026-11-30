// Tab (staff) and General (watching) differ on iPad and phone; the floor view is large.  node tests/modes.mjs
import { serve, browser, PAGE } from './browser.mjs';
const site = await serve(), b = await browser(), OUT = 'review-screenshots/ui/';
(await import('node:fs')).mkdirSync(OUT, { recursive: true });
let failed = 0;
const check = (name, ok, detail = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${ok ? '' : JSON.stringify(detail)}`); failed += !ok; };
await b.send('Page.addScriptToEvaluateOnNewDocument', { source: PAGE });
for (const [device, w, h] of [['ipad-landscape', 1194, 834], ['ipad-portrait', 834, 1194], ['phone', 390, 844]]) for (const mode of ['tab', 'general']) {
  await b.size(w, h); await b.goto(site.url + '?mode=' + mode);
  await b.evaluate(`QA.until(() => !!document.querySelector('.model-stage canvas'), 30000).then(Boolean)`);
  await b.evaluate(`QA.wait(1800)`);
  const s = await b.evaluate(`(() => { const shown = e => e && e.getClientRects().length > 0, nav = n => [...document.querySelectorAll('.sidebar button[aria-label="' + n + '"]')].some(shown);
    return { quick: shown(document.querySelector('.card.quick')), guest: nav('Guest Flow'), sim: nav('Crowd Simulation'), over: document.documentElement.scrollWidth - innerWidth,
      stage: Math.round(document.querySelector('.model-stage').getBoundingClientRect().height) }; })()`);
  // on a phone the menu is folded away, so only the page itself is compared there
  const want = mode === 'tab' ? s.quick && (device === 'phone' || (s.guest && !s.sim)) : !s.quick && !s.guest && (device === 'phone' || s.sim);
  check(`${device} ${mode}: right controls`, want, s);
  check(`${device} ${mode}: no sideways scroll, floor at least 400px`, s.over <= 0 && s.stage >= 400, s);
  await b.evaluate(`(async () => { document.querySelector('.model-stage').scrollIntoView({ block: 'center' }); await QA.wait(700); })()`);
  await b.shot(`${OUT}${device}-${mode}.png`);
}
check('no page errors', !b.errors.length, b.errors);
await b.close(); site.close();
console.log(failed ? `${failed} failed` : 'all passed'); process.exitCode = failed ? 1 : 0;
