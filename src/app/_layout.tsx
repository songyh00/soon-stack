import * as Notifications from 'expo-notifications';
import { router, Stack, usePathname } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AppState, Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { ACTIONS, setHomeVisible } from '@/lib/notify';
import { dueAt, HOUR, MIN, pending } from '@/lib/reminders';
import { StoreProvider, useStore } from '@/lib/store';

const openRing = (id: string) => router.navigate({ pathname: '/ring', params: { id } });

/** 잠금 화면 등에서 누른 알림과 버튼을 처리합니다. 앱이 꺼져 있던 경우도 포함합니다. */
function NotificationResponses() {
  const response = Notifications.useLastNotificationResponse();
  const { ready, items, complete, snooze } = useStore();
  const handled = useRef<unknown>(null);
  useEffect(() => {
    if (!ready || !response || handled.current === response) return;
    handled.current = response;
    Notifications.clearLastNotificationResponse();
    const id = response.notification.request.content.data?.id;
    if (typeof id !== 'string' || !items.some((r) => r.id === id && !r.doneAt)) return;
    if (response.actionIdentifier === ACTIONS.done) complete(id);
    else if (response.actionIdentifier === ACTIONS.ten) snooze(id, Date.now() + 10 * MIN);
    else if (response.actionIdentifier === ACTIONS.hour) snooze(id, Date.now() + HOUR);
    else openRing(id);
  }, [ready, response, items, complete, snooze]);
  return null;
}

/** 홈 화면을 보고 있을 때 시간이 되면 울림 화면을 엽니다. */
function DueWatcher() {
  const { ready, now, items } = useStore();
  const path = usePathname();
  const [startedAt] = useState(Date.now);
  const seen = useRef(startedAt);
  useEffect(() => setHomeVisible(path === '/'), [path]);
  useEffect(() => {
    if (!ready) return;
    const from = seen.current;
    seen.current = now;
    const hit = pending(items).find((r) => dueAt(r) > from && dueAt(r) <= now);
    // 백그라운드에서 돌아온 경우(간격이 김)는 이미 배너로 알렸으므로 건너뜁니다.
    if (hit && now - dueAt(hit) < 5000 && path === '/' && AppState.currentState !== 'background') openRing(hit.id);
  }, [ready, now, items, path]);
  return null;
}

export default function Layout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <StoreProvider>
        {/* 추가/울림 화면 아래에서도 홈의 애니메이션과 상태 반영이 멈추지 않게 합니다. */}
        <Stack activityEnabled={false} screenOptions={{ headerShown: false }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="edit" options={{ presentation: 'fullScreenModal' }} />
          <Stack.Screen name="ring" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
        </Stack>
        <DueWatcher />
        {Platform.OS !== 'web' ? <NotificationResponses /> : null}
      </StoreProvider>
    </GestureHandlerRootView>
  );
}
