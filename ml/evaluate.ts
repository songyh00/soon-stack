/**
 * 앱과 똑같은 코드로 끝까지 평가합니다: 문장 → 할 일, 시각, 반복, 종류.
 *   node ml/evaluate.ts ml/data/challenge.tsv [ml/runs/h64-s42.json ...] [--errors]
 */
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { loadCategory } from '../src/lib/nlp/category.ts';
import { toReminder } from '../src/lib/nlp/index.ts';
import { loadModel } from '../src/lib/nlp/model.ts';
import { parseRules, tidyTitle, type Slots } from '../src/lib/nlp/rules.ts';

const NOW = new Date(2026, 11, 29, 14, 28).getTime(); // 2026-12-29 화요일 14:28 기준
const args = process.argv.slice(2);
const [data, ...models] = args.filter((a) => !a.startsWith('--'));
const rows = readFileSync(data, 'utf8').replace(/^\uFEFF/, '').trim().split(/\r?\n/).slice(1)
  .map((l) => (data.endsWith('.csv') ? Array.from(l.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g), (m) => (m[1] ?? m[2]).replace(/""/g, '"')) : l.split('\t')).map((x) => x.trim())).filter((r) => r[0]);
const fmt = (ms: number | null) => {
  if (ms === null) return '-';
  const d = new Date(ms);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
};
const squash = (s: string) => s.replace(/\s/g, '');
const byLevel: string[] = [];
const run = (name: string, parse: (t: string) => Slots) => {
  const n = { title: 0, time: 0, repeat: 0, kind: 0, slots: 0, all: 0 };
  const passed: boolean[] = [];
  const start = performance.now();
  const out = rows.map((r) => toReminder(parse(r[0]), NOW));
  const ms = (performance.now() - start) / rows.length;
  rows.forEach(([text, title, at, repeat, kind], i) => {
    const o = out[i];
    const ok = { title: squash(o.title) === squash(tidyTitle(title)), time: fmt(o.at) === (at || '-'), repeat: o.repeat === repeat, kind: o.kind === kind };
    for (const k of ['title', 'time', 'repeat', 'kind'] as const) n[k] += +ok[k];
    if (ok.title && ok.time && ok.repeat) n.slots++;
    if (ok.title && ok.time && ok.repeat && ok.kind) passed[i] = !!++n.all;
    else if (args.includes('--errors')) console.log(`  ✗ [${name}] ${text} → ${o.title} | ${fmt(o.at)} | ${o.repeat} | ${o.kind}   (정답 ${title} | ${at || '-'} | ${repeat} | ${kind})`);
  });
  const pct = (x: number) => `${((x / rows.length) * 100).toFixed(1)}%`;
  const levels = [...new Set(rows.map((r) => r[5]).filter(Boolean))].map((l) => {
    const at = rows.flatMap((r, i) => (r[5] === l ? [i] : []));
    return `${l} ${at.filter((i) => passed[i]).length}/${at.length}`;
  });
  if (levels.length) byLevel.push(`${name}: ${levels.join(', ')}`);
  console.log(`| ${name} | ${pct(n.title)} | ${pct(n.time)} | ${pct(n.repeat)} | ${pct(n.kind)} | ${pct(n.slots)} | **${pct(n.all)}** | ${ms.toFixed(2)} ms |`);
};
console.log(`${basename(data)}, n = ${rows.length}\n| Parser | Title | Time | Repeat | Category | Title + Time + Repeat | All | Latency |\n| --- | --- | --- | --- | --- | --- | --- | --- |`);
run('Rules', parseRules);
const category = args.includes('--category') ? loadCategory(JSON.parse(readFileSync(new URL('./runs/category.json', import.meta.url), 'utf8'))) : null;
const withCategory = (parse: (t: string) => Slots) => (t: string) => { const o = parse(t); return { ...o, kind: category!(o.title) ?? o.kind }; };
if (category) run('Rules + word vectors', withCategory(parseRules));
for (const m of models) {
  const model = loadModel(JSON.parse(readFileSync(m, 'utf8')));
  run(basename(m, '.json'), model);
  if (category) run(`${basename(m, '.json')} + word vectors`, withCategory(model));
}
if (byLevel.length) console.log(`\nAll fields correct by level\n${byLevel.join('\n')}`);
