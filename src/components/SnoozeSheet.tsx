import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, SlideInDown, SlideOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { dueAt, fmtWhen, snoozeOptions, type Reminder } from '@/lib/reminders';
import { useTheme } from '@/theme';
import { Button, Tap, Txt } from './ui';

export function SnoozeSheet({ item, now, onPick, onClose }: { item: Reminder; now: number; onPick: (at: number) => void; onClose: () => void }) {
  const t = useTheme();
  const { bottom } = useSafeAreaInsets();
  return (
    <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
      <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(180)} style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(8,24,36,0.45)' }]}>
        <Pressable accessibilityLabel="닫기" style={StyleSheet.absoluteFill} onPress={onClose} />
      </Animated.View>
      <Animated.View
        entering={SlideInDown.duration(300)}
        exiting={SlideOutDown.duration(220)}
        style={{ position: 'absolute', left: 8, right: 8, bottom: Math.max(bottom - 12, 8), padding: 20, paddingTop: 26, paddingBottom: 12, gap: 10, borderRadius: 40,
          backgroundColor: t.dark ? '#1B3350' : '#F2F9FA', borderWidth: 1, borderColor: t.line }}
      >
        <Txt size="heading" accessibilityRole="header">언제 다시 알려드릴까요?</Txt>
        {snoozeOptions(dueAt(item), now).map((o) => (
          <Tap key={o.label} accessibilityLabel={`${o.label}, ${fmtWhen(o.at, now)}`} onPress={() => onPick(o.at)}
            style={{ minHeight: 60, borderRadius: 28, paddingHorizontal: 20, backgroundColor: t.soft, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Txt>{o.label}</Txt>
            <Txt size="label" color={t.sub}>{fmtWhen(o.at, now)}</Txt>
          </Tap>
        ))}
        <Button label="취소" kind="plain" onPress={onClose} />
      </Animated.View>
    </View>
  );
}
