import fs from 'node:fs';
import path from 'node:path';
const out=path.resolve('review-screenshots/final');fs.mkdirSync(out,{recursive:true});
// Figma node 52:409, detailed layout layers 86:*; source values are Figma canvas units.
const x0=5254,y0=-16756,k=.057, X=x=>75+(x-x0)*k,Y=y=>145+(y-y0)*k;
const R=(x,y,w,h,c,stroke='#3d302b',sw=2)=>`<rect x="${X(x)}" y="${Y(y)}" width="${w*k}" height="${h*k}" fill="${c}" stroke="${stroke}" stroke-width="${sw}"/>`;
const T=(x,y,t,size=18,color='#332621',anchor='middle')=>`<text x="${X(x)}" y="${Y(y)}" font-family="Arial,sans-serif" text-anchor="${anchor}" font-size="${size}" font-weight="700" fill="${color}">${t}</text>`;
let a=[`<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900" viewBox="0 0 1600 900"><rect width="1600" height="900" fill="#faf7f1"/>`,
`<text x="75" y="62" font-family="Arial" font-size="33" font-weight="800" fill="#402821">ANGRY TOAST · TRACED FIGMA PLAN</text><text x="75" y="95" font-family="Arial" font-size="18" fill="#62514a">Layer positions from the user's detailed Figma layout · schematic, not surveyed measurements</text>`,
R(5430,-16668,18046,8973,'#e9e2d8','#302923',8),
// Kitchen volume and separate curtain / glass edge.
R(5254,-16668,1929,8976,'#1aa8df'),R(6956,-16668,495,2287,'#b22b43'),R(6956,-14381,495,6689,'#bd473f'),
T(6200,-12000,'KITCHEN',21,'#fff'),T(7330,-14400,'RED GLASS',14,'#4a211e','start'),
// Till and coffee drawn from their separate Figma layer bounds; gap remains transparent.
R(8918,-13677,4054,2202,'#ef5a72'),R(13252,-16756,9953,4573,'#6d3188'),
T(10900,-12800,'ONE TILL · ORDER/PAY',18,'#fff'),T(17900,-14100,'COFFEE / STAFF WORK',22,'#fff'),
R(8584,-14174,334,1992,'#8e4e3b','#693224',2),
// Restore till visually as separate top-layer element; coffee machines at back, not invented measured shapes.
R(8918,-13677,4054,2202,'#ef5a72'),T(10900,-12800,'ONE TILL',20,'#fff'),
R(13252,-16756,9953,4573,'#6d3188'),T(17900,-14100,'COFFEE AREA',22,'#fff'),
// A simple white strip makes the interval between till and long coffee station legible.
`<path d="M${X(13112)} ${Y(-13600)}V${Y(-11600)}" stroke="#d59534" stroke-width="3" stroke-dasharray="8 7"/>`,
T(13112,-11200,'GAP',13,'#8d561c'),
// Red bench, 3 circular tables and separate waiting nook.
R(11976,-8490,10219,1597,'#cd2929'),T(17050,-7620,'BENCH',22,'#fff'),
R(7510,-10174,4107,2963,'#89aaf0','#527ac5'),T(9530,-7420,'WAITING CHAIRS',17),
R(22693,-9442,3104,2373,'#262424'),T(24245,-8150,'PILLAR',17,'#fff'),
R(23205,-16756,397,4574,'#a400d4'),R(23205,-14865,397,691,'#85d3df'),
T(23460,-15200,'HANDOFF',14,'#392a27','start'),
`<path d="M${X(25797)} ${Y(-11600)}h-130" stroke="#178e8a" stroke-width="8" marker-end="url(#arrow)"/>`,
T(25797,-12500,'ROAD ENTRY →',18,'#28736d','start'),
`<defs><marker id="arrow" markerWidth="10" markerHeight="10" refX="9" refY="5" orient="auto"><path d="M0 0L10 5 0 10Z" fill="#178e8a"/></marker></defs>`];
for(const [x,y,n] of [[11332,-10515,1],[15018,-10417,2],[19810,-10602,3]]){
  a.push(`<ellipse cx="${X(x+820)}" cy="${Y(y+717)}" rx="${820*k}" ry="${717*k}" fill="#dda77c" stroke="#6b372e" stroke-width="3"/>`,T(x+820,y+800,`TABLE ${n}`,17));
}
for(const x of [7750,8750,9750])a.push(`<rect x="${X(x)}" y="${Y(-8850)}" width="${650*k}" height="${850*k}" rx="8" fill="#d5e5c6" stroke="#4d6948" stroke-width="2"/>`);
a.push(`<rect x="85" y="720" width="1410" height="117" rx="12" fill="#fff" stroke="#d7c6b6"/><text x="110" y="755" font-family="Arial" font-size="19" font-weight="700" fill="#49332b">HOW TO READ IT</text><text x="110" y="790" font-family="Arial" font-size="18" fill="#49332b">Entry at right → one till → separate waiting chairs if tables are occupied → one of three tables. Coffee equipment sits in its own upper area.</text><text x="110" y="818" font-family="Arial" font-size="15" fill="#78645a">Figma layer positions traced; till/coffee gap reflects your correction. Scale and seat dimensions are not surveyed.</text></svg>`);
const file=path.join(out,'angry-toast-figma-trace.svg');fs.writeFileSync(file,a.join(''));console.log(file);
