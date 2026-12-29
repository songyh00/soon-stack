import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { interpolate, useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { SKIES } from '@/theme';

/** level: 0 낮 → 1 노을 → 2 밤. 해가 지고 달이 뜹니다. */
export function Sky({ level }: { level: SharedValue<number> }) {
  const { width: w, height: h } = useWindowDimensions();
  const dusk = useAnimatedStyle(() => ({ opacity: Math.min(level.value, 1) }));
  const night = useAnimatedStyle(() => ({ opacity: Math.max(level.value - 1, 0) }));
  const sun = useAnimatedStyle(() => ({
    transform: [
      { translateX: interpolate(level.value, [0, 1, 2], [w * 0.56, -w * 0.12, -w * 0.3]) },
      { translateY: interpolate(level.value, [0, 1, 2], [h * 0.08, h * 0.57, h * 1.05]) },
      { scale: interpolate(level.value, [0, 1, 2], [1, 1.2, 1.2]) },
    ],
  }));
  const red = useAnimatedStyle(() => ({ opacity: Math.min(level.value, 1) }));
  const moon = useAnimatedStyle(() => ({
    opacity: Math.max(level.value - 1, 0),
    transform: [{ translateY: interpolate(level.value, [1, 2], [h * 0.3, h * 0.1], 'clamp') }],
  }));
  const S = 190;
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
      <LinearGradient colors={SKIES[0]} style={StyleSheet.absoluteFill} />
      <Animated.View style={[StyleSheet.absoluteFill, dusk]}><LinearGradient colors={SKIES[1]} style={StyleSheet.absoluteFill} /></Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, night]}><LinearGradient colors={SKIES[2]} style={StyleSheet.absoluteFill} /></Animated.View>
      <Animated.View style={[styles.orb, { width: S, height: S, boxShadow: '0 0 70px rgba(255,170,90,0.45)' }, sun]}>
        <LinearGradient colors={['#FFF7DB', '#FFC266']} style={[StyleSheet.absoluteFill, { borderRadius: S / 2 }]} />
        <Animated.View style={[StyleSheet.absoluteFill, red]}><LinearGradient colors={['#FFC780', '#ED5C3D']} style={[StyleSheet.absoluteFill, { borderRadius: S / 2 }]} /></Animated.View>
      </Animated.View>
      <Animated.View style={[styles.orb, { left: w * 0.66, width: 96, height: 96, boxShadow: '0 0 60px rgba(200,220,255,0.35)' }, moon]}>
        <LinearGradient colors={['#F4F8FF', '#A9BCDD']} style={[StyleSheet.absoluteFill, { borderRadius: 48 }]} />
      </Animated.View>
    </View>
  );
}
const styles = StyleSheet.create({ orb: { position: 'absolute', left: 0, top: 0, borderRadius: 999 } });
