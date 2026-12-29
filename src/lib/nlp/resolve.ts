/** 시간 표현("내일 저녁 7시")을 실제 시각으로 바꿉니다. 규칙 기반 파서와 모델이 함께 씁니다. */
import { addDays, atTime, HOUR, MIN, startOfDay, type Repeat } from '../reminders.ts';

const WORDS: Record<string, number> = { 한: 1, 두: 2, 세: 3, 네: 4, 다섯: 5, 여섯: 6, 일곱: 7, 여덟: 8, 아홉: 9, 열: 10, 열한: 11, 열두: 12 };
export const NUM = '(?:\\d{1,3}|열두|열한|열|한|두|세|네|다섯|여섯|일곱|여덟|아홉)';
export const PART = '(?:오전|오후|아침|점심|저녁|새벽|밤|낮)';
export const WEEK = '(?:이번\\s*주|다다음\\s*주|다음\\s*주|담\\s*주)';
export const AFTER = '(?:뒤|후|있다가|이따가?)';
const DAYS: Record<string, number> = { 하루: 1, 이틀: 2, 사흘: 3, 나흘: 4, 일주일: 7, 열흘: 10, 보름: 15 };
const num = (s: string) => WORDS[s] ?? Number(s);
const mondayBased = (ms: number) => (new Date(ms).getDay() + 6) % 7;

const TENS: Record<string, string> = { 오: '5', 십: '10', 십오: '15', 이십: '20', 삼십: '30', 사십: '40', 오십: '50' };
/** 줄임말과 한자어 숫자를 표준 표현으로 바꿉니다: 낼 → 내일, 목욜 → 목요일, 삼십분 → 30분 */
export const normalize = (s: string) =>
  s
    .replace(/(?<![가-힣])낼(?=\s|까지|$)/g, '내일')
    .replace(/(?<![가-힣])([월화수목금토일])욜/g, '$1요일')
    .replace(/(?<![가-힣])(십오|이십|삼십|사십|오십|십|오)(?=\s*분)/g, (m) => TENS[m]);

export type Resolved = { at: number | null; repeat: Repeat; unsupported: boolean };

export const resolve = (when: string, repeatText: string, now: number): Resolved => {
  const s = normalize(when.replace(/\s+/g, ' '));
  const unsupported = /매달|매월|매년|평일/.test(repeatText);
  // "월요일마다"는 매주, "아침마다"는 매일입니다.
  const repeat: Repeat = unsupported ? 'once' : /매주|주마다/.test(repeatText) || (/마다/.test(repeatText) && /요일/.test(s)) ? 'weekly' : /매일|마다/.test(repeatText) ? 'daily' : 'once';
  const done = (at: number | null): Resolved => ({ at, repeat, unsupported });

  // 지금부터 얼마 뒤
  const rel = s.match(new RegExp(`(${NUM})\\s*시간(?:\\s*(?:(\\d{1,2})\\s*분|(반)))?\\s*${AFTER}`));
  const base = Math.floor(now / MIN) * MIN;
  if (rel) return done(base + num(rel[1]) * HOUR + (rel[3] ? 30 : Number(rel[2] ?? 0)) * MIN);
  const relMin = s.match(new RegExp(`(\\d{1,3})\\s*분\\s*${AFTER}`));
  if (relMin) return done(base + Number(relMin[1]) * MIN);

  // 날짜
  const today = startOfDay(now);
  let day: number | null = null;
  /** 시각이 이미 지났을 때 다음으로 넘길 일수. 0이면 넘기지 않습니다. */
  let roll = 0;
  const after = s.match(new RegExp(`(하루|이틀|사흘|나흘|일주일|열흘|보름|(\\d{1,3})\\s*일|(${NUM})\\s*주일?|(${NUM})\\s*(?:달|개월))\\s*${AFTER}`));
  const md = s.match(/(\d{1,2})\s*월\s*(\d{1,2})\s*일/);
  const dom = s.match(/(?<!\d)(\d{1,2})일/);
  const dow = s.match(/([월화수목금토일])요일/);
  const week = s.match(new RegExp(WEEK))?.[0].replace(/\s/g, '');
  const weeks = week === '이번주' ? 0 : week === '다다음주' ? 2 : week ? 1 : null;
  const monday = addDays(today, -mondayBased(today));
  if (after) {
    if (after[4]) {
      const d = new Date(today);
      const date = d.getDate();
      d.setMonth(d.getMonth() + num(after[4]), 1);
      d.setDate(Math.min(date, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
      day = d.getTime();
    } else day = addDays(today, after[2] ? Number(after[2]) : after[3] ? num(after[3]) * 7 : DAYS[after[1]]);
  } else if (md) {
    const y = new Date(now).getFullYear();
    const t = new Date(y, Number(md[1]) - 1, Number(md[2])).getTime();
    day = t < today ? new Date(y + 1, Number(md[1]) - 1, Number(md[2])).getTime() : t;
  } else if (dow) {
    const i = '월화수목금토일'.indexOf(dow[1]);
    if (weeks !== null) day = addDays(monday, weeks * 7 + i);
    else {
      day = addDays(today, (i - mondayBased(today) + 7) % 7);
      roll = 7;
    }
  } else if (/주말/.test(s)) day = weeks ? addDays(monday, weeks * 7 + 5) : mondayBased(today) === 6 ? today : addDays(monday, 5);
  else if (/내일\s*모레|모레/.test(s)) day = addDays(today, 2);
  else if (/글피/.test(s)) day = addDays(today, 3);
  else if (/내일/.test(s)) day = addDays(today, 1);
  else if (/오늘|이따/.test(s)) day = today;
  else if (weeks !== null) day = addDays(today, weeks * 7);
  else if (dom) {
    const d = new Date(today);
    if (Number(dom[1]) < d.getDate()) d.setMonth(d.getMonth() + 1, 1);
    d.setDate(Number(dom[1]));
    day = d.getTime();
  }

  // 시각
  const part = s.match(new RegExp(PART))?.[0];
  const clock = s.match(new RegExp(`(${NUM})\\s*시(?!간)(?:\\s*(?:(\\d{1,2})\\s*분|(반)))?`)) ?? s.match(/(\d{1,2}):(\d{2})/);
  let minutes: number | null = null;
  let vague = false;
  if (clock) {
    let h = num(clock[1]);
    const m = clock[3] ? 30 : Number(clock[2] ?? 0);
    if (h > 24 || m > 59) return done(null);
    if (h <= 12) {
      if (part === '오전' || part === '아침' || part === '새벽') h %= 12;
      else if (part === '오후' || part === '저녁') h = (h % 12) + 12;
      else if (part === '점심' || part === '낮') h = h >= 10 ? h : h + 12;
      else if (part === '밤') h = h === 12 ? 24 : h <= 5 ? h + 24 : h + 12;
      else {
        // 오전/오후를 말하지 않았으면 보통 깨어 있는 시간으로 봅니다: 7~11시는 오전, 12~6시는 오후.
        if (h < 7) h += 12;
        vague = h < 12;
      }
    }
    minutes = h * 60 + m;
  } else if (/정오/.test(s)) minutes = 12 * 60;
  else if (/자정/.test(s)) minutes = 24 * 60;
  else if (part) minutes = { 오전: 9, 오후: 14, 아침: 9, 점심: 12, 저녁: 19, 새벽: 6, 밤: 21, 낮: 14 }[part]! * 60;

  if (day === null && minutes === null) return done(null);
  const make = (d: number, min: number) => atTime(addDays(d, Math.floor(min / 1440)), Math.floor((min % 1440) / 60), min % 60);
  if (minutes === null) {
    const at = make(day!, 9 * 60);
    return done(at > now ? at : day === today ? Math.ceil((now + HOUR) / (5 * MIN)) * 5 * MIN : roll ? addDays(at, roll) : at);
  }
  let at = make(day ?? today, minutes);
  if (at <= now && vague && (day ?? today) === today) at = make(today, minutes + 720);
  if (at <= now && day === null) at = make(addDays(today, 1), minutes);
  if (at <= now && roll) at = addDays(at, roll);
  return done(at);
};
