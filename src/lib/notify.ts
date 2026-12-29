import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { plan, type Reminder } from './reminders';

const supported = Platform.OS !== 'web';
const CATEGORY = 'reminder';
export const ACTIONS = { done: 'done', ten: 'snooze10', hour: 'snooze60' } as const;

/** 홈 화면이 열려 있으면 전체 화면으로 알리므로 배너는 숨깁니다. */
let homeVisible = false;
export const setHomeVisible = (v: boolean) => {
  homeVisible = v;
};

export async function setupNotifications(): Promise<boolean> {
  if (!supported) return true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: !homeVisible,
      shouldShowList: !homeVisible,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: '리마인더',
      // eslint-disable-next-line import/namespace -- 실제로 있는 값인데 린트가 읽지 못합니다
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
  const open = { opensAppToForeground: true, isDestructive: false, isAuthenticationRequired: false };
  await Notifications.setNotificationCategoryAsync(CATEGORY, [
    { identifier: ACTIONS.done, buttonTitle: '완료', options: open },
    { identifier: ACTIONS.ten, buttonTitle: '10분 뒤에 다시', options: open },
    { identifier: ACTIONS.hour, buttonTitle: '1시간 뒤에 다시', options: open },
  ]);
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  return (await Notifications.requestPermissionsAsync()).granted;
}

export const hasPermission = async () =>
  !supported || (await Notifications.getPermissionsAsync()).granted;

let queue: Promise<void> = Promise.resolve();
let latest: Reminder[] = [];
let waiting = false;
/** 예약을 통째로 다시 맞춥니다. 연달아 불려도 순서대로, 마지막 상태로 끝납니다. */
export function syncNotifications(items: Reminder[]): Promise<void> {
  latest = items;
  if (!supported || waiting) return queue;
  waiting = true;
  queue = queue.then(async () => {
    waiting = false;
    if (!(await hasPermission())) return;
    const planned = plan(latest, Date.now());
    await Notifications.cancelAllScheduledNotificationsAsync();
    for (const n of planned) {
      if (n.at <= Date.now()) continue;
      await Notifications.scheduleNotificationAsync({
        content: {
          title: n.title,
          body: n.body || '알림 시간이에요',
          data: { id: n.id },
          sound: true,
          categoryIdentifier: CATEGORY,
        },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(n.at) },
      });
    }
  }).catch((e) => console.warn('알림 예약 실패', e));
  return queue;
}
