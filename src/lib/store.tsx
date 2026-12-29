import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, use, useCallback, useEffect, useMemo, useRef, useState, type PropsWithChildren } from 'react';
import { AppState } from 'react-native';
import { hasPermission, setupNotifications, syncNotifications } from './notify';
import * as R from './reminders';
import type { Reminder } from './reminders';

const KEY = 'soonstack.reminders.v1';
type Message = { text: string; undo?: Reminder[] };
type Store = {
  ready: boolean;
  now: number;
  items: Reminder[];
  allowed: boolean;
  message: Message | null;
  save: (r: Reminder) => void;
  remove: (id: string) => void;
  complete: (id: string) => void;
  reopen: (id: string) => void;
  snooze: (id: string, at: number) => void;
  clearSamples: () => void;
  undo: () => void;
};
const Ctx = createContext<Store | null>(null);
export const useStore = () => {
  const s = use(Ctx);
  if (!s) throw new Error('StoreProvider가 필요합니다');
  return s;
};

export function StoreProvider({ children }: PropsWithChildren) {
  const [items, setItems] = useState<Reminder[]>([]);
  const [ready, setReady] = useState(false);
  const [allowed, setAllowed] = useState(true);
  const [now, setNow] = useState(() => Date.now());
  const [message, setMessage] = useState<Message | null>(null);
  const ref = useRef<Reminder[]>([]);

  const commit = useCallback((next: Reminder[], text?: string, canUndo = true) => {
    const before = ref.current;
    ref.current = next;
    setItems(next);
    setNow(Date.now());
    setMessage(text ? { text, undo: canUndo ? before : undefined } : null);
    AsyncStorage.setItem(KEY, JSON.stringify(next)).catch((e) => console.warn('저장 실패', e));
    void syncNotifications(next);
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      let list: Reminder[] | null = null;
      try {
        const raw = await AsyncStorage.getItem(KEY);
        if (raw) list = JSON.parse(raw);
      } catch (e) {
        console.warn('불러오기 실패', e);
      }
      if (!alive) return;
      const t = Date.now();
      const keep = (list ?? R.samples(t))
        .filter((r) => !r.doneAt || t - r.doneAt < 30 * 24 * R.HOUR)
        .map((r) => R.normalize(r, t));
      commit(keep);
      setReady(true);
      try {
        const ok = await setupNotifications();
        if (alive) setAllowed(ok);
        await syncNotifications(ref.current);
      } catch (e) {
        console.warn('알림 설정 실패', e);
      }
    })();
    return () => {
      alive = false;
    };
  }, [commit]);

  // 다음 알림 시각이나 다음 분이 되는 순간에 맞춰 시계를 갱신합니다.
  useEffect(() => {
    const t = Date.now();
    const next = R.pending(items).map(R.dueAt).find((x) => x > t) ?? Infinity;
    const wait = Math.min(next - t, R.MIN - (t % R.MIN));
    const id = setTimeout(() => setNow(Date.now()), Math.max(wait, 50) + 10);
    return () => clearTimeout(id);
  }, [items, now]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active' || !ref.current.length) return;
      const t = Date.now();
      setNow(t);
      const next = ref.current.map((r) => R.normalize(r, t));
      if (next.some((r, i) => r !== ref.current[i])) commit(next);
      else void syncNotifications(next);
      // 설정에서 알림을 켜고 돌아오면 바로 다시 예약합니다.
      hasPermission().then((ok) => {
        setAllowed(ok);
        if (ok) void syncNotifications(ref.current);
      }, () => {});
    });
    return () => sub.remove();
  }, [commit]);

  useEffect(() => {
    if (!message) return;
    const id = setTimeout(() => setMessage(null), 6000);
    return () => clearTimeout(id);
  }, [message]);

  const actions = useMemo(() => {
    const patch = (id: string, f: (r: Reminder) => Reminder, text: (r: Reminder) => string) => {
      const target = ref.current.find((r) => r.id === id);
      if (target) commit(ref.current.map((r) => (r.id === id ? f(r) : r)), text(target));
    };
    return {
      save: (r: Reminder) => {
        const exists = ref.current.some((x) => x.id === r.id);
        commit(
          exists ? ref.current.map((x) => (x.id === r.id ? r : x)) : [...ref.current, r],
          `${R.fmtWhen(R.dueAt(r), Date.now())}에 알려드릴게요`,
          false,
        );
      },
      remove: (id: string) => commit(ref.current.filter((r) => r.id !== id), '알림을 삭제했어요'),
      complete: (id: string) => patch(id, (r) => R.complete(r, Date.now()), (r) => `완료했어요: ${r.title}`),
      reopen: (id: string) => patch(id, (r) => ({ ...r, doneAt: undefined }), (r) => `다시 열었어요: ${r.title}`),
      snooze: (id: string, at: number) =>
        patch(id, (r) => ({ ...r, snoozedTo: at }), () => `${R.fmtWhen(at, Date.now())}에 다시 알릴게요`),
      clearSamples: () => commit(ref.current.filter((r) => !r.sample), '예시 알림을 지웠어요'),
    };
  }, [commit]);
  const undo = useCallback(() => {
    if (message?.undo) commit(message.undo);
  }, [commit, message]);

  const value = useMemo(
    () => ({ ready, now, items, allowed, message, undo, ...actions }),
    [ready, now, items, allowed, message, undo, actions],
  );
  return <Ctx value={value}>{children}</Ctx>;
}
