#!/usr/bin/env node
// read.mjs — 읽기용 가벼운 HTML(대본만, 노트는 접어 둠). PDF보다 빨리 열린다.
//   node stories/read.mjs <id> [<id> ...]   → stories/print/읽기/<제목>.html
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = dirname(fileURLToPath(import.meta.url));
const all = readFileSync(join(HERE, 'stories.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;');
const mark = (s) => esc(s)
  .replace(/\[(각색\d+|주\d+|현장 확인|확인)\]/g, '<sup>$1</sup>')
  .replace(/^\(([^)]*)\)$/gm, '<i>($1)</i>')
  .replace(/\((한 박자[^)]*)\)/g, '<i>($1)</i>');
const out = join(HERE, 'print', '읽기');
mkdirSync(out, { recursive: true });
for (const id of process.argv.slice(2)) {
  const s = all.find((x) => x.id === id || x.title === id);
  if (!s) { console.error(`'${id}' 없음`); process.exitCode = 1; continue; }
  const paras = (s.hook + '\n\n' + s.story).split(/\n\s*\n/).map((p) => `<p>${mark(p).replace(/\n/g, '<br>')}</p>`).join('\n');
  const emb = (s.embellishments || []).map((e) => `<li><b>${esc(e.line)}</b><br>실제: ${esc(e.fact)}</li>`).join('');
  const notes = (s.action || '').split(' / ').map((a) => `<li>${esc(a)}</li>`).join('');
  const html = `<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(s.title)}</title>
<style>body{font-family:system-ui,sans-serif;max-width:40em;margin:0 auto;padding:16px;font-size:18px;line-height:1.75;color:#111;background:#fff;word-break:keep-all}
h1{font-size:22px;margin:0 0 2px}small{color:#666}p{margin:0 0 .9em}i{color:#888;font-style:normal}sup{color:#b00;font-size:11px}
details{margin-top:24px;border-top:1px solid #ccc;padding-top:8px;font-size:15px;line-height:1.6}summary{font-weight:bold;padding:6px 0}li{margin-bottom:.5em}</style>
<h1>${esc(s.title)}</h1><small>${esc(s.place)}</small><hr>
${paras}
<details><summary>가이드 노트</summary><ul>${notes}</ul></details>
<details><summary>각색과 실제</summary><ul>${emb}</ul></details></html>`;
  const f = join(out, `${s.title.replace(/[\s,·—]+/g, '-')}.html`);
  writeFileSync(f, html);
  console.log(`✓ ${f} (${(html.length / 1024).toFixed(1)}KB 안팎)`);
}
