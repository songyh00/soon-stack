/** 할 일의 낱말 뜻(fastText 벡터)으로 종류를 고릅니다. ml/category.py와 같은 계산입니다. */
import type { Kind } from '../reminders.ts';
import { decodeInt8 } from './model.ts';

export type CategoryWeights = { dim: number; words: string; vectors: string; attn: number[]; out: number[][]; bias: number[] };
const KIND: Kind[] = ['사람', '건강', '일', '생활'];

export const loadCategory = ({ dim, words, vectors, attn, out, bias }: CategoryWeights) => {
  const vocab = new Map(words.split(' ').map((w, i) => [w, i]));
  // dim이 3의 배수라 단어마다 base64 구간이 딱 나뉩니다. 쓰는 단어만 풉니다.
  const row = (dim / 3) * 4;
  const vector = (id: number) => decodeInt8(vectors.slice(id * row, (id + 1) * row), dim, 1 / 127);

  /** 어절마다 왼쪽부터 가장 긴 단어. 한 글자는 어절 전체일 때만 씁니다. */
  const tokens = (title: string) => {
    const ids: number[] = [];
    for (const word of title.split(/\s+/).filter(Boolean)) {
      for (let i = 0; i < word.length;) {
        let j = Math.min(word.length, i + 6);
        while (j > i && !(vocab.has(word.slice(i, j)) && (j - i > 1 || word.length === 1))) j--;
        if (j > i) ids.push(vocab.get(word.slice(i, j))!);
        i = Math.max(j, i + 1);
      }
    }
    return ids;
  };
  /** 아는 낱말이 하나도 없으면 null */
  return (title: string): Kind | null => {
    const xs = tokens(title).map(vector);
    if (!xs.length) return null;
    const dot = (a: ArrayLike<number>, b: ArrayLike<number>) => {
      let v = 0;
      for (let i = 0; i < dim; i++) v += a[i] * b[i];
      return v;
    };
    const weight = xs.map((x) => dot(attn, x));
    const top = Math.max(...weight);
    const a = weight.map((w) => Math.exp(w - top));
    const total = a.reduce((x, y) => x + y, 0);
    const score = out.map((o, k) => bias[k] + xs.reduce((v, x, i) => v + (a[i] / total) * dot(o, x), 0));
    return KIND[score.indexOf(Math.max(...score))];
  };
};
