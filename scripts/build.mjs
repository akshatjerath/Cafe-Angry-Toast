// Builds site/ from the recovered iPad build (untouched input) plus our readable source.
// Every patch must match exactly once, so a changed input fails loudly instead of building something wrong.
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = p => readFileSync(root + p, 'utf8');
let html = read('src/recovered/app.original.html');

function once(find) {
  const at = html.indexOf(find);
  if (at < 0 || html.indexOf(find, at + 1) >= 0) throw new Error(`patch anchor not unique/found: ${find}`);
  return at;
}
const swap = (find, put) => { const at = once(find); html = html.slice(0, at) + put + html.slice(at + find.length); };

// 0. The floor plan: data/plan.json replaces the plan baked into the recovered app (the user's layout drawing, 2026-11-30).
const plan = JSON.parse(read('data/plan.json'));
{
  const from = once('yn={id:`original`'), end = 'role:`pickup`}]}', to = html.indexOf(end, from) + end.length;
  html = html.slice(0, from) + `yn=${JSON.stringify(plan)}` + html.slice(to);
}
// Every plan-dependent assumption, made conditional so the old plan still behaves exactly as before.
const every = (find, put) => { if (!html.includes(find)) throw new Error(`patch anchor not found: ${find}`); html = html.split(find).join(put); };
every('e.kind===`table`&&e.seats>0?.47:0', 'e.kind===`table`&&e.seats>0&&!e.benchOnly?.47:0'); // no chair space on bench-only tables
every('Array.from({length:Math.ceil(e.seats/2)}', 'Array.from({length:e.benchOnly?0:Math.ceil(e.seats/2)}'); // 2D plan chairs
every('Array.from({length:Math.ceil(t.seats/2)}', 'Array.from({length:t.benchOnly?0:Math.ceil(t.seats/2)}'); // isometric chairs
// off-centre entrance
every('nearest({x:e.width/2,y:e.depth})', 'nearest({x:e.entranceX??e.width/2,y:e.depth})');
swap('s=i.nearest({x:e.width/2,y:e.depth-.2})', 's=i.nearest({x:e.entranceX??e.width/2,y:e.depth-.2})');
swap('c={x:e.width/2,y:e.depth-.19}', 'c={x:e.entranceX??e.width/2,y:e.depth-.19}');
swap('{x:e.width/2,y:e.depth-.45,w:e.entrance,h:.9}', '{x:e.entranceX??e.width/2,y:e.depth-.45,w:e.entrance,h:.9}');
swap('d:`M${(g-e.entrance)/2} ${_}H0V0H${g}V${_}H${(g+e.entrance)/2}`', 'd:`M${(e.entranceX??g/2)-e.entrance/2} ${_}H0V0H${g}V${_}H${(e.entranceX??g/2)+e.entrance/2}`');
swap('d:`M${(g-e.entrance)/2} ${_}h${e.entrance}`', 'd:`M${(e.entranceX??g/2)-e.entrance/2} ${_}h${e.entrance}`');
swap('[0,(a+e.entrance)/2].map((t,n)=>{let r=(a-e.entrance)/2;', '[[0,(e.entranceX??a/2)-e.entrance/2],[(e.entranceX??a/2)+e.entrance/2,a-(e.entranceX??a/2)-e.entrance/2]].map(([t,r],n)=>{');
swap('g(a/2,o,.04,`STREET ENTRANCE`', 'g(e.entranceX??a/2,o,.04,`STREET ENTRANCE`');
every('`OPEN KITCHEN`', '`KITCHEN`'); // it is a walled room now
// a browser that saved the old plan gets the new one; the old one is kept under "Previous layout"
swap('Fn().then(e=>Ln.setState({data:e??structuredClone(En),loaded:!0}))',
  'Fn().then(e=>(e?.active&&e.active.rev!==En.active.rev&&(e={...e,active:structuredClone(En.active),layouts:[structuredClone(En.active),...e.layouts.filter(t=>t.id!==`original`),{...e.active,id:`previous`,name:`Previous layout`}]}),Ln.setState({data:e??structuredClone(En),loaded:!0})))');

// 1. Replace the old 3D view (Qp) with a thin React wrapper around the new renderer.
const start = once('function Qp({layout:e,display:t'), stop = once('var $p,em,tm=o(');
html = html.slice(0, start) +
  'function Qp(e){let t=(0,$p.useRef)(null),n=(0,$p.useRef)(null);' +
  'return(0,$p.useEffect)(()=>{try{n.current=window.CafeShell.mount(t.current,e)}catch(r){e.onFailure()}return()=>{n.current?.dispose(),n.current=null}},[e.layout]),' +
  '(0,$p.useEffect)(()=>{n.current?.update(e)},[e.display,e.agents,e.frame,e.zoom]),' +
  '(0,em.jsx)(`div`,{className:`orbit`,ref:t,"aria-label":`Orbitable 3D café`})}' +
  html.slice(stop);

// 2. Open the floor plan in 3D (Isometric and 2D Plan stay available).
swap('function im(e){let[t,n]=(0,k.useState)(`iso`)', 'function im(e){let[t,n]=(0,k.useState)(`orbit`)');
// Isometric is the same 3D geometry with a fixed camera, so it can never disagree with the walkthrough.
swap('t===`iso`?(0,V.jsx)(Yn,{...h}):t===`plan`', 't===`plan`');
// order tickets keep where they came from and what is on them
swap('status:`Preparing`,guest:s?.id}', 'status:`Preparing`,guest:s?.id,channel:n.channel,items:n.items}');
// parts of one large party share an id; a long-queue ticket can move to takeaway
swap('i=[...i,{id:Dn(),size:e,type:c,at:r}]', 'i=[...i,{id:Dn(),size:e,type:c,at:r,...(n.party?{party:n.party}:{})}]');
swap('case`Customer left`:case`Queue abandoned`:', 'case`Switch to takeaway`:{if(!s||s.type!==`Dine-in`||s.table)throw Error(`Only a waiting dine-in group can switch.`);i=i.map(e=>e===s?{...e,type:`Takeaway`}:e),a=a.map(e=>e.guest===s.id?{...e,type:`Takeaway`}:e),o=s.size;break}case`Customer left`:case`Queue abandoned`:');
// a seated group that did not turn up goes to the back of the queue
swap('case`Customer left`:case`Queue abandoned`:', 'case`Unseat`:{if(!s||!s.table)throw Error(`That group is not at a table.`);i=[...i.filter(e=>e!==s),{...s,table:void 0,seated:void 0,at:r}],o=s.size;break}case`Customer left`:case`Queue abandoned`:');
// Sales: a menu item and page of our own (src/ops/sales.js)
swap('[`Performance`,me],', '[`Performance`,me],[`Sales`,ft],');
// menu order the owner asked for: daily work first, then planning
swap('var Im=[[`Live Café`,We],[`Guest Flow`,Bt],[`Table Rearrangement`,Rt],[`Crowd Simulation`,P],[`Orders & Waiting`,L],[`Performance`,me],[`Sales`,ft],[`Setup & Research`,ue]]',
  'var Im=[[`Live Café`,We],[`Guest Flow`,Bt],[`Orders & Waiting`,L],[`Sales`,ft],[`Crowd Simulation`,P],[`Table Rearrangement`,Rt],[`Performance`,me],[`Setup & Research`,ue]]');
swap(',o===`Setup & Research`&&(0,V.jsx)(Fm,', ',o===`Sales`&&(0,V.jsx)(SalesPage,{}),o===`Setup & Research`&&(0,V.jsx)(Fm,');
swap('function zm(){', 'function SalesPage(){let e=(0,k.useRef)(null);return(0,k.useEffect)(()=>window.CafeShell.sales(e.current),[]),(0,V.jsx)(`div`,{ref:e})}function zm(){');
// "Real time business" in the Service period menu (src/ops/live.js)
swap('value:hm(r).minute,onChange:e=>o(Number(e.target.value)+7),children:mm.map(e=>(0,V.jsx)(`option`,{value:e.minute,children:e.label},e.minute))',
  'value:window.CafeShell.feed.on?-1:hm(r).minute,onChange:e=>{let t=Number(e.target.value);window.CafeShell.feed.stop(),t<0?(o(7),window.CafeShell.feed.start()):o(t+7)},children:[...mm.map(e=>(0,V.jsx)(`option`,{value:e.minute,children:e.label},e.minute)),(0,V.jsx)(`option`,{value:-1,children:`Real time business`},`live`)]');
swap('children:[sm(t),` IST`]}),` `,(0,V.jsx)(`small`,{children:`Simulated · 50×`})',
  'children:[window.CafeShell.feed.on?window.CafeShell.feed.clock():sm(t),` IST`]}),` `,(0,V.jsx)(`small`,{children:window.CafeShell.feed.on?`Simulated · ${window.CafeShell.feed.note()}`:`Simulated · 50×`})');
swap('onDayToggle:()=>we(e=>!e),', 'onDayToggle:()=>{window.CafeShell.feed.stop(),we(e=>!e)},');
// say what the product is, without slogans
every('Less crowd. Better flow.', 'Waterfield Road floor');
swap('Manage a typical simulated café day.', 'Practice day. Not live café data.');
// the manager's Guest Flow screen is now src/ops/staff.js
{
  const from = once('o===`Guest Flow`&&(0,V.jsx)(xm,'), to = once(',o===`Orders & Waiting`&&(0,V.jsx)(Em,');
  html = html.slice(0, from) + 'o===`Guest Flow`&&(0,V.jsx)(StaffFlow,{})' + html.slice(to);
}
swap('function zm(){', 'function StaffFlow(){let e=(0,k.useRef)(null);return(0,k.useEffect)(()=>window.CafeShell.staff(e.current),[]),(0,V.jsx)(`div`,{ref:e})}function zm(){');
// 2D plan: say which counter is which
swap('e.kind===`counter`?`COFFEE`:','e.kind===`counter`?e.name.startsWith(`Till`)?`TILL`:e.name.startsWith(`Sink`)?`SINK`:e.name.startsWith(`Staff`)?`BACK BAR`:`COFFEE`:');
// no roof layer in an operations view; say what the paths are
swap('paths:`Movement paths`,labels:`Zone labels`,roof:`Roof`', 'paths:`Simulated guest routes (not observed)`,labels:`Zone labels`');

swap('(0,V.jsx)(nm,{...h,onFailure:p},d)', '(0,V.jsx)(nm,{...h,agents:e.agents,iso:t===`iso`,onFailure:p},t+d)'); // operational targets; iso = fixed camera

// 3. Publish the one operational state to the mode shell.
swap('Ee=L.state.active,De=c?L.state:e,Oe=c?pm+L.minute*6e4:m;', 'Ee=L.state.active,De=c?L.state:e,Oe=c?pm+L.minute*6e4:m;window.CafeShell.act=(e,t)=>je(e,t),window.CafeShell.pause=()=>we(!1);(0,k.useEffect)(()=>{window.CafeShell.publish(De)},[De]);');

const bundle = (await esbuild.build({ entryPoints: [root + 'src/scene/shell.js'], bundle: true, minify: true, format: 'iife', write: false, legalComments: 'inline' })).outputFiles[0].text;
// the café's own mark (assets/brand/logo.png, from angrytoast.in), inlined so the pages stay self-contained
const logo = 'data:image/png;base64,' + readFileSync(root + 'assets/brand/logo.png').toString('base64');
html = html.replace(/<link rel="icon" href="[^"]*"/, () => `<link rel="icon" href="${logo}"`);
const css = read('src/scene/shell.css') + `.brand-icon{background:#d33e29 url(${logo}) center/cover;overflow:hidden}.brand-icon svg{display:none}`;
// function replacers: bundle text may contain `$&` sequences
const anchor = '<script>const flowModuleMeta=';
once(anchor);
html = html.replace(anchor, () => `<style>${css}</style><script>${bundle.replaceAll('</script', '<\\/script')}</script>${anchor}`);

const site = root + 'site/';
rmSync(site, { recursive: true, force: true });
mkdirSync(site + 'assets', { recursive: true });
writeFileSync(site + 'index.html', html);
writeFileSync(site + '.nojekyll', '');
// the separate guest page behind the entrance QR code
const guest = (await esbuild.build({ entryPoints: [root + 'src/ops/guest.js'], bundle: true, minify: true, format: 'iife', write: false })).outputFiles[0].text;
mkdirSync(site + 'guest', { recursive: true });
// a short link to give a headset: same files, same layout, straight into the walkthrough
mkdirSync(site + 'vr', { recursive: true });
writeFileSync(site + 'vr/index.html', '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Angry Toast VR</title><meta http-equiv="refresh" content="0;url=../?mode=vr"><p><a href="../?mode=vr">Open the café walkthrough</a></p>');
writeFileSync(site + 'guest/index.html', read('src/ops/guest.html').replace('</head>', () => `<link rel="icon" href="${logo}"><style>header::before{content:"";display:block;width:84px;height:84px;margin:0 auto 10px;background:url(${logo}) center/contain no-repeat}</style></head>`).replace('/*GUEST*/', () => guest.replaceAll('</script', '<\\/script')));

// Only manifest-listed, ready files are published.
const manifest = JSON.parse(read('data/asset-manifest.json'));
let copied = 0;
for (const entry of [...manifest.pieces, ...manifest.characters, ...manifest.visitors, ...manifest.extras]) {
  if (!entry.ready) continue;
  for (const q of ['high', 'low']) {
    const from = root + 'assets/models/' + entry[q];
    if (!existsSync(from)) throw new Error(`manifest says ready but file is missing: ${entry[q]}`);
    cpSync(from, site + 'assets/' + entry[q], { recursive: true }); copied++;
  }
}
cpSync(root + 'assets/models/people/LICENSE.md', site + 'assets/people/LICENSE.md'); // MIT: the notice travels with the models
console.log(`built site/index.html (${(html.length / 1024).toFixed(0)} KB), ${copied} model files`);
