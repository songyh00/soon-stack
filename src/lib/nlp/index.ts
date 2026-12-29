import type { Kind, Repeat } from '../reminders.ts';
import { resolve } from './resolve.ts';
import { loadCategory } from './category.ts';
import { loadModel } from './model.ts';
import type { Slots } from './rules.ts';
import { category, tagger } from './weights.ts';

export type Understood = { title: string; at: number | null; repeat: Repeat; kind: Kind; unsupported: boolean };

export const toReminder = (slots: Slots, now: number): Understood => ({ title: slots.title, kind: slots.kind, ...resolve(slots.when, slots.repeat, now) });

let parser: ((text: string) => Slots) | null = null;
const load = () => {
  const [tag, classify] = [loadModel(tagger), loadCategory(category)];
  return (text: string): Slots => {
    const s = tag(text);
    return { ...s, kind: classify(s.title) ?? s.kind };
  };
};
/** 문장 나누기는 직접 학습한 BiLSTM이, 종류는 단어 벡터 분류기가 맡습니다. 가중치는 처음 쓸 때 한 번만 읽습니다. */
export const parseModel = (text: string) => (parser ??= load())(text);

/** 문장에서 시간이나 반복을 찾았을 때만 결과를 돌려줍니다. */
export const understand = (text: string, now: number, parse: (text: string) => Slots = parseModel): Understood | null => {
  const r = toReminder(parse(text), now);
  return r.title && (r.at !== null || r.repeat !== 'once' || r.unsupported) ? r : null;
};
