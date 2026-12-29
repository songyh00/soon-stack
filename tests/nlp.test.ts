import test from 'node:test';
import assert from 'node:assert/strict';
import { understand } from '../src/lib/nlp/index.ts';
import { resolve } from '../src/lib/nlp/resolve.ts';
import { parseRules, tidyTitle } from '../src/lib/nlp/rules.ts';

// 2026-12-29 화요일 14:28
const now = new Date(2026, 11, 29, 14, 28).getTime();
const at = (y: number, mo: number, d: number, h: number, m = 0) => new Date(y, mo - 1, d, h, m).getTime();
const show = (ms: number | null) => (ms === null ? null : new Date(ms).toString().slice(0, 21));
const cases: [string, string, number | null, string?][] = [
  ['내일 저녁 7시에 엄마한테 전화', '엄마한테 전화', at(2026, 12, 30, 19)],
  ['30분 뒤에 빨래 꺼내기', '빨래 꺼내기', at(2026, 12, 29, 14, 58)],
  ['한 시간 반 뒤 회의', '회의', at(2026, 12, 29, 15, 58)],
  ['금요일까지 보고서 제출', '보고서 제출', at(2027, 1, 1, 9)],
  ['다음 주 화요일 오전 10시 반 치과', '치과', at(2027, 1, 5, 10, 30)],
  ['이번 주 일요일 점심 할머니 댁', '할머니 댁', at(2027, 1, 3, 12)],
  ['1월 3일 3시 미팅', '미팅', at(2027, 1, 3, 15)],
  ['3일 뒤 택배 반품', '택배 반품', at(2027, 1, 1, 9)],
  ['9시에 약 먹으라고 알려줘', '약 먹기', at(2026, 12, 29, 21)],
  ['화요일 2시 수업', '수업', at(2027, 1, 5, 14)],
  ['오늘 밤 12시 공연 예매', '공연 예매', at(2026, 12, 30, 0)],
  ['새벽 5시 공항 출발', '공항 출발', at(2026, 12, 30, 5)],
  ['매일 아침 8시 비타민 먹기', '비타민 먹기', at(2026, 12, 30, 8), 'daily'],
  ['매주 목요일 분리수거', '분리수거', at(2026, 12, 31, 9), 'weekly'],
  ['월요일마다 18:30 요가', '요가', at(2027, 1, 4, 18, 30), 'weekly'],
  ['우유 사기', '우유 사기', null],
  ['아침마다 허리 운동', '허리 운동', at(2026, 12, 30, 9), 'daily'],
  ['한 달 뒤 구독 해지', '구독 해지', at(2027, 1, 29, 9)],
];
for (const [text, title, time, repeat = 'once'] of cases) {
  test(`문장: ${text}`, () => {
    const s = parseRules(text);
    const r = resolve(s.when, s.repeat, now);
    assert.deepEqual([s.title, show(r.at), r.repeat], [title, show(time), repeat]);
  });
}
test('지원하지 않는 반복은 표시한다', () => assert.equal(resolve('', '매달', now).unsupported, true));
test('명령하는 말투를 할 일로 다듬는다', () => {
  assert.equal(tidyTitle('전화하라고 알려줘'), '전화하기');
  assert.equal(tidyTitle('과제 제출해야 해'), '과제 제출하기');
});
test('앱에 넣은 모델이 문장을 알림으로 바꾼다', () => {
  const r = understand('내일 저녁 7시에 엄마한테 전화', now)!;
  assert.deepEqual([r.title, show(r.at), r.repeat, r.kind], ['엄마한테 전화', show(at(2026, 12, 30, 19)), 'once', '사람']);
  assert.equal(understand('내일7시에 보고서 제출', now)!.title, '보고서 제출');
});
test('시간이 없는 문장은 제안하지 않는다', () => { for (const s of ['우유 사기', '엄마', '', 'ㅇ']) assert.equal(understand(s, now), null, s); });
