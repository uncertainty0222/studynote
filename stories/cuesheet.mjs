import { readFileSync, writeFileSync } from 'fs';
import { createRequire } from 'module';
const require = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = require('playwright');
const md = readFileSync(process.argv[2], 'utf8').split('\n');
const esc = (s) => s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/\*\*(.+?)\*\*/g,'<b>$1</b>');
let html = '', inT = false, inL = false;
const closeAll = () => { if (inT) { html += '</table>'; inT = false; } if (inL) { html += '</ul>'; inL = false; } };
for (const l of md) {
  if (l.startsWith('# ')) { closeAll(); html += `<h1>${esc(l.slice(2))}</h1>`; }
  else if (l.startsWith('## ')) { closeAll(); html += `<h2>${esc(l.slice(3))}</h2>`; }
  else if (l.startsWith('|')) {
    if (/^\|[-| ]+\|$/.test(l)) continue;
    const cells = l.split('|').slice(1, -1).map((c) => c.trim());
    if (!inT) { closeAll(); html += '<table>'; inT = true; html += '<tr>' + cells.map((c) => `<th>${esc(c)}</th>`).join('') + '</tr>'; }
    else html += '<tr>' + cells.map((c) => `<td>${esc(c)}</td>`).join('') + '</tr>';
  }
  else if (l.startsWith('- ')) { if (!inL) { closeAll(); html += '<ul>'; inL = true; } html += `<li>${esc(l.slice(2))}</li>`; }
  else if (l.trim()) { closeAll(); html += `<p>${esc(l)}</p>`; }
}
closeAll();
const page = `<!doctype html><meta charset="utf-8"><style>
@page{size:A4;margin:8mm 10mm}body{font-family:'Noto Sans KR',sans-serif;font-size:8.4pt;line-height:1.3;color:#111}
h1{font-size:15pt;margin:0 0 3px}h2{font-size:9.6pt;margin:6px 0 2px;border-bottom:1.5px solid #111;padding-bottom:1px}
p{margin:2px 0}table{width:100%;border-collapse:collapse;table-layout:fixed}
th,td{border:0.6px solid #888;padding:1.6px 5px;text-align:left;vertical-align:top}th{background:#eee;font-size:7.8pt}
td:nth-child(1),th:nth-child(1){width:27%}td:nth-child(2),th:nth-child(2){width:27%}ul{margin:2px 0;padding-left:16px}li{margin:1px 0}
</style>${html}`;
const out = process.argv[3];
writeFileSync(out.replace(/\.pdf$/, '.html'), page);
const b = await chromium.launch(); const pg = await b.newPage();
await pg.setContent(page, { waitUntil: 'load' }); await pg.pdf({ path: out, format: 'A4', printBackground: true }); await b.close();
