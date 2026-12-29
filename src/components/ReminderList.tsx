import { Linking, ScrollView, View } from 'react-native';
import Animated, { LinearTransition } from 'react-native-reanimated';
import { dayDiff, dueAt, fmtDate, fmtWhen, pending, type Reminder } from '@/lib/reminders';
import { useStore } from '@/lib/store';
import { useTheme } from '@/theme';
import { KindObject } from './KindObject';
import { Button, Glass, Icon, success, Tap, Txt } from './ui';

function Row({ r, now, onOpen }: { r: Reminder; now: number; onOpen: () => void }) {
  const t = useTheme();
  const { complete, reopen } = useStore();
  const done = !!r.doneAt;
  const repeat = r.repeat === 'daily' ? ' · 매일' : r.repeat === 'weekly' ? ' · 매주' : '';
  return (
    <Animated.View layout={LinearTransition.duration(220)}>
      <Glass radius={24} style={{ minHeight: 72, flexDirection: 'row', alignItems: 'center', paddingLeft: 12, paddingRight: 16 }}>
        <Tap
          accessibilityRole="checkbox"
          accessibilityState={{ checked: done }}
          accessibilityLabel={`${r.title} 완료`}
          style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
          onPress={() => {
            success();
            (done ? reopen : complete)(r.id);
          }}
        >
          <View style={{ width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: t.ink, backgroundColor: done ? t.action : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
            {done ? <Icon name="check" size={18} width={3} color={t.onAction} /> : null}
          </View>
        </Tap>
        <Tap onPress={onOpen} disabled={done} accessibilityLabel={`${r.title}, ${fmtWhen(dueAt(r), now)}${repeat}, 수정`} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingLeft: 12, minHeight: 64 }}>
          <View style={{ flex: 1 }}>
            <Txt numberOfLines={1} color={done ? t.sub : t.ink} style={done && { textDecorationLine: 'line-through' }}>{r.title}</Txt>
            <Txt size="caption" color={t.sub} numberOfLines={1}>{fmtWhen(dueAt(r), now)}{repeat}{r.memo ? ` · ${r.memo}` : ''}</Txt>
          </View>
          <View style={done && { opacity: 0.45 }}><KindObject kind={r.kind} size={44} /></View>
        </Tap>
      </Glass>
    </Animated.View>
  );
}

export function ReminderList({ onOpen, bottom }: { onOpen: (r: Reminder) => void; bottom: number }) {
  const t = useTheme();
  const { items, now, allowed, clearSamples } = useStore();
  const groups = new Map<string, Reminder[]>();
  const add = (k: string, r: Reminder) => groups.set(k, [...(groups.get(k) ?? []), r]);
  for (const r of pending(items)) {
    const at = dueAt(r);
    const d = dayDiff(at, now);
    const h = new Date(at).getHours();
    add(at <= now ? '지난 알림' : d === 0 ? (h < 12 ? '오전' : h < 18 ? '오후' : '저녁') : d === 1 ? '내일' : fmtDate(at), r);
  }
  for (const r of items.filter((x) => x.doneAt && dayDiff(x.doneAt, now) === 0).sort((a, b) => b.doneAt! - a.doneAt!)) add('오늘 완료', r);
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 10, paddingBottom: bottom, gap: 18 }}>
      {!allowed ? (
        <Glass radius={24} style={{ padding: 16, gap: 12 }}>
          <Txt size="label">iPhone 설정에서 알림이 꺼져 있어요. 앱을 닫으면 알림을 받을 수 없어요.</Txt>
          <Button label="설정 열기" height={44} onPress={() => void Linking.openSettings()} />
        </Glass>
      ) : null}
      {groups.size === 0 ? <Txt color={t.sub} style={{ textAlign: 'center', marginTop: 80 }}>+ 버튼을 눌러 첫 알림을 만들어 보세요</Txt> : null}
      {[...groups].map(([name, rs]) => (
        <View key={name} style={{ gap: 7 }}>
          <Txt size="label" color={t.sub} accessibilityRole="header" style={{ paddingLeft: 6 }}>{name}</Txt>
          {rs.map((r) => <Row key={r.id} r={r} now={now} onOpen={() => onOpen(r)} />)}
        </View>
      ))}
      {items.some((r) => r.sample) ? <Button label="예시 알림 모두 지우기" kind="plain" onPress={clearSamples} /> : null}
    </ScrollView>
  );
}
