import type { Kind, Repeat } from '../reminders.ts';
import { resolve } from './resolve.ts';
import { loadModel } from './model.ts';
import type { Slots } from './rules.ts';
import weights from './weights.ts';

export type Understood = { title: string; at: number | null; repeat: Repeat; kind: Kind; unsupported: boolean };

export const toReminder = (slots: Slots, now: number): Understood => ({ title: slots.title, kind: slots.kind, ...resolve(slots.when, slots.repeat, now) });

let model: ((text: string) => Slots) | null = null;
/** 가중치는 처음 쓸 때 한 번만 풉니다. */
export const parseModel = (text: string) => (model ??= loadModel(weights))(text);

/** 문장에서 시간이나 반복을 찾았을 때만 결과를 돌려줍니다. */
export const understand = (text: string, now: number, parse: (text: string) => Slots = parseModel): Understood | null => {
  const r = toReminder(parse(text), now);
  return r.title && (r.at !== null || r.repeat !== 'once' || r.unsupported) ? r : null;
};
