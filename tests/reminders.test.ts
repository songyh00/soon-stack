import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../src/lib/reminders.ts';
import { inverseAt, lerpAt, spread } from '../src/lib/curve.ts';

const T = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m).getTime();
const now = T(29, 14, 28);
const r = (o: Partial<R.Reminder> = {}): R.Reminder => ({ id: 'a', title: '약', memo: '', kind: '건강', at: T(29, 14, 30), repeat: 'once', ...o });

test('정렬은 미룬 시각을 기준으로 한다', () => {
  const list = [r({ id: 'a', snoozedTo: T(29, 19) }), r({ id: 'b', at: T(29, 15) }), r({ id: 'c', doneAt: 1 })];
  assert.deepEqual(R.pending(list).map((x) => x.id), ['b', 'a']);
});
test('한 번 알림은 완료 처리된다', () => assert.equal(R.complete(r(), now).doneAt, now));
test('매일 알림은 미리 완료하면 오늘 회차를 건너뛴다', () => {
  const c = R.complete(r({ repeat: 'daily', snoozedTo: T(29, 15) }), now);
  assert.equal(c.at, T(30, 14, 30)); assert.equal(c.snoozedTo, undefined); assert.equal(c.doneAt, undefined);
});
test('매주 알림은 7일 뒤로 넘어간다', () => assert.equal(R.complete(r({ repeat: 'weekly', at: T(20, 9) }), now).at, new Date(2027, 0, 3, 9).getTime()));
test('놓친 반복 알림은 최근 회차로 맞춘다', () => {
  assert.equal(R.normalize(r({ repeat: 'daily', at: T(25, 9) }), now).at, T(29, 9));
  const soon = r({ repeat: 'daily' }); assert.equal(R.normalize(soon, now), soon);
});
test('예약은 미래만, 시간순, 최대 60개', () => {
  assert.equal(R.plan([r({ at: T(29, 14) })], now).length, 0);
  assert.equal(R.plan([r({ doneAt: 1 })], now).length, 0);
  const many = R.plan(Array.from({ length: 9 }, (_, i) => r({ id: String(i), repeat: 'daily' })), now);
  assert.equal(many.length, 60); assert.ok(many.every((x, i) => !i || many[i - 1].at <= x.at));
  assert.equal(R.plan([r({ repeat: 'daily' })], now).length, 15);
});
test('미룬 매일 알림도 다음 날은 원래 시각에 울린다', () => {
  const p = R.plan([r({ repeat: 'daily', snoozedTo: T(29, 19) })], now);
  assert.deepEqual([p[0].at, p[1].at], [T(29, 19), T(30, 14, 30)]);
});
test('미루기 선택지', () => {
  assert.deepEqual(R.snoozeOptions(T(29, 14, 30), now).map((o) => o.at), [T(29, 14, 40), T(29, 15, 30), T(29, 19)]);
  assert.deepEqual(R.snoozeOptions(T(29, 19), now)[2], { label: '다음 날 아침', at: T(30, 9) });
  assert.equal(R.snoozeOptions(T(29, 10), now)[0].at, now + 10 * R.MIN);
});
test('문구', () => {
  assert.equal(R.fmtTime(T(29, 0, 5)), '오전 12:05'); assert.equal(R.fmtTime(T(29, 12)), '오후 12:00');
  assert.equal(R.countdown(T(29, 14, 30), now), '2분 뒤'); assert.equal(R.countdown(now, now), '지금');
  assert.equal(R.countdown(T(29, 14), now), '28분 지남'); assert.equal(R.countdown(T(29, 18, 30), now), '4시간 뒤');
  assert.equal(R.countdown(T(30, 15), now), '내일'); assert.equal(R.countdown(T(29, 15, 28), now), '1시간 뒤');
  assert.equal(R.fmtDate(now), '12월 29일 화요일'); assert.equal(R.fmtWhen(T(30, 9), now), '내일 오전 9:00');
});
test('하늘 단계', () => assert.deepEqual([12, 18, 22, 5].map((h) => R.skyLevel(T(29, h))), [0, 1, 2, 1]));
test('막대 위치 변환은 서로 역함수이고 겹친 값에도 안전하다', () => {
  const xs = [30, 50, 50, 120, 332];
  for (const p of [0, 0.5, 2.25, 3.5, 4]) assert.ok(Math.abs(inverseAt(xs, lerpAt(xs, p)) - p) < 1e-9);
  assert.equal(inverseAt(xs, 999), 4); assert.ok(Number.isFinite(inverseAt(xs, 50))); assert.equal(inverseAt([], 5), 0); assert.equal(lerpAt([], 1), 0);
});
test('겹치는 아이콘은 막대 안에서 벌어진다', () => {
  assert.deepEqual(spread([30, 32, 200], 30, 300, 22), [30, 52, 200]);
  assert.deepEqual(spread([290, 295, 300], 30, 300, 22), [256, 278, 300]);
  assert.deepEqual(spread([0, 0, 0], 0, 20, 22), [0, 10, 20]);
  assert.deepEqual(spread([], 0, 10, 5), []);
});
