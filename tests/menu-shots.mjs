// Ordering list on a phone (with the staff tab absent, the screen is drawn from the staff app in a frame) and at the till.
import { serve, browser, PAGE } from './browser.mjs';
const site = await serve(), b = await browser(), OUT = 'review-screenshots/qa/after/';
await b.send('Page.addScriptToEvaluateOnNewDocument', { source: `if (window.top === window) { ${PAGE} }` });
await b.size(900, 820); await b.goto(site.url + '?mode=general');
await b.evaluate(`QA.until(() => !!window.CafeShell?.data).then(Boolean)`);
await b.evaluate(`(async () => { sessionStorage.removeItem('toast-ticket'); const f = document.createElement('iframe'); f.id = 'g'; f.src = 'guest/';
  f.style.cssText = 'position:fixed;left:0;top:0;width:375px;height:780px;z-index:999;border:0;background:#fff'; document.body.append(f); await new Promise(r => f.onload = r);
  const d = () => f.contentDocument; (await QA.until(() => d().querySelector('[data-choose="Takeaway"]'))).click(); await QA.wait(400);
  d().querySelector('[data-tab="Veg"]').click(); await QA.wait(300); const a = d().querySelectorAll('[data-add]'); a[0].click(); await QA.wait(200); d().querySelectorAll('[data-add]')[3].click(); await QA.wait(300);
  f.contentWindow.scrollTo(0, 200); })()`);
await b.shot(OUT + 'menu-phone.png');
console.log('no sideways scroll', await b.evaluate(`document.getElementById('g').contentDocument.documentElement.scrollWidth <= 375`));
await b.size(1194, 834);
await b.evaluate(`(async () => { document.getElementById('g').remove(); QA.button('Guest Flow').click(); await QA.until(() => !!document.querySelector('.staff-flow .picker'));
  document.querySelector('.staff-flow [data-add="Latte"]').click(); await QA.wait(300); document.querySelector('.staff-flow .till').scrollIntoView(); await QA.wait(500); })()`);
await b.shot(OUT + 'menu-till.png');
console.log('errors', b.errors.slice(0, 3));
await b.close(); site.close();
