#!/usr/bin/env node
// read.mjs — 읽기용 텍스트 파일. 대본이 위, 구분선 아래에 가이드 노트와 각색·실제. 모바일에서 가장 가볍게 열린다.
//   node stories/read.mjs <id> [<id> ...]   → stories/print/읽기/<제목>.txt
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = dirname(fileURLToPath(import.meta.url));
const all = readFileSync(join(HERE, 'stories.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
const out = join(HERE, 'print', '읽기');
mkdirSync(out, { recursive: true });
for (const id of process.argv.slice(2)) {
  const s = all.find((x) => x.id === id || x.title === id);
  if (!s) { console.error(`'${id}' 없음`); process.exitCode = 1; continue; }
  const notes = (s.action || '').split(' / ').filter(Boolean).map((a) => `- ${a}`).join('\n\n');
  const emb = (s.embellishments || []).map((e) => `- ${e.line}\n  실제: ${e.fact}`).join('\n\n');
  const txt = `${s.title}\n${s.place}\n--------------------\n\n${s.hook}\n\n${s.story}\n\n====================\n가이드 노트\n\n${notes}\n\n각색과 실제\n\n${emb}\n`;
  const f = join(out, `${s.title.replace(/[\s,·—]+/g, '-')}.txt`);
  writeFileSync(f, txt);
  console.log(`✓ ${f}`);
}
