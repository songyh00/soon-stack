/** 순수 로직: 시간 계산, 정렬, 완료/미루기, 알림 예약 목록. UI와 네이티브 모듈에 의존하지 않습니다. */
export type Kind = '사람' | '건강' | '일' | '생활';
export type Repeat = 'once' | 'daily' | 'weekly';
export type Reminder = {
  id: string;
  title: string;
  memo: string;
  kind: Kind;
  /** 원래 울릴 시각 (ms) */
  at: number;
  /** 미뤘다면 실제로 울릴 시각 (ms) */
  snoozedTo?: number;
  repeat: Repeat;
  doneAt?: number;
  sample?: boolean;
};

export const MIN = 60_000;
export const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
export const KINDS: Kind[] = ['사람', '건강', '일', '생활'];

export const dueAt = (r: Reminder) => r.snoozedTo ?? r.at;
export const pending = (rs: Reminder[]) =>
  rs.filter((r) => !r.doneAt).sort((a, b) => dueAt(a) - dueAt(b) || a.id.localeCompare(b.id));

/** 날짜 단위 이동은 setDate로 계산해 서머타임에도 시각이 유지됩니다. */
export const addDays = (ms: number, days: number) => {
  const d = new Date(ms);
  d.setDate(d.getDate() + days);
  return d.getTime();
};
export const startOfDay = (ms: number) => new Date(ms).setHours(0, 0, 0, 0);
export const atTime = (dayMs: number, h: number, m = 0) => new Date(dayMs).setHours(h, m, 0, 0);
export const dayDiff = (ms: number, now: number) =>
  Math.round((startOfDay(ms) - startOfDay(now)) / DAY);

const step = (r: Reminder) => (r.repeat === 'daily' ? 1 : 7);

/** 반복 알림을 놓친 채 며칠이 지났으면 가장 최근 회차로 맞춥니다. */
export const normalize = (r: Reminder, now: number): Reminder => {
  if (r.repeat === 'once' || r.doneAt) return r;
  let at = r.at;
  while (addDays(at, step(r)) <= now) at = addDays(at, step(r));
  return at === r.at ? r : { ...r, at, snoozedTo: undefined };
};

export const complete = (r: Reminder, now: number): Reminder => {
  if (r.repeat === 'once') return { ...r, doneAt: now };
  let at = addDays(r.at, step(r));
  while (at <= now) at = addDays(at, step(r));
  return { ...r, at, snoozedTo: undefined };
};

export type Planned = { id: string; title: string; body: string; at: number };
/** iOS는 예약 알림을 64개까지만 보관하므로 가까운 순서로 60개만 예약합니다. */
export const plan = (rs: Reminder[], now: number, limit = 60): Planned[] => {
  const out: Planned[] = [];
  for (const r of pending(rs)) {
    const push = (at: number) => at > now && out.push({ id: r.id, title: r.title, body: r.memo, at });
    push(dueAt(r));
    if (r.repeat !== 'once') {
      const n = r.repeat === 'daily' ? 14 : 4;
      for (let i = 1; i <= n; i++) push(addDays(r.at, step(r) * i));
    }
  }
  return out.sort((a, b) => a.at - b.at).slice(0, limit);
};

export type SnoozeOption = { label: string; at: number };
export const snoozeOptions = (due: number, now: number): SnoozeOption[] => {
  const base = Math.max(due, now);
  const evening = atTime(base, 19);
  return [
    { label: '10분 뒤', at: base + 10 * MIN },
    { label: '1시간 뒤', at: base + HOUR },
    base < evening
      ? { label: dayDiff(base, now) === 0 ? '저녁에' : '그날 저녁', at: evening }
      : { label: '다음 날 아침', at: atTime(addDays(base, 1), 9) },
  ];
};

export const fmtTime = (ms: number) => {
  const d = new Date(ms);
  const h = d.getHours();
  return `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')}`;
};
export const fmtDate = (ms: number) => {
  const d = new Date(ms);
  return `${d.getMonth() + 1}월 ${d.getDate()}일 ${'일월화수목금토'[d.getDay()]}요일`;
};
export const dayLabel = (ms: number, now: number) => {
  const n = dayDiff(ms, now);
  return n === 0 ? '오늘' : n === 1 ? '내일' : n === 2 ? '모레' : n === -1 ? '어제' : fmtDate(ms);
};
/** 오늘이면 시각만, 다른 날이면 날짜까지 */
export const fmtWhen = (ms: number, now: number) =>
  dayDiff(ms, now) === 0 ? fmtTime(ms) : `${dayLabel(ms, now)} ${fmtTime(ms)}`;

export const countdown = (ms: number, now: number) => {
  const diff = ms - now;
  if (diff <= 0) {
    const m = Math.floor(-diff / MIN);
    if (m < 1) return '지금';
    if (m < 60) return `${m}분 지남`;
    if (m < 1440) return `${Math.floor(m / 60)}시간 지남`;
    return `${Math.floor(m / 1440)}일 지남`;
  }
  const m = Math.ceil(diff / MIN);
  if (m < 60) return `${m}분 뒤`;
  if (m < 1440) return `${Math.floor(m / 60)}시간 뒤`;
  const n = dayDiff(ms, now);
  return n === 1 ? '내일' : `${n}일 뒤`;
};
export const partOfDay = (ms: number) => {
  const h = new Date(ms).getHours();
  return h < 5 ? '새벽' : h < 11 ? '아침' : h < 17 ? '낮' : h < 21 ? '저녁' : '밤';
};
/** 하늘 단계: 0 낮, 1 노을, 2 밤 */
export const skyLevel = (ms: number) => {
  const d = new Date(ms);
  const h = d.getHours() + d.getMinutes() / 60;
  return h >= 6.5 && h < 17 ? 0 : (h >= 17 && h < 20) || (h >= 5 && h < 6.5) ? 1 : 2;
};

export const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

/** 처음 실행했을 때 보여줄 예시. 첫 알림은 2분 뒤에 실제로 울립니다. */
export const samples = (now: number): Reminder[] => {
  const base = Math.floor(now / MIN) * MIN;
  const mk = (title: string, memo: string, kind: Kind, at: number): Reminder => ({
    id: newId(), title, memo, kind, at, repeat: 'once', sample: true,
  });
  return [
    mk('비타민 먹기', '식사 후 한 알', '건강', base + 2 * MIN),
    mk('시안 보내기', '민지 님에게 메일로', '일', base + 32 * MIN),
    mk('세탁소 들르기', '코트 2벌 찾기', '생활', base + 4 * HOUR),
    mk('엄마한테 전화', '주말 약속 정하기', '사람', base + 5.5 * HOUR),
    mk('스트레칭', '자기 전 10분', '건강', base + 8 * HOUR),
  ];
};
