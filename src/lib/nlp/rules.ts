/** 규칙 기반 파서: 정규식으로 시간 표현을 찾고, 남은 말을 할 일로 봅니다. 모델과 비교하는 기준선입니다. */
import type { Kind } from '../reminders.ts';
import { AFTER, normalize, NUM, PART, WEEK } from './resolve.ts';

export type Slots = { title: string; when: string; repeat: string; kind: Kind };

const TAIL = '(?:까지는?|쯤에?|정도에?|에는|에)?';
const END = '(?=\\s|,|$)';
const WHEN = new RegExp(`(?<![가-힣\\d])(?:${[
  `${NUM}\\s*시간(?:\\s*(?:\\d{1,2}\\s*분|반))?\\s*${AFTER}`,
  `\\d{1,3}\\s*분\\s*${AFTER}`,
  `(?:하루|이틀|사흘|나흘|일주일|열흘|보름|\\d{1,3}\\s*일|${NUM}\\s*주일?|${NUM}\\s*(?:달|개월))\\s*${AFTER}`,
  '\\d{1,2}\\s*월\\s*\\d{1,2}\\s*일',
  `(?:${WEEK}\\s*)?[월화수목금토일]요일(?=마다|${TAIL}${END})`,
  `(?:${WEEK}\\s*)?주말`,
  WEEK,
  '오늘|내일\\s*모레|내일|모레|글피|이따가?',
  '\\d{1,2}일',
  `(?:${PART}\\s*)?(?:${NUM}\\s*시(?!간)(?:\\s*(?:\\d{1,2}\\s*분|반))?|\\d{1,2}:\\d{2})`,
  `정오|자정|${PART}`,
].join('|')})(?:(?=마다)|${TAIL}${END})`, 'g');
const REPEAT = /(?<![가-힣])(?:매일|날마다|매주|주마다|매달|매월|매년|평일마다|평일)(?=\s|,|$)|마다(?=\s|,|$)/g;

const KEYWORDS: [Kind, RegExp][] = [
  ['건강', /비타민|영양제|유산균|병원|치과|안과|피부과|한의원|검진|접종|운동|헬스|스트레칭|요가|필라테스|러닝|조깅|산책|물 마시|혈압|혈당|렌즈|안약|연고|(?:^|\s)약(?:\s|$|을)/],
  ['일', /회의|미팅|보고서|메일|발표|과제|시안|제출|면접|논문|자료|코드|배포|계약|결재|시험|공부|수업|스터디|이력서|마감|출근|세미나|실험/],
  ['사람', /전화|생일|약속|선물|엄마|아빠|어머니|아버지|할머니|할아버지|친구|동생|언니|누나|오빠|이모|삼촌|연락|답장|안부|축하|데이트|모임|결혼식|만나/],
  ['생활', /세탁|빨래|청소|장보기|마트|택배|분리수거|쓰레기|공과금|관리비|월세|주문|예약|반납|화분|사료|설거지|환불|충전|이사|은행|미용실/],
];
export const guessKind = (title: string): Kind => KEYWORDS.find(([, re]) => re.test(title))?.[0] ?? '생활';

/** "약 먹으라고 알려줘" → "약 먹기" */
export const tidyTitle = (raw: string) =>
  raw
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[\s,]*(?:좀\s*)?(?:잊지\s*(?:말고|않게)\s*)?(?:(?:알려|말해|깨워|리마인드\s*해|기억나게\s*해)\s*(?:줘요?|주세요|줄래)|알림\s*(?:맞춰\s*줘|해\s*줘|설정(?:해\s*줘)?|추가(?:해\s*줘)?)?)[.!?~]*$/, '')
    .replace(/(?:하는|할)\s*거$/, '하기')
    .replace(/해야\s*(?:해|돼|함|됨|한다)[.!]?$/, '하기')
    .replace(/으라고$/, '기')
    .replace(/(?<=[가-힣])라고$/, '기')
    .replace(/^[\s,]+|[\s,.!~]+$/g, '');

export const parseRules = (text: string): Slots => {
  const cut = (re: RegExp, s: string, out: string[]) => s.replace(re, (m) => { out.push(m); return ' '.repeat(m.length); });
  const when: string[] = [];
  const repeat: string[] = [];
  const rest = cut(REPEAT, cut(WHEN, normalize(text), when), repeat);
  const title = tidyTitle(rest);
  return { title, when: when.join(' '), repeat: repeat.join(' '), kind: guessKind(title) };
};
