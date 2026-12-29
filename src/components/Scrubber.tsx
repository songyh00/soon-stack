import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, withSpring, type SharedValue } from 'react-native-reanimated';
import { inverseAt, lerpAt } from '@/lib/curve';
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
  const x = (ms: number) => PAD + Math.min(Math.max((ms - from) / SPAN, 0), 1) * line;
  // 맨 앞 알림을 볼 때 손잡이는 현재 시각에 머뭅니다.
  const xs = useMemo(() => {
    const pos = (ms: number) => PAD + Math.min(Math.max((ms - from) / SPAN, 0), 1) * line;
    return items.map((r, i) => (i === 0 ? pos(Math.min(now, Math.max(dueAt(items[1] ?? r), now))) : Math.max(pos(dueAt(r)), pos(now))));
  }, [items, now, from, line]);
  const last = items.length - 1;
  const pan = usePanGesture({
    minDistance: 0,
    onActivate: (e) => {
      'worklet';
      p.set(withSpring(inverseAt(xs, e.x), SPRING));
    },
    onUpdate: (e) => {
      'worklet';
      if (Math.abs(e.translationX) > 3) p.set(inverseAt(xs, e.x));
    },
    onDeactivate: (e) => {
      'worklet';
      p.set(withSpring(Math.min(Math.max(Math.round(inverseAt(xs, e.x)), 0), Math.max(last, 0)), SPRING));
    },
  });
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: (xs.length ? lerpAt(xs, p.value) : PAD) - 18 }] }));
  const current = items[front];
  return (
    <GestureDetector gesture={pan}>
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
          {items.filter((r) => dueAt(r) - from <= SPAN).map((r) => (
            <View key={r.id} style={{ position: 'absolute', left: x(dueAt(r)) - 10, top: 20 }}><KindObject kind={r.kind} size={20} /></View>
          ))}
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
