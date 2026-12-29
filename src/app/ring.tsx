import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming, type SharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KindObject } from '@/components/KindObject';
import { Sky } from '@/components/Sky';
import { Button, Flat, Glass, success, Tap, Txt } from '@/components/ui';
import { dueAt, fmtWhen, skyLevel, snoozeOptions } from '@/lib/reminders';
import { useStore } from '@/lib/store';
import { ThemeContext, themeFor, useTheme } from '@/theme';

/** 눕힌 유리판. 차례로 떠오르며 물결처럼 퍼집니다. */
function Plate({ size, i, pulse }: { size: number; i: number; pulse: SharedValue<number> }) {
  const t = useTheme();
  const style = useAnimatedStyle(() => ({
    opacity: [0.9, 0.55, 0.35][i],
    transform: [{ perspective: 800 }, { translateY: i * 14 }, { rotateX: '70deg' }, { scale: 1 + pulse.value * 0.05 * (i + 1) }],
  }));
  return <Flat style={styles.anchor}><Animated.View style={[styles.plate, { width: size, height: size, borderRadius: size / 2, marginLeft: -size / 2, marginTop: -size / 2, backgroundColor: t.glass, borderColor: t.line }, style]} /></Flat>;
}

export default function Ring() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { ready, items, now, complete, snooze } = useStore();
  const item = items.find((r) => r.id === id && !r.doneAt);
  const inset = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const still = useReducedMotion();
  const level = useSharedValue(skyLevel(now));
  const theme = themeFor(skyLevel(now));
  const float = useSharedValue(0);
  const pulse = useSharedValue(0);
  useEffect(() => {
    if (still) return;
    float.value = withRepeat(withSequence(withTiming(1, { duration: 1600 }), withTiming(0, { duration: 1600 })), -1);
    pulse.value = withRepeat(withSequence(withTiming(1, { duration: 700 }), withDelay(200, withTiming(0, { duration: 1100 }))), -1);
  }, [float, pulse, still]);
  const left = useRef(false);
  const leave = () => {
    if (left.current) return;
    left.current = true;
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };
  const gone = ready && !item;
  useEffect(() => {
    if (gone) leave();
  }, [gone]);

  const size = Math.min(230, height * 0.26);
  const object = useAnimatedStyle(() => ({
    transform: [{ perspective: 700 }, { translateY: -size * 0.62 - 16 * float.value }, { rotateY: `${interpolate(float.value, [0, 1], [-16, 16])}deg` }, { rotateZ: `${interpolate(float.value, [0, 1], [-3, 3])}deg` }],
  }));
  if (!item) return <View style={{ flex: 1 }}><Sky level={level} /></View>;
  const wide = Math.min(width - 24, 380);
  return (
    <ThemeContext value={theme}>
      <StatusBar style={theme.dark ? 'light' : 'dark'} />
      <View style={{ flex: 1, paddingTop: inset.top + 34, paddingBottom: Math.max(inset.bottom, 20) + 8 }}>
        <Sky level={level} />
        <View style={{ alignItems: 'center', gap: 4, paddingHorizontal: 24 }}>
          <Txt>{fmtWhen(dueAt(item), now)}</Txt>
          <Txt size="hero" numberOfLines={2} adjustsFontSizeToFit style={{ textAlign: 'center' }} accessibilityRole="header">{item.title}</Txt>
          {item.memo ? <Txt color={theme.sub} style={{ textAlign: 'center' }}>{item.memo}</Txt> : null}
        </View>
        <View style={{ flex: 1 }}>
          <View style={{ position: 'absolute', left: '50%', top: '70%' }}>
            {[1, 0.76, 0.52].map((k, n) => <Plate key={k} size={wide * k} i={2 - n} pulse={pulse} />)}
            <Flat style={styles.anchor}><Animated.View style={[{ position: 'absolute', left: -size / 2, top: -size / 2 }, object]}><KindObject kind={item.kind} size={size} shadow /></Animated.View></Flat>
          </View>
        </View>
        <View style={{ paddingHorizontal: 20, gap: 14 }}>
          <Button label="완료했어요" height={64} onPress={() => { success(); complete(item.id); leave(); }} />
          <Txt size="label" color={theme.sub} style={{ textAlign: 'center' }}>나중에 다시 알리기</Txt>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {snoozeOptions(now, now).map((o) => (
              <Tap key={o.label} style={{ flex: 1 }} accessibilityLabel={`${o.label}, ${fmtWhen(o.at, now)}`} onPress={() => { success(); snooze(item.id, o.at); leave(); }}>
                <Glass radius={32} style={{ height: 64, alignItems: 'center', justifyContent: 'center' }}>
                  <Txt size="label" numberOfLines={1}>{o.label}</Txt>
                  <Txt size="caption" color={theme.sub} numberOfLines={1}>{fmtWhen(o.at, now)}</Txt>
                </Glass>
              </Tap>
            ))}
          </View>
        </View>
      </View>
    </ThemeContext>
  );
}
const styles = StyleSheet.create({ anchor: { position: 'absolute', left: 0, top: 0 }, plate: { position: 'absolute', borderWidth: 2 } });
