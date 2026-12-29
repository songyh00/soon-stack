/** 고른 문장 모델과 종류 분류기를 앱에 넣습니다.  node ml/ship.ts ml/runs/h64-s44.json ml/runs/category.json */
import { readFileSync, writeFileSync } from 'node:fs';

const [tagger, category] = process.argv.slice(2).map((f) => JSON.parse(readFileSync(f, 'utf8')));
writeFileSync(
  new URL('../src/lib/nlp/weights.ts', import.meta.url),
  `// ml/ship.ts가 만든 파일입니다. 직접 고치지 마세요.
// category.vectors는 fastText cc.ko.300 (Grave et al., 2018)을 줄인 것으로 CC BY-SA 3.0을 따릅니다.
export const tagger = ${JSON.stringify(tagger)};
export const category = ${JSON.stringify(category)};
`,
);
console.log('seed', tagger.meta.seed, 'params', tagger.meta.params, 'category cv', category.meta.cv);
