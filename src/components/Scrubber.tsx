import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, useCompetingGestures, usePanGesture, useTapGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, type SharedValue } from 'react-native-reanimated';
import { inverseAt, lerpAt, spread } from '@/lib/curve';
import { dueAt, fmtWhen, HOUR, type Reminder } from '@/lib/reminders';
import { useTheme } from '@/theme';
import { SPRING } from './CardStack';
import { KindObject } from './KindObject';
import { Glass, Txt } from './ui';

const SPAN = 12 * HOUR;
const PAD = 30;
export function Scrubber({ items, front, now, width, p, onFocus }: {
  items: Reminder[]; front: number; now: number; width: number; p: SharedValue<number>; onFocus: (i: number) => void;
}) {
  const t = useTheme();
  const from = new Date(now).setMinutes(0, 0, 0);
  const line = width - PAD * 2;
  const end = PAD + line;
  // 아이콘과 동그라미가 같은 위치를 씁니다. 12시간 뒤의 알림은 막대 끝 바깥에 차례로 두어 끌어서 고를 수 있게 합니다.
  const xs = useMemo(() => {
    const near = items.filter((r) => dueAt(r) - from <= SPAN);
    const inside = spread(near.map((r) => PAD + ((dueAt(r) - from) / SPAN) * line), PAD, end, 22);
    return [...inside, ...items.slice(near.length).map((_, i) => end + (i + 1) * 22)];
  }, [items, from, line, end]);
  const last = items.length - 1;
  const startX = useSharedValue(0);
  const settle = (to: number) => {
    'worklet';
    p.set(withSpring(Math.min(Math.max(Math.round(to), 0), Math.max(last, 0)), SPRING));
  };
  // 끌기: 막대 어디를 눌러도 지금 위치에서 손가락이 움직인 만큼 옮깁니다.
  const pan = usePanGesture({
    minDistance: 4,
    hitSlop: { top: 10, bottom: 10 },
    onActivate: () => {
      'worklet';
      startX.set(lerpAt(xs, p.value));
    },
    onUpdate: (e) => {
      'worklet';
      p.set(inverseAt(xs, startX.value + e.translationX));
    },
    onDeactivate: () => {
      'worklet';
      settle(p.value);
    },
  });
  // 누르기: 가장 가까운 아이콘으로 갑니다. iOS의 끌기는 손가락이 움직여야 시작하므로 따로 받습니다.
  const tap = useTapGesture({
    maxDistance: 10,
    hitSlop: { top: 10, bottom: 10 },
    onActivate: (e) => {
      'worklet';
      settle(inverseAt(xs, e.x));
    },
  });
  const gesture = useCompetingGestures(pan, tap);
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: (xs.length ? Math.min(lerpAt(xs, p.value), end) : PAD) - 18 }] }));
  const current = items[front];
  return (
    <GestureDetector gesture={gesture}>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="시간 막대"
        accessibilityValue={{ text: current ? `${current.title}, ${fmtWhen(dueAt(current), now)}` : '알림 없음' }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => onFocus(Math.min(Math.max(front + (e.nativeEvent.actionName === 'increment' ? 1 : -1), 0), Math.max(last, 0)))}
        style={{ width, height: 76 }}
      >
        <Glass radius={28} style={StyleSheet.absoluteFill}>
          <View style={{ position: 'absolute', left: PAD, right: PAD, top: 29, height: 2, borderRadius: 1, backgroundColor: t.soft }} />
          {items.map((r, i) => (xs[i] <= end || i === front ? (
            <View key={r.id} style={{ position: 'absolute', left: Math.min(xs[i], end) - 10, top: 20 }}><KindObject kind={r.kind} size={20} /></View>
          ) : null))}
          {[0, 3, 6, 9, 12].map((h) => {
            const hour = new Date(from + h * HOUR).getHours();
            return (
              <Txt key={h} size="caption" color={t.sub} style={{ position: 'absolute', left: PAD + (h / 12) * line - 24, width: 48, top: 51, textAlign: 'center' }}>
                {hour === 0 ? '자정' : hour === 12 ? '정오' : `${hour % 12}시`}
              </Txt>
            );
          })}
        </Glass>
        <Animated.View style={[{ position: 'absolute', left: 0, top: 12, width: 36, height: 36, borderRadius: 18, borderWidth: 2.5, borderColor: t.accent }, knob]} />
      </View>
    </GestureDetector>
  );
}
