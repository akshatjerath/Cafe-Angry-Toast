// Minimal headless-Chrome driver (DevTools protocol, no dependencies) and a GitHub Pages-style static server.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SITE = fileURLToPath(new URL('../site/', import.meta.url));
export const BASE = '/angry-toast-flow/'; // project pages live under the repository name
const TYPES = { '.html': 'text/html; charset=utf-8', '.glb': 'model/gltf-binary', '.png': 'image/png' };

// Serves site/ only under BASE; anything else is a 404, as on GitHub Pages.
export async function serve(port = 0) {
  const requests = [];
  const server = createServer(async (req, res) => {
    let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const done = (status, body, type) => { requests.push([status, path]); res.writeHead(status, type ? { 'content-type': type } : {}); res.end(body); };
    if (!path.startsWith(BASE)) return done(404);
    const rel = path.slice(BASE.length);
    const file = normalize(join(SITE, !rel || rel.endsWith('/') ? rel + 'index.html' : rel));
    if (!file.startsWith(normalize(SITE)) || !existsSync(file)) return done(404);
    done(200, await readFile(file), TYPES[extname(file)] ?? 'application/octet-stream');
  });
  await new Promise(r => server.listen(port, '127.0.0.1', r));
  return { url: `http://127.0.0.1:${server.address().port}${BASE}`, requests, close: () => server.close() };
}

export async function browser() {
  const profile = await mkdtemp(join(tmpdir(), 'toast-chrome-'));
  const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
    '--no-first-run', '--hide-scrollbars', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const port = await new Promise((resolve, reject) => {
    let text = '';
    chrome.stderr.on('data', d => { text += d; const m = text.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/); if (m) resolve(m[1]); });
    setTimeout(() => reject(new Error('Chrome did not start')), 20000);
  });
  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
  await new Promise(r => { ws.onopen = r; });
  let id = 0;
  const waiting = new Map(), listeners = new Map(), errors = [];
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.id) { const w = waiting.get(m.id); waiting.delete(m.id); m.error ? w.reject(new Error(m.error.message)) : w.resolve(m.result); }
    else listeners.get(m.method)?.(m.params);
  };
  // a reply that never comes (page replaced mid-call) must fail the run, not hang it
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const call = ++id, timer = setTimeout(() => { waiting.delete(call); reject(new Error(`no reply to ${method}`)); }, 300000);
    waiting.set(call, { resolve: v => { clearTimeout(timer); resolve(v); }, reject: e => { clearTimeout(timer); reject(e); } });
    ws.send(JSON.stringify({ id: call, method, params }));
  });
  listeners.set('Runtime.exceptionThrown', p => errors.push(p.exceptionDetails.exception?.description ?? p.exceptionDetails.text));
  await send('Page.enable'); await send('Runtime.enable');

  const evaluate = async expression => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value;
  };
  return {
    send, evaluate, errors,
    async reload() {
      const loaded = new Promise(r => listeners.set('Page.loadEventFired', r));
      await send('Page.reload', { ignoreCache: true }); await loaded;
    },
    on: (method, fn) => listeners.set(method, fn),
    size: (width, height, scale = 1) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile: false }),
    async goto(url) { await send('Page.navigate', { url }); await new Promise(r => setTimeout(r, 400)); },
    async shot(file) { const { data } = await send('Page.captureScreenshot', { format: 'png' }); (await import('node:fs/promises')).writeFile(file, Buffer.from(data, 'base64')); },
    async close() { ws.close(); chrome.kill(); await new Promise(r => chrome.once('exit', r)); await rm(profile, { recursive: true, force: true }).catch(() => {}); },
  };
}

// Helpers that run inside the page. They press the app's own buttons, so every step goes through the shared state.
export const PAGE = `
window.__slow = 0;
const raf = window.requestAnimationFrame.bind(window);
window.requestAnimationFrame = cb => window.__slow ? setTimeout(() => cb(performance.now()), window.__slow) : raf(cb);
window.QA = {
  wait: ms => new Promise(r => setTimeout(r, ms)),
  button: t => [...document.querySelectorAll('button')].find(b => (b.getAttribute('aria-label') || b.textContent).trim().startsWith(t) && !b.disabled),
  async until(test, ms = 60000) { const end = Date.now() + ms; while (Date.now() < end) { let v; try { v = test(); } catch {} if (v) return v; await QA.wait(50); } return false; },
  view: () => (document.querySelector('.vr-stage') ?? document.querySelector('#root .orbit')).cafe,
  set(el, value) {
    Object.getOwnPropertyDescriptor(el.constructor.prototype, 'value').set.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
  },
  // open a quick action, fill it, save; choose(optionText) picks options
  async act(name, choose = () => false, number) {
    QA.button(name).click(); await QA.wait(350);
    const save = QA.button('Save update'); if (!save) return null;
    const form = save.closest('form'), picked = [];
    for (const s of form.querySelectorAll('select')) {
      const o = [...s.options].find(o => o.value && choose(o.textContent)) ?? [...s.options].find(o => o.value && !o.disabled);
      if (o) { QA.set(s, o.value); picked.push(o.textContent); }
      await QA.wait(100);
    }
    const n = form.querySelector('input[type=number]'); if (n && number) QA.set(n, String(number));
    await QA.wait(100); save.click(); await QA.wait(350);
    QA.button('Cancel')?.click();
    return picked;
  },
};
`;
