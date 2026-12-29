/** 직접 학습한 BiLSTM을 기기 안에서 실행합니다. ml/model.py의 Tagger와 같은 계산입니다. */
import type { Kind } from '../reminders.ts';
import { tidyTitle, type Slots } from './rules.ts';

export type Weights = { tensors: Record<string, { shape: number[]; scale: number; data: string }> };
const OTHER = ' 0123456789:,.!?~-/%()';
const MAX = 64;
const KIND: Kind[] = ['사람', '건강', '일', '생활'];

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
/** base64로 저장한 int8 값을 실수로 풉니다. 엔진마다 다른 atob에 기대지 않습니다. */
export const decodeInt8 = (data: string, length: number, scale: number) => {
  const out = new Float32Array(length);
  for (let i = 0, n = 0, bits = 0, buf = 0; n < length; i++) {
    buf = ((buf << 6) | B64.indexOf(data[i])) & 0xffff;
    bits += 6;
    if (bits < 8) continue;
    bits -= 8;
    const b = (buf >> bits) & 255;
    out[n++] = (b > 127 ? b - 256 : b) * scale;
  }
  return out;
};
const decode = ({ shape, scale, data }: Weights['tensors'][string]) => decodeInt8(data, shape.reduce((a, b) => a * b, 1), scale);
const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));
const argmax = (a: ArrayLike<number>) => {
  let best = 0;
  for (let i = 1; i < a.length; i++) if (a[i] > a[best]) best = i;
  return best;
};

const logSoftmax = (a: number[]) => {
  const top = Math.max(...a);
  const sum = Math.log(a.reduce((s, x) => s + Math.exp(x - top), 0)) + top;
  return a.map((x) => x - sum);
};
const SPLIT = 3;
/** 어절 하나는 한 태그로 묶고, 확실할 때만("7시에전화") 한 번 나눕니다. 처음 보는 낱말이 중간에서 잘리지 않습니다. */
export const snap = (text: string, scores: number[][], penalty = SPLIT) => {
  const tags: number[] = new Array(scores.length).fill(0);
  for (const { index: from, 0: word } of text.slice(0, scores.length).matchAll(/\S+/g)) {
    const sum = (a: number, b: number) => [0, 1, 2, 3].map((g) => scores.slice(a, b).reduce((s, x) => s + x[g], 0));
    const to = from + word.length;
    const whole = sum(from, to);
    let best = Math.max(...whole);
    tags.fill(argmax(whole), from, to);
    for (let cut = from + 1; cut < to; cut++) {
      const [l, r] = [sum(from, cut), sum(cut, to)];
      const v = Math.max(...l) + Math.max(...r) - penalty;
      if (v <= best) continue;
      best = v;
      tags.fill(argmax(l), from, cut).fill(argmax(r), cut, to);
    }
  }
  return tags;
};

export const loadModel = (weights: Weights) => {
  const w = Object.fromEntries(Object.entries(weights.tensors).map(([k, t]) => [k, decode(t)]));
  const dim = weights.tensors['cho.weight'].shape[1];
  const H = weights.tensors['lstm.weight_hh_l0'].shape[1];

  const embed = (ch: string) => {
    const c = ch.charCodeAt(0) - 0xac00;
    const hangul = c >= 0 && c < 11172;
    const i = OTHER.indexOf(ch);
    const ids: [string, number][] = [
      ['cho', hangul ? Math.floor(c / 588) + 1 : 0],
      ['jung', hangul ? Math.floor((c % 588) / 28) + 1 : 0],
      ['jong', hangul ? (c % 28) + 1 : 0],
      ['other', hangul ? 0 : i >= 0 ? i + 1 : OTHER.length + 1],
    ];
    const e = new Float32Array(dim);
    for (const [name, id] of ids) for (let j = 0; j < dim; j++) e[j] += w[`${name}.weight`][id * dim + j];
    return e;
  };
  const lstm = (xs: Float32Array[], suffix: string, reverse: boolean) => {
    const [ih, hh, bi, bh] = ['weight_ih_l0', 'weight_hh_l0', 'bias_ih_l0', 'bias_hh_l0'].map((n) => w[`lstm.${n}${suffix}`]);
    let h = new Float32Array(H);
    const c = new Float32Array(H);
    const g = new Float32Array(4 * H);
    const out: Float32Array[] = new Array(xs.length);
    for (let s = 0; s < xs.length; s++) {
      const t = reverse ? xs.length - 1 - s : s;
      const x = xs[t];
      for (let r = 0; r < 4 * H; r++) {
        let v = bi[r] + bh[r];
        for (let j = 0, k = r * dim; j < dim; j++) v += ih[k + j] * x[j];
        for (let j = 0, k = r * H; j < H; j++) v += hh[k + j] * h[j];
        g[r] = v;
      }
      const next = new Float32Array(H);
      for (let j = 0; j < H; j++) {
        c[j] = sigmoid(g[H + j]) * c[j] + sigmoid(g[j]) * Math.tanh(g[2 * H + j]);
        next[j] = sigmoid(g[3 * H + j]) * Math.tanh(c[j]);
      }
      out[t] = h = next;
    }
    return out;
  };
  const linear = (name: string, x: Float32Array) =>
    Array.from(w[`${name}.bias`], (b, r) => {
      let v = b;
      for (let j = 0; j < x.length; j++) v += w[`${name}.weight`][r * x.length + j] * x[j];
      return v;
    });

  /** 글자별 태그(0 기타, 1 할 일, 2 시간, 3 반복)와 종류 */
  const predict = (text: string) => {
    const xs = Array.from(text.slice(0, MAX), embed);
    const f = lstm(xs, '', false);
    const b = lstm(xs, '_reverse', true);
    const pool = new Float32Array(4 * H).fill(-Infinity, 2 * H);
    pool.fill(0, 0, 2 * H);
    const scores = xs.map((_, t) => {
      const h = new Float32Array(2 * H);
      h.set(f[t]);
      h.set(b[t], H);
      for (let j = 0; j < 2 * H; j++) {
        pool[j] += h[j] / xs.length;
        pool[2 * H + j] = Math.max(pool[2 * H + j], h[j]);
      }
      return logSoftmax(linear('tag', h));
    });
    return { scores, tags: scores.map(argmax), kind: xs.length ? argmax(linear('kind', pool)) : 3 };
  };

  return Object.assign(
    (text: string): Slots => {
      const { scores, kind } = predict(text);
      const tags = snap(text, scores);
      const pick = (tag: number) => {
        let s = '';
        let last = -1;
        tags.forEach((g, i) => {
          if (g !== tag) return;
          if (s && i !== last + 1) s += ' ';
          s += text[i];
          last = i;
        });
        return s;
      };
      return { title: tidyTitle(pick(1)), when: pick(2), repeat: pick(3), kind: KIND[kind] };
    },
    { predict },
  );
};
