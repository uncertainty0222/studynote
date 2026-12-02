#!/usr/bin/env node
// 모바일용 PDF: 휴대폰 화면 폭에 맞춘 좁은 쪽, 큰 글씨. 아래로 스크롤만 하면 읽힌다.
// 사용: node stories/mobile.mjs <스토리 id | 마크다운 파일 경로> [--out x.pdf]
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'fs';
import { dirname, join, resolve, basename } from 'path';
import { fileURLToPath } from 'url';
import { createRequire } from 'module';
const HERE = dirname(fileURLToPath(import.meta.url));
const require = createRequire('/opt/node22/lib/node_modules/');
const { chromium } = require('playwright');
const args = process.argv.slice(2);
const oi = args.indexOf('--out');
const outArg = oi >= 0 ? args[oi + 1] : null;
const target = args.find((a, i) => !a.startsWith('--') && (oi < 0 || i !== oi + 1));
if (!target) { console.error('사용: node stories/mobile.mjs <id|파일.md> [--out x.pdf]'); process.exit(1); }
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const inline = (s) => esc(s)
  .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
  .replace(/\[(각색\d+|주\d+|현장 확인|확인)\]/g, '<sup>$1</sup>')
  .replace(/\(((?:한 박자|웃음|대답 듣기|톤 낮추고|조용히|한적한 길)[^)]*)\)/g, '<i>($1)</i>');
let title, body = '', slug;
if (existsSync(target) && target.endsWith('.md')) {
  slug = basename(target, '.md');
  let inL = false;
  for (const l of readFileSync(target, 'utf8').split('\n')) {
    const close = () => { if (inL) { body += '</ul>'; inL = false; } };
    if (l.startsWith('# ')) { title = l.slice(2); }
    else if (l.startsWith('## ')) { close(); body += `<h2>${inline(l.slice(3))}</h2>`; }
    else if (l.trim() === '---') { close(); body += '<hr>'; }
    else if (l.startsWith('- ')) { if (!inL) { body += '<ul>'; inL = true; } body += `<li>${inline(l.slice(2))}</li>`; }
    else if (l.trim()) { close(); body += `<p>${inline(l)}</p>`; }
  }
} else {
  const all = readFileSync(join(HERE, 'stories.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  const s = all.find((x) => x.id === target || x.title === target);
  if (!s) { console.error(`'${target}' 없음`); process.exit(1); }
  title = s.title; slug = s.title.replace(/[\s,·—]+/g, '-');
  const paras = (s.hook + '\n\n' + s.story).split('\n').filter((x) => x.trim());
  for (const p of paras) {
    if (p.startsWith('[가이드 현장 안내용') || p.startsWith('[손님이')) body += `<hr><p class="note"><b>${inline(p)}</b></p>`;
    else if (/^(\[주\d+\]|※)/.test(p)) body += `<p class="note">${inline(p)}</p>`;
    else body += `<p>${inline(p)}</p>`;
  }
  body += '<hr><h2>가이드 노트</h2>';
  if (s.action) body += `<p class="note">${inline(s.action)}</p>`;
  if (s.embellishments?.length) {
    body += '<h2>각색과 실제</h2><ul>';
    for (const e of s.embellishments) body += `<li class="note"><b>${inline(e.line)}</b><br>${inline(e.fact)}</li>`;
    body += '</ul>';
  }
}
const html = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>
@page{size:80mm 150mm;margin:6mm 5mm}
body{font-family:'Noto Sans KR',sans-serif;font-size:11pt;line-height:1.7;color:#111;margin:0;word-break:keep-all}
h1{font-size:15pt;margin:0 0 8px;line-height:1.3}h2{font-size:10.5pt;margin:12px 0 4px;color:#555}
p{margin:0 0 9px}sup{font-size:6.5pt;color:#b04a00;margin:0 1px}i{color:#777;font-style:normal;font-size:9.5pt}
hr{border:0;border-top:1px solid #bbb;margin:12px 0}.note{font-size:9pt;line-height:1.55;color:#444}
ul{margin:0;padding-left:14px}li{margin-bottom:6px}
</style><h1>${esc(title)}</h1>${body}`;
const out = resolve(outArg || join(HERE, 'print', '모바일', `${slug}.pdf`));
mkdirSync(dirname(out), { recursive: true });

const b = await chromium.launch(); const pg = await b.newPage();
await pg.setContent(html, { waitUntil: 'load' });
await pg.pdf({ path: out, width: '80mm', height: '150mm', printBackground: true });
await b.close();
console.log(`✓ 모바일 PDF → ${out}`);
