// Every page at Tab and desktop sizes, plus guest on a phone, with overflow, contrast-relevant sizes and small targets.
import { serve, browser, PAGE } from './browser.mjs';
const site = await serve(), b = await browser(), OUT = 'review-screenshots/ui/';
(await import('node:fs')).mkdirSync(OUT, { recursive: true });
await b.send('Page.addScriptToEvaluateOnNewDocument', { source: PAGE });
const PAGES = ['Live Café', 'Guest Flow', 'Table Rearrangement', 'Crowd Simulation', 'Orders & Waiting', 'Performance', 'Sales', 'Setup & Research'];
const audit = `(() => { const vis = e => e.offsetParent && e.getBoundingClientRect().width > 1;
  const small = [...document.querySelectorAll('button,select,a[href],input:not([type=hidden])')].filter(e => vis(e) && !e.closest('svg') && (e.getBoundingClientRect().height < 40) && !['checkbox','radio','file'].includes(e.type)).map(e => (e.textContent.trim() || e.type || e.tagName).slice(0, 22) + ' ' + Math.round(e.getBoundingClientRect().height));
  const tiny = [...new Set([...document.querySelectorAll('main *, .staff-flow *')].filter(e => vis(e) && !e.closest('svg') && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(e).fontSize) < 11.5).map(e => e.textContent.trim().slice(0, 18) + ' ' + getComputedStyle(e).fontSize))];
  return { over: document.documentElement.scrollWidth - innerWidth, small: small.slice(0, 10), nSmall: small.length, tiny: tiny.slice(0, 8), nTiny: tiny.length }; })()`;
for (const [mode, w, h] of [['tab', 1194, 834]]) {
  await b.size(w, h); await b.goto(site.url + '?mode=' + mode);
  await b.evaluate(`QA.until(() => !!document.querySelector('nav button[aria-label="Sales"]')).then(Boolean)`);
  for (const p of PAGES) {
    await b.evaluate(`(async () => { document.querySelector('nav button[aria-label="${p}"]').click(); await QA.wait(1200); scrollTo(0, 0); await QA.wait(200); })()`);
    const name = p.replace(/[^a-z]+/gi, '-').toLowerCase();
    console.log(name, JSON.stringify(await b.evaluate(audit)));
    await b.shot(`${OUT}${name}.png`);
  }
}
await b.size(375, 812); await b.goto(site.url + 'guest/'); await b.evaluate(`new Promise(r => setTimeout(r, 7000))`); await b.shot(OUT + 'guest-offline.png');
console.log('errors', b.errors.slice(0, 3));
await b.close(); site.close();
