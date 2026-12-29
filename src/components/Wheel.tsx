import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedReaction, useAnimatedRef, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { Txt, tick } from './ui';

const ROW = 44;
const ANGLE = 22;
const R = ROW / (2 * Math.tan((ANGLE * Math.PI) / 360));
export const WHEEL_H = 220;

function Row({ label, i, y }: { label: string; i: number; y: SharedValue<number> }) {
  const style = useAnimatedStyle(() => {
    const d = i - y.value / ROW;
    const c = Math.max(Math.min(d, 4), -4);
    const rad = (c * ANGLE * Math.PI) / 180;
    // 스크롤 위치의 평평한 줄을 원통 표면으로 옮깁니다.
    return {
      opacity: Math.abs(d) > 3.6 ? 0 : Math.max(1 - Math.abs(d) * 0.34, 0.1),
      transform: [{ perspective: 620 }, { rotateX: `${-c * ANGLE}deg` }, { scale: 0.82 + 0.18 * Math.cos(rad) }],
    };
  });
  const move = useAnimatedStyle(() => {
    const d = i - y.value / ROW;
    const c = Math.max(Math.min(d, 4), -4);
    return { transform: [{ translateY: R * Math.sin((c * ANGLE * Math.PI) / 180) - d * ROW }] };
  });
  return (
    <Animated.View collapsable={false} testID="flat" style={[{ height: ROW }, move]}>
    <Animated.View style={[{ height: ROW, alignItems: 'center', justifyContent: 'center' }, style]}>
      <Txt style={{ fontSize: 26, lineHeight: 34, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{label}</Txt>
    </Animated.View>
    </Animated.View>
  );
}

export function Wheel({ values, index, onChange, label }: { values: string[]; index: number; onChange: (i: number) => void; label: string }) {
  const ref = useAnimatedRef<Animated.ScrollView>();
  const y = useSharedValue(index * ROW);
  const byUser = useSharedValue(false);
  const reported = useRef(index);
  const [first] = useState(index);
  const placed = useRef(false);
  const report = (i: number) => {
    const v = Math.min(Math.max(i, 0), values.length - 1);
    if (v === reported.current) return;
    reported.current = v;
    tick();
    onChange(v);
  };
  const onScroll = useAnimatedScrollHandler({
    onBeginDrag: () => {
      byUser.value = true;
    },
    onScroll: (e) => {
      y.value = e.contentOffset.y;
    },
  });
  useAnimatedReaction(
    () => Math.round(y.value / ROW),
    (i, prev) => {
      if (prev !== null && i !== prev && byUser.value) scheduleOnRN(report, i);
    },
  );
  useEffect(() => {
    if (index === reported.current) return;
    reported.current = index;
    byUser.set(false);
    ref.current?.scrollTo({ y: index * ROW, animated: true });
  }, [byUser, index, ref]);
  return (
    <View
      style={{ flex: 1, height: WHEEL_H, overflow: 'hidden' }}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: values[index] }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => onChange(Math.min(Math.max(index + (e.nativeEvent.actionName === 'increment' ? 1 : -1), 0), values.length - 1))}
    >
      <Animated.ScrollView
        ref={ref}
        onScroll={onScroll}
        scrollEventThrottle={16}
        snapToInterval={ROW}
        decelerationRate="fast"
        nestedScrollEnabled
        showsVerticalScrollIndicator={false}
        contentOffset={{ x: 0, y: first * ROW }}
        onContentSizeChange={() => {
          if (placed.current) return;
          placed.current = true;
          ref.current?.scrollTo({ y: first * ROW, animated: false });
        }}
        contentContainerStyle={{ paddingVertical: (WHEEL_H - ROW) / 2 }}
      >
        {values.map((v, i) => <Row key={v} label={v} i={i} y={y} />)}
      </Animated.ScrollView>
    </View>
  );
}
