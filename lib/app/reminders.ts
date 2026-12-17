import { Platform } from 'react-native';
import { addDays, daysBetween, toDate, today } from '@/lib/core/dates';
import { upcoming } from '@/lib/core/derive';
import { money } from '@/lib/core/money';
import type { Settings, Snapshot } from '@/lib/db/types';

// Scheduled on the phone itself. Nothing is sent anywhere.
const load = () => import('expo-notifications');
let queue: Promise<void> = Promise.resolve();

/** Replaces every pending reminder with the current list: 8 am on each due day in the next 30 days. */
export function syncReminders(snap: Snapshot, settings: Settings) {
  if (Platform.OS === 'web') return;
  queue = queue.then(async () => {
    const N = await load();
    await N.cancelAllScheduledNotificationsAsync();
    if (!settings.reminders) return;
    const now = today();
    for (const u of upcoming(snap, now)) {
      const days = daysBetween(now, u.date);
      const at = toDate(u.date);
      at.setHours(8, 0, 0, 0);
      if (days > 30 || at.getTime() <= Date.now() || u.date > addDays(now, 30)) continue;
      await N.scheduleNotificationAsync({
        // Amounts stay out of the lock screen title.
        content: { title: u.kind === 'out' ? `${u.title} is due today` : `${u.title} is expected today`, body: money(u.amount, settings.currencySymbol) },
        trigger: { type: N.SchedulableTriggerInputTypes.DATE, date: at, channelId: 'due' },
      });
    }
  }).catch(() => {});
}
/** Returns false when the phone refused permission. */
export async function allowReminders(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const N = await load();
  if (Platform.OS === 'android') await N.setNotificationChannelAsync('due', { name: 'Due dates', importance: N.AndroidImportance.DEFAULT });
  return (await N.requestPermissionsAsync()).granted;
}
