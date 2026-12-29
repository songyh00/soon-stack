/** 고른 모델을 앱에 넣습니다.  node ml/ship.ts ml/runs/h64-s43.json */
import { readFileSync, writeFileSync } from 'node:fs';

const { meta, tensors } = JSON.parse(readFileSync(process.argv[2], 'utf8'));
writeFileSync(new URL('../src/lib/nlp/weights.ts', import.meta.url), `// ml/ship.ts가 만든 파일입니다. 직접 고치지 마세요.\nexport default ${JSON.stringify({ meta, tensors })};\n`);
console.log('seed', meta.seed, 'params', meta.params);
