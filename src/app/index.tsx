import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Linking, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeOut, useAnimatedReaction, useDerivedValue, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { CardStack, SPRING } from '@/components/CardStack';
import { KindObject } from '@/components/KindObject';
import { ReminderList } from '@/components/ReminderList';
import { Scrubber } from '@/components/Scrubber';
import { Sky } from '@/components/Sky';
import { SnoozeSheet } from '@/components/SnoozeSheet';
import { Glass, Icon, Pill, success, Tap, tick, Txt } from '@/components/ui';
import { lerpAt } from '@/lib/curve';
import { dayDiff, dayLabel, dueAt, fmtDate, partOfDay, pending, skyLevel, type Reminder } from '@/lib/reminders';
import { useStore } from '@/lib/store';
import { ThemeContext, themeFor } from '@/theme';

export default function Home() {
  const { ready, items, now, allowed, message, undo, complete, snooze } = useStore();
  const { width } = useWindowDimensions();
  const inset = useSafeAreaInsets();
  const [tab, setTab] = useState<'today' | 'list'>('today');
  const [stageH, setStageH] = useState(0);
  const [front, setFront] = useState(0);
  const [snoozing, setSnoozing] = useState<Reminder | null>(null);
  const list = useMemo(() => pending(items), [items]);
  const last = Math.max(list.length - 1, 0);
  const p = useSharedValue(0);

  const focus = (i: number) => {
    p.value = withSpring(i, SPRING);
  };
  const onFront = (i: number) => {
    setFront(i);
    tick();
  };
  useAnimatedReaction(
    () => Math.min(Math.max(Math.round(p.value), 0), last),
    (i, prev) => {
      if (prev !== null && i !== prev) scheduleOnRN(onFront, i);
    },
    [last],
  );
  useEffect(() => {
    if (p.value > last) p.set(withSpring(last, SPRING));
  }, [last, p]);

  // 새로 추가한 알림을 맨 앞으로 가져옵니다.
  const known = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!ready) return;
    const before = known.current;
    known.current = new Set(items.map((r) => r.id));
    if (!before) return;
    const i = list.findIndex((r) => !before.has(r.id));
    if (i >= 0) p.set(withSpring(i, SPRING));
  }, [ready, items, list, p]);

  // 하늘은 맨 앞에서는 지금, 뒤로 가면 그 알림의 시간대를 따릅니다.
  const nowLevel = skyLevel(now);
  const levels = useMemo(() => (list.length ? list.map((r, i) => (i === 0 ? nowLevel : skyLevel(dueAt(r)))) : [nowLevel]), [list, nowLevel]);
  const isList = tab === 'list';
  const level = useDerivedValue(() => (isList ? withTiming(nowLevel, { duration: 400 }) : lerpAt(levels, p.value)), [levels, isList, nowLevel]);
  const at = Math.min(front, last);
  const theme = themeFor(isList ? nowLevel : levels[at] ?? nowLevel);

  const current = list[at];
  const ahead = !isList && at > 0 && current;
  const title = isList ? '전체 알림' : ahead ? `${dayDiff(dueAt(current), now) > 2 ? fmtDate(dueAt(current)) : `${dayLabel(dueAt(current), now)} ${partOfDay(dueAt(current))}`}` : '오늘';
  const open = (r: Reminder) => router.push({ pathname: '/edit', params: { id: r.id } });
  const barBottom = Math.max(inset.bottom, 14);

  return (
    <ThemeContext value={theme}>
      <StatusBar style={theme.dark ? 'light' : 'dark'} />
      <View style={{ flex: 1 }}>
        <Sky level={level} />
        <View style={[styles.header, { paddingTop: inset.top + 6 }]}>
          <View style={{ flex: 1 }} accessibilityLiveRegion="polite">
            <Txt size="label" color={theme.sub} numberOfLines={1}>{message?.text ?? (allowed ? fmtDate(now) : '알림이 꺼져 있어 울리지 않아요')}</Txt>
            <Txt size="title" numberOfLines={1} adjustsFontSizeToFit accessibilityRole="header">{title}</Txt>
          </View>
          {message?.undo ? <Pill label="되돌리기" onPress={undo} /> : ahead ? <Pill label="지금으로" onPress={() => focus(0)} /> : !allowed ? <Pill label="알림 켜기" onPress={() => void Linking.openSettings()} /> : null}
        </View>

        {isList ? (
          <Animated.View key="list" entering={FadeIn.duration(200)} style={{ flex: 1 }}>
            <ReminderList onOpen={open} bottom={barBottom + 84} />
          </Animated.View>
        ) : (
          <Animated.View key="today" entering={FadeIn.duration(200)} exiting={FadeOut.duration(120)} style={{ flex: 1, paddingBottom: barBottom + 84 }}>
            <View style={{ flex: 1 }} onLayout={(e) => setStageH(e.nativeEvent.layout.height)}>
              {ready && stageH > 0 ? (
                <CardStack items={list} front={at} now={now} width={Math.min(width - 56, 420)} height={stageH} p={p}
                  onFocus={focus} onOpen={open} onSnooze={setSnoozing}
                  onDone={(r) => {
                    success();
                    complete(r.id);
                  }} />
              ) : null}
              {ready && !list.length ? (
                <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center', gap: 16 }]}>
                  <KindObject kind="사람" size={130} shadow />
                  <Txt size="heading">남은 알림이 없어요</Txt>
                  <Txt size="label" color={theme.sub}>+ 버튼으로 새 알림을 만들어 보세요</Txt>
                </View>
              ) : null}
            </View>
            <View style={{ alignItems: 'center', marginTop: 22, marginBottom: 22 }}>
              <Scrubber items={list} front={at} now={now} width={width - 40} p={p} onFocus={focus} />
            </View>
          </Animated.View>
        )}

        <View style={[styles.bar, { bottom: barBottom }]}>
          <Glass radius={32} style={{ flex: 1, height: 64, padding: 6, flexDirection: 'row' }}>
            {([['today', '오늘', 'layers'], ['list', '목록', 'list']] as const).map(([k, label, icon]) => (
              <Tap key={k} accessibilityRole="tab" accessibilityState={{ selected: tab === k }} accessibilityLabel={label} onPress={() => setTab(k)}
                style={[styles.tab, tab === k && { backgroundColor: theme.soft }]}>
                <Icon name={icon} size={22} color={tab === k ? theme.ink : theme.sub} />
                <Txt size="label" color={tab === k ? theme.ink : theme.sub}>{label}</Txt>
              </Tap>
            ))}
          </Glass>
          <Tap accessibilityLabel="새 알림 추가" onPress={() => router.push('/edit')} style={[styles.add, { backgroundColor: theme.action }]}>
            <Icon name="plus" size={28} width={2.6} color={theme.onAction} />
          </Tap>
        </View>

        {snoozing ? (
          <SnoozeSheet item={snoozing} now={now} onClose={() => setSnoozing(null)}
            onPick={(t) => {
              success();
              snooze(snoozing.id, t);
              setSnoozing(null);
            }} />
        ) : null}
      </View>
    </ThemeContext>
  );
}
const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 24, paddingBottom: 6, minHeight: 64 },
  bar: { position: 'absolute', left: 20, right: 20, flexDirection: 'row', gap: 12 },
  tab: { flex: 1, borderRadius: 26, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  add: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
});
