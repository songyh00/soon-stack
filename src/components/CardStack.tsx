import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { Extrapolation, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSequence, withSpring, withTiming, type SharedValue } from 'react-native-reanimated';
import { countdown, dueAt, fmtWhen, type Reminder } from '@/lib/reminders';
import { useTheme } from '@/theme';
import { KindObject } from './KindObject';
import { Button, Flat, Glass, Tap, Txt } from './ui';

export const CARD_H = 256;
const DEPTHS = [0, 1, 2, 3, 4];
const SCALES = [1, 0.9, 0.81, 0.73, 0.66];
const LIFTS = [0, 62, 114, 158, 198];
export const SPRING = { damping: 22, stiffness: 190, mass: 0.9 };

type CardProps = {
  item: Reminder; index: number; front: number; now: number; width: number; top: number; p: SharedValue<number>; leaving?: boolean;
  onFocus: () => void; onOpen: () => void; onSnooze: () => void; onDone: () => void;
};
function Card({ item, index, front, now, width, top, p, leaving, onFocus, onOpen, onSnooze, onDone }: CardProps) {
  const t = useTheme();
  const still = useReducedMotion();
  // 새 카드는 뒤에서 앞으로, 되돌린 카드는 앞에서 안으로 들어옵니다.
  const idx = useSharedValue(index <= front ? index - 1 : index + 1);
  const float = useSharedValue(0);
  const isFront = index === front && !leaving;
  useEffect(() => {
    idx.value = withSpring(leaving ? index - 1.2 : index, SPRING);
  }, [idx, index, leaving]);
  useEffect(() => {
    float.value = isFront && !still
      ? withRepeat(withSequence(withTiming(1, { duration: 1900 }), withTiming(0, { duration: 1900 })), -1)
      : withTiming(0);
  }, [float, isFront, still]);

  // 화면 위로 넘치는 뒤쪽 카드는 숨깁니다.
  const visible = LIFTS.filter((l) => l <= top).length;
  const style = useAnimatedStyle(() => {
    const d = idx.value - p.value;
    const s = d >= 0 ? interpolate(d, DEPTHS, SCALES, Extrapolation.CLAMP) : 1 - d * 0.35;
    const lift = d >= 0 ? interpolate(d, DEPTHS, LIFTS, Extrapolation.CLAMP) : d * 130;
    const y = top - lift + (CARD_H / 2) * s - CARD_H / 2;
    return {
      opacity: interpolate(d, [-0.75, -0.1, visible - 1, visible - 0.4], [0, 1, 1, 0], Extrapolation.CLAMP),
      transform: [{ translateY: y }, { scale: s }],
    };
  });
  // 기울임은 안쪽 뷰에만 줍니다. 바깥 뷰는 평면이라 zIndex 순서대로 쌓입니다.
  const tilt = useAnimatedStyle(() => ({
    transform: [{ perspective: 900 }, { rotateX: `${interpolate(idx.value - p.value, [-1, 0, 1], [-14, 0, 9], Extrapolation.CLAMP)}deg` }],
  }));
  const body = useAnimatedStyle(() => ({ opacity: interpolate(Math.abs(idx.value - p.value), [0, 0.6], [1, 0], Extrapolation.CLAMP) }));
  const object = useAnimatedStyle(() => ({ transform: [{ perspective: 500 }, { translateY: -7 * float.value }, { rotateY: `${interpolate(float.value, [0, 1], [-10, 10])}deg` }] }));
  const when = fmtWhen(dueAt(item), now);

  return (
    <Animated.View
      collapsable={false}
      testID="card"
      pointerEvents={leaving || index < front ? 'none' : 'auto'}
      accessibilityElementsHidden={leaving || index < front}
      style={[styles.card, { width, zIndex: 1000 - index }, style]}
    >
      <Animated.View style={[styles.face, tilt]}>
      <Glass radius={36} moving style={styles.inner}>
        <View style={styles.row}>
          <Txt size="heading" numberOfLines={1} style={{ flex: 1 }}>{item.title}</Txt>
          <Txt size="label" color={t.sub}>{when}</Txt>
        </View>
        <Animated.View style={[{ flex: 1, gap: 10 }, body]} importantForAccessibility={isFront ? 'auto' : 'no-hide-descendants'} accessibilityElementsHidden={!isFront}>
          <Tap style={[styles.row, { flex: 1 }]} onPress={onOpen} accessibilityLabel={`${item.title} 수정, ${when}, ${countdown(dueAt(item), now)}`}>
            <View style={{ flex: 1 }}>
              <Txt size="hero" numberOfLines={1} adjustsFontSizeToFit>{countdown(dueAt(item), now)}</Txt>
              {item.memo ? <Txt size="label" color={t.sub} numberOfLines={1}>{item.memo}</Txt> : null}
            </View>
            <Flat><Animated.View style={object}><KindObject kind={item.kind} size={112} shadow /></Animated.View></Flat>
          </Tap>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button label="미루기" kind="soft" style={{ flex: 1 }} onPress={onSnooze} />
            <Button label="완료" style={{ flex: 1 }} onPress={onDone} />
          </View>
        </Animated.View>
        {!isFront && !leaving ? <Tap style={StyleSheet.absoluteFill} onPress={onFocus} accessibilityLabel={`${item.title}, ${when}, 앞으로 가져오기`} /> : null}
      </Glass>
      </Animated.View>
    </Animated.View>
  );
}

export function CardStack({ items, front, now, width, height, p, onFocus, onOpen, onSnooze, onDone }: {
  items: Reminder[]; front: number; now: number; width: number; height: number; p: SharedValue<number>;
  onFocus: (i: number) => void; onOpen: (r: Reminder) => void; onSnooze: (r: Reminder) => void; onDone: (r: Reminder) => void;
}) {
  const last = items.length - 1;
  const start = useSharedValue(0);
  const pan = usePanGesture({
    activeOffsetY: [-12, 12],
    onActivate: () => {
      'worklet';
      start.value = p.value;
    },
    onUpdate: (e) => {
      'worklet';
      const raw = start.value + e.translationY / 140;
      p.set(raw < 0 ? raw * 0.25 : raw > last ? last + (raw - last) * 0.25 : raw);
    },
    onDeactivate: (e) => {
      'worklet';
      const target = Math.round(p.value + e.velocityY / 1400);
      p.set(withSpring(Math.min(Math.max(target, 0), Math.max(last, 0)), SPRING));
    },
  });

  // 완료되어 목록에서 빠진 카드가 화면 앞으로 지나가는 동안만 남겨 둡니다.
  const [gone, setGone] = useState<{ item: Reminder; index: number }[]>([]);
  const before = useRef(items);
  useEffect(() => {
    const removed = before.current.map((item, index) => ({ item, index })).filter(({ item }) => !items.some((r) => r.id === item.id));
    before.current = items;
    setGone((g) => {
      const next = [...g.filter(({ item }) => !items.some((r) => r.id === item.id)), ...removed];
      return next.length || g.length ? next : g;
    });
    if (!removed.length) return;
    const ids = new Set(removed.map((x) => x.item.id));
    const timer = setTimeout(() => setGone((g) => g.filter((x) => !ids.has(x.item.id))), 450);
    return () => clearTimeout(timer);
  }, [items]);

  const common = { now, width, top: height - CARD_H - 12, p, front };
  const shown = [
    ...items.map((item, index) => ({ item, index, leaving: false })).filter(({ index }) => index >= front - 1 && index <= front + 5),
    ...gone.filter(({ item }) => !items.some((r) => r.id === item.id)).map((g) => ({ ...g, leaving: true })),
  ].sort((a, b) => b.index - a.index);
  return (
    <GestureDetector gesture={pan}>
      <View style={{ height, alignItems: 'center' }}>
        {shown.map(({ item, index, leaving }) => (
          <Card key={item.id} {...common} item={item} index={index} leaving={leaving}
            onFocus={() => onFocus(index)} onOpen={() => onOpen(item)} onSnooze={() => onSnooze(item)} onDone={() => onDone(item)} />
        ))}
      </View>
    </GestureDetector>
  );
}
const styles = StyleSheet.create({
  card: { position: 'absolute', top: 0, height: CARD_H },
  face: { flex: 1, borderRadius: 36, boxShadow: '0 14px 30px rgba(13,41,64,0.18)' },
  inner: { flex: 1, padding: 20, gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
});
