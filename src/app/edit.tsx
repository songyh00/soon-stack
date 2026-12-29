import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KindObject } from '@/components/KindObject';
import { Sky } from '@/components/Sky';
import { Button, Glass, Icon, success, Tap, tick, Txt } from '@/components/ui';
import { Wheel, WHEEL_H } from '@/components/Wheel';
import { understand } from '@/lib/nlp';
import { addDays, atTime, dayDiff, dayLabel, dueAt, fmtTime, fmtWhen, HOUR, KINDS, MIN, newId, skyLevel, startOfDay, type Kind, type Repeat } from '@/lib/reminders';
import { useStore } from '@/lib/store';
import { ThemeContext, themeFor } from '@/theme';

const HOURS = ['12', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11'];
const MINUTES = Array.from({ length: 60 }, (_, i) => String(i).padStart(2, '0'));
const HALVES = ['오전', '오후'];
const REPEATS: [Repeat, string][] = [['once', '한 번'], ['daily', '매일'], ['weekly', '매주']];

export default function Edit() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { items, now, save, remove } = useStore();
  const [original] = useState(() => items.find((r) => r.id === id));
  const inset = useSafeAreaInsets();
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const [title, setTitle] = useState(original?.title ?? '');
  const [memo, setMemo] = useState(original?.memo ?? '');
  const [kind, setKind] = useState<Kind>(original?.kind ?? '사람');
  const [repeat, setRepeat] = useState<Repeat>(original?.repeat ?? 'once');
  const [at, setAt] = useState(() => (original ? dueAt(original) : Math.ceil((Date.now() + HOUR) / (5 * MIN)) * 5 * MIN));
  const [chip, setChip] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);

  const d = new Date(at);
  const h = d.getHours();
  const past = at <= now;
  const manual = (next: number) => {
    setChip(null);
    setAt(next);
  };
  const setClock = (half: number, hour12: number, minute: number) => manual(atTime(at, half * 12 + hour12, minute));
  const moveDay = (n: number) => {
    tick();
    manual(addDays(at, n));
  };

  const today = startOfDay(now);
  const dow = new Date(now).getDay();
  const quick: [string, number][] = [
    ['1시간 뒤', Math.floor(now / MIN) * MIN + HOUR],
    ...(now < atTime(today, 19) ? ([['오늘 저녁', atTime(today, 19)]] as [string, number][]) : []),
    ['내일 아침', atTime(addDays(today, 1), 9)],
    ['주말', atTime(addDays(today, dow === 6 ? 1 : 6 - dow), 10)],
  ];

  const level = useSharedValue(skyLevel(at));
  const target = skyLevel(at);
  useEffect(() => {
    level.value = withTiming(target, { duration: 500 });
  }, [level, target]);
  const theme = themeFor(target);

  // 새 알림의 제목 칸에 문장을 쓰면 시간과 종류를 읽어 제안합니다. 누르기 전에는 아무것도 바꾸지 않습니다.
  const guess = useMemo(() => (original ? null : understand(title, Math.floor(now / MIN) * MIN)), [original, title, now]);
  const guessText = guess && [guess.at !== null && fmtWhen(guess.at, now), guess.repeat !== 'once' && REPEATS.find(([k]) => k === guess.repeat)![1], guess.kind].filter(Boolean).join(' · ');
  const applyGuess = () => {
    if (!guess) return;
    success();
    setTitle(guess.title);
    setKind(guess.kind);
    setRepeat(guess.repeat);
    if (guess.at !== null) manual(guess.at);
  };

  const submit = () => {
    if (!title.trim()) {
      setMissing(true);
      input.current?.focus();
      return;
    }
    success();
    // 시각을 건드리지 않았다면 미룬 상태와 원래 반복 시각을 그대로 둡니다.
    const time = original && at === dueAt(original) ? { at: original.at, snoozedTo: original.snoozedTo } : { at };
    save({ id: original?.id ?? newId(), title: title.trim(), memo: memo.trim(), kind, repeat, ...time });
    router.back();
  };

  return (
    <ThemeContext value={theme}>
      <StatusBar style={theme.dark ? 'light' : 'dark'} />
      <View style={{ flex: 1 }}>
        <Sky level={level} />
        <View style={[styles.top, { paddingTop: inset.top + 6 }]}>
          <Tap accessibilityLabel="닫기" onPress={() => router.back()}><Glass radius={22} style={styles.round}><Icon name="close" size={22} /></Glass></Tap>
          <Txt accessibilityRole="header">{original ? '알림 수정' : '새 알림'}</Txt>
          {original ? (
            <Tap accessibilityLabel="알림 삭제" style={{ height: 44, justifyContent: 'center' }} onPress={() => { remove(original.id); router.back(); }}><Txt size="label">삭제</Txt></Tap>
          ) : <View style={{ width: 44 }} />}
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24, gap: 14 }}>
          <View style={{ paddingHorizontal: 4 }}>
            <TextInput ref={input} value={title} onChangeText={(v) => { setTitle(v); setMissing(false); }} placeholder={original ? '무엇을 알려드릴까요?' : '내일 7시에 엄마한테 전화'} placeholderTextColor={theme.sub}
              accessibilityLabel="할 일" selectionColor={theme.accent} returnKeyType="done" maxLength={60} maxFontSizeMultiplier={1.25}
              style={{ fontSize: 28, fontWeight: '800', letterSpacing: -0.6, color: theme.ink, paddingVertical: 6 }} />
            {missing ? <Txt size="label" accessibilityLiveRegion="polite">할 일을 먼저 적어 주세요</Txt> : null}
            <TextInput value={memo} onChangeText={setMemo} placeholder="메모 (선택)" placeholderTextColor={theme.sub} accessibilityLabel="메모" selectionColor={theme.accent} returnKeyType="done" maxLength={80} maxFontSizeMultiplier={1.25}
              style={{ fontSize: 16, fontWeight: '600', color: theme.ink, paddingVertical: 6 }} />
          </View>
          {guess ? (
            <Tap accessibilityRole="button" accessibilityLabel={`${guess.title}, ${guessText}, 이대로 채우기`} onPress={applyGuess}>
              <Glass radius={28} style={[styles.line, { gap: 12, paddingLeft: 12, paddingRight: 18, paddingVertical: 10 }]}>
                <KindObject kind={guess.kind} size={44} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Txt numberOfLines={1}>{guess.title}</Txt>
                  <Txt size="label" color={theme.sub}>{guess.unsupported ? '매일, 매주 반복만 할 수 있어요' : guessText}</Txt>
                </View>
                <Txt size="label">채우기</Txt>
              </Glass>
            </Tap>
          ) : null}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {KINDS.map((k) => (
              <Tap key={k} style={{ flex: 1 }} accessibilityRole="radio" accessibilityState={{ selected: kind === k }} accessibilityLabel={k} onPress={() => { tick(); setKind(k); }}>
                <Glass radius={26} style={{ height: 96, alignItems: 'center', justifyContent: 'center', gap: 2 }}>
                  <KindObject kind={k} size={54} />
                  <Txt size="label" color={kind === k ? theme.ink : theme.sub}>{k}</Txt>
                  {kind === k ? <View pointerEvents="none" style={[StyleSheet.absoluteFill, { borderRadius: 26, borderWidth: 2.5, borderColor: theme.ink }]} /> : null}
                </Glass>
              </Tap>
            ))}
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ marginHorizontal: -20 }} contentContainerStyle={{ gap: 7, paddingHorizontal: 20 }}>
            {quick.map(([label, t]) => {
              const on = chip === label;
              const text = <Txt size="label" color={on ? theme.onAction : theme.ink}>{label}</Txt>;
              return (
                <Tap key={label} accessibilityLabel={label} accessibilityState={{ selected: on }} onPress={() => { tick(); setChip(label); setAt(t); }}>
                  {on ? <View style={[styles.chip, { backgroundColor: theme.action, borderRadius: 22 }]}>{text}</View> : <Glass radius={22} style={styles.chip}>{text}</Glass>}
                </Tap>
              );
            })}
          </ScrollView>
          <Glass radius={36} style={{ height: WHEEL_H, overflow: 'hidden' }}>
            <View pointerEvents="none" style={{ position: 'absolute', left: 16, right: 16, top: (WHEEL_H - 48) / 2, height: 48, borderRadius: 24, backgroundColor: theme.soft }} />
            <View style={{ flexDirection: 'row', paddingHorizontal: 30 }}>
              <Wheel label="오전 오후" values={HALVES} index={h < 12 ? 0 : 1} onChange={(i) => setClock(i, h % 12, d.getMinutes())} />
              <Wheel label="시" values={HOURS} index={h % 12} onChange={(i) => setClock(h < 12 ? 0 : 1, i, d.getMinutes())} />
              <Wheel label="분" values={MINUTES} index={d.getMinutes()} onChange={(i) => setClock(h < 12 ? 0 : 1, h % 12, i)} />
            </View>
          </Glass>
          <Glass radius={28} style={styles.line}>
            <Txt>날짜</Txt>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Tap accessibilityLabel="하루 전" disabled={dayDiff(at, now) <= 0} style={[styles.round, dayDiff(at, now) <= 0 && { opacity: 0.3 }]} onPress={() => moveDay(-1)}><Icon name="minus" size={20} /></Tap>
              <Txt style={{ minWidth: 96, textAlign: 'center' }} accessibilityLiveRegion="polite">{dayLabel(at, now)}</Txt>
              <Tap accessibilityLabel="하루 뒤" style={styles.round} onPress={() => moveDay(1)}><Icon name="plus" size={20} /></Tap>
            </View>
          </Glass>
          <Glass radius={28} style={styles.line}>
            <Txt>반복</Txt>
            <View style={{ flexDirection: 'row' }}>
              {REPEATS.map(([k, label]) => (
                <Tap key={k} accessibilityRole="radio" accessibilityState={{ selected: repeat === k }} accessibilityLabel={label} onPress={() => { tick(); setRepeat(k); }}
                  style={[{ height: 44, paddingHorizontal: 15, borderRadius: 22, justifyContent: 'center' }, repeat === k && { backgroundColor: theme.action }]}>
                  <Txt size="label" color={repeat === k ? theme.onAction : theme.ink}>{label}</Txt>
                </Tap>
              ))}
            </View>
          </Glass>
        </ScrollView>
        <View style={{ paddingHorizontal: 20, paddingTop: 8, paddingBottom: Math.max(inset.bottom, 14) }}>
          <Button height={64} disabled={past} style={past && { opacity: 0.45 }} onPress={submit}
            label={past ? '이미 지난 시간이에요' : `${dayLabel(at, now)} ${fmtTime(at)}에 알림 받기`} />
        </View>
      </View>
    </ThemeContext>
  );
}
const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingBottom: 6 },
  round: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  chip: { height: 44, paddingHorizontal: 15, justifyContent: 'center' },
  line: { minHeight: 60, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 22, paddingRight: 8 },
});
