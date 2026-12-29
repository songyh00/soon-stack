import { BlurView } from 'expo-blur';
import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from 'expo-glass-effect';
import * as Haptics from 'expo-haptics';
import type { PropsWithChildren } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, type PressableProps, type StyleProp, type TextProps, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useTheme } from '@/theme';

const liquid = Platform.OS === 'ios' && isLiquidGlassAvailable() && isGlassEffectAPIAvailable();

export const tick = () => {
  if (Platform.OS !== 'web') void Haptics.selectionAsync();
};
export const success = () => {
  if (Platform.OS !== 'web') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
};

const sizes = {
  hero: { fontSize: 40, lineHeight: 48, fontWeight: '800' },
  title: { fontSize: 32, lineHeight: 40, fontWeight: '800' },
  heading: { fontSize: 20, lineHeight: 26, fontWeight: '700' },
  body: { fontSize: 17, lineHeight: 24, fontWeight: '600' },
  label: { fontSize: 15, lineHeight: 20, fontWeight: '600' },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: '600' },
} as const;
export function Txt({ size = 'body', color, style, ...p }: TextProps & { size?: keyof typeof sizes; color?: string }) {
  const t = useTheme();
  return <Text maxFontSizeMultiplier={1.25} {...p} style={[sizes[size], { color: color ?? t.ink, letterSpacing: -0.4 }, style]} />;
}

/**
 * iOS는 형제 뷰를 실제 3D 깊이로 정렬하므로, 기울인 뷰가 옆의 뷰를 뚫고 나옵니다.
 * 기울이는 뷰를 이 안에 넣으면 평면으로 합쳐져 쌓는 순서가 지켜집니다. collapsable을 켜면 래퍼가 사라지니 주의하세요.
 */
export const Flat = ({ style, children }: PropsWithChildren<{ style?: StyleProp<ViewStyle> }>) => (
  <View collapsable={false} testID="flat" pointerEvents="box-none" style={style}>{children}</View>
);

/** iOS 26 이상은 시스템 리퀴드 글래스, 그 외에는 블러. 움직이는 3D 카드는 항상 블러를 씁니다. */
export function Glass({ radius, moving, style, children }: PropsWithChildren<{ radius: number; moving?: boolean; style?: StyleProp<ViewStyle> }>) {
  const t = useTheme();
  const native = liquid && !moving;
  return (
    <View style={[{ borderRadius: radius }, style]}>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: 'hidden' }]}>
        {native ? (
          <GlassView
            style={[StyleSheet.absoluteFill, { borderRadius: radius }]}
            glassEffectStyle="regular"
            colorScheme={t.dark ? 'dark' : 'light'}
            tintColor={t.dark ? 'rgba(21,43,69,0.4)' : 'rgba(255,255,255,0.16)'}
          />
        ) : (
          <>
            <BlurView tint={t.dark ? 'dark' : 'light'} intensity={28} style={StyleSheet.absoluteFill} />
            <View style={[StyleSheet.absoluteFill, { backgroundColor: t.glass }]} />
          </>
        )}
        <View style={[StyleSheet.absoluteFill, { borderRadius: radius, borderWidth: 1, borderColor: t.line }]} />
      </View>
      {children}
    </View>
  );
}

export function Tap({ style, ...p }: Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle> }) {
  return <Pressable accessibilityRole="button" {...p} style={({ pressed }) => [style, pressed && { opacity: 0.65 }]} />;
}
export function Button({ label, sub, kind = 'primary', height = 52, style, ...p }: Omit<PressableProps, 'style' | 'children'> & {
  label: string; sub?: string; kind?: 'primary' | 'soft' | 'plain'; height?: number; style?: StyleProp<ViewStyle>;
}) {
  const t = useTheme();
  return (
    <Tap
      accessibilityLabel={sub ? `${label}, ${sub}` : label}
      {...p}
      style={[{ minHeight: height, borderRadius: height / 2, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16,
        backgroundColor: kind === 'primary' ? t.action : kind === 'soft' ? t.soft : 'transparent' }, style]}
    >
      <Txt numberOfLines={1} color={kind === 'primary' ? t.onAction : t.ink}>{label}</Txt>
      {sub ? <Txt size="caption" color={t.sub}>{sub}</Txt> : null}
    </Tap>
  );
}
export function Pill({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Tap onPress={onPress} accessibilityLabel={label}>
      <Glass radius={22} style={{ height: 44, paddingHorizontal: 16, justifyContent: 'center' }}><Txt size="label">{label}</Txt></Glass>
    </Tap>
  );
}

const paths = {
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  close: 'M6 6l12 12M18 6L6 18',
  list: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01',
  layers: 'M12 3l9 5-9 5-9-5 9-5zM3 13l9 5 9-5',
};
export function Icon({ name, color, size = 24, width = 2.2 }: { name: keyof typeof paths; color?: string; size?: number; width?: number }) {
  const t = useTheme();
  return (
    <View>
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d={paths[name]} stroke={color ?? t.ink} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
    </View>
  );
}
