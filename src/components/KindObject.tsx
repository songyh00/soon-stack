import { memo, useMemo, useState } from 'react';
import { View } from 'react-native';
import Svg, { Defs, Ellipse, RadialGradient, Stop, SvgXml } from 'react-native-svg';
import type { Kind } from '@/lib/reminders';

type StopSpec = [offset: number, color: string, opacity?: number];
const stops = (s: StopSpec[]) => s.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('');
const lg = (id: string, x1: number, y1: number, x2: number, y2: number, s: StopSpec[]) =>
  `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops(s)}</linearGradient>`;
const svg = (b: string) => `<svg width="120" height="120" viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg">${b}</svg>`;

/** 피그마 '오브젝트' 컴포넌트와 같은 도형 */
const art: Record<Kind, string> = {
  건강: svg(`<defs>${lg('pa', 60, 36, 60, 84, [[0, '#FFB59E'], [0.45, '#F0603C'], [0.85, '#B92F14'], [1, '#E9694A']])}${lg('pb', 60, 36, 60, 84, [[0, '#FFFFFF', 0.98], [0.5, '#FFE4DA', 0.92], [0.85, '#E3A691', 0.95], [1, '#FFF1EB', 0.95]])}</defs><g transform="rotate(-38 60 60)"><path d="M60 35H36a25 25 0 0 0 0 50H60z" fill="url(#pa)"/><path d="M60 35H84a25 25 0 0 1 0 50H60z" fill="url(#pb)"/><rect x="59" y="35" width="2.4" height="50" fill="#8E2410" fill-opacity="0.35"/><rect x="30" y="41" width="60" height="7" rx="3.5" fill="#fff" fill-opacity="0.7"/></g>`),
  일: svg(`<defs>${lg('ca', 20, 14, 100, 58, [[0, '#D8E9FF'], [1, '#7FB1FA']])}${lg('cb', 20, 36, 60, 106, [[0, '#5B95F2'], [1, '#1D4FBF']])}${lg('cc', 100, 36, 60, 106, [[0, '#3A70DA'], [1, '#10327F']])}</defs><g stroke-width="8" stroke-linejoin="round"><path d="M22 40L60 60V102L22 81z" fill="url(#cb)" stroke="url(#cb)"/><path d="M98 40L60 60V102L98 81z" fill="url(#cc)" stroke="url(#cc)"/><path d="M60 18L98 38L60 58L22 38z" fill="url(#ca)" stroke="url(#ca)"/></g><path d="M24 41L60 60.5L96 41" stroke="#fff" stroke-opacity="0.75" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M60 62V100" stroke="#fff" stroke-opacity="0.4" stroke-width="2" stroke-linecap="round"/>`),
  생활: svg(`<defs>${lg('ra', 24, 20, 96, 100, [[0, '#FFE9A8'], [0.45, '#F5B431'], [1, '#B56A05']])}${lg('rb', 84, 86, 40, 36, [[0, '#FFE7A0'], [1, '#A85F04']])}</defs><circle cx="60" cy="60" r="33" stroke="url(#ra)" stroke-width="28"/><circle cx="60" cy="60" r="21" stroke="url(#rb)" stroke-width="5"/><path d="M24 48A38 38 0 0 1 58 22" stroke="#fff" stroke-opacity="0.8" stroke-width="6" stroke-linecap="round"/><path d="M97 72A39 39 0 0 1 74 96" stroke="#fff" stroke-opacity="0.35" stroke-width="4" stroke-linecap="round"/>`),
  사람: svg(`<defs><radialGradient id="sa" gradientUnits="userSpaceOnUse" cx="44" cy="38" r="70">${stops([[0, '#D6FFEF'], [0.42, '#48C79C'], [1, '#075C4B']])}</radialGradient>${lg('sb', 60, 70, 60, 106, [[0, '#C9FFEC', 0], [1, '#C9FFEC', 0.75]])}</defs><circle cx="60" cy="60" r="47" fill="url(#sa)"/><path d="M20 78a43 43 0 0 0 80 0a60 60 0 0 1 -80 0z" fill="url(#sb)"/><ellipse cx="43" cy="36" rx="15" ry="8" transform="rotate(-36 43 36)" fill="#fff" fill-opacity="0.85"/>`),
};

let count = 0;
/** 화면마다 그라데이션 ID가 겹치지 않게 고유한 번호를 붙입니다. */
const unique = (xml: string, n: number) => xml.replace(/id="(\w+)"/g, `id="$1${n}"`).replace(/url\(#(\w+)\)/g, `url(#$1${n})`);

export const KindObject = memo(function KindObject({ kind, size, shadow }: { kind: Kind; size: number; shadow?: boolean }) {
  const [n] = useState(() => ++count);
  const xml = useMemo(() => unique(art[kind], n), [kind, n]);
  return (
    <View pointerEvents="none" style={{ width: size, height: size }}>
      {shadow ? (
        <Svg width={size} height={size * 0.3} viewBox="0 0 100 30" style={{ position: 'absolute', bottom: -size * 0.12 }}>
          <Defs>
            <RadialGradient id={`shadow${n}`} cx="50%" cy="50%" rx="50%" ry="50%">
              <Stop offset="0" stopColor="#0D2640" stopOpacity="0.34" />
              <Stop offset="1" stopColor="#0D2640" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Ellipse cx="50" cy="15" rx="42" ry="14" fill={`url(#shadow${n})`} />
        </Svg>
      ) : null}
      <SvgXml xml={xml} width={size} height={size} />
    </View>
  );
});
