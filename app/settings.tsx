import Constants from 'expo-constants';
import { router, type Href } from 'expo-router';
import { useState } from 'react';
import { Linking, View } from 'react-native';
import { Button, Field, List, Page, Row, Section, Segmented, Toggle, TopBar, Txt } from '@/components/ui';
import { ask, tell } from '@/lib/app/dialog';
import { canUnlockWithPhone } from '@/lib/app/pin';
import { allowReminders } from '@/lib/app/reminders';
import { dateLabel } from '@/lib/core/dates';
import { useApp } from '@/stores/app';

export default function Settings() {
  const { settings, setSettings, set } = useApp();
  const [name, setName] = useState(settings.userName), [symbol, setSymbol] = useState(settings.currencySymbol);
  const changed = name.trim() !== settings.userName || symbol.trim() !== settings.currencySymbol;
  const go = (h: Href) => () => router.push(h);
  async function reminders(on: boolean) {
    if (on && !(await allowReminders())) {
      if (await ask('Notifications are off for NoraWealth', 'Allow them in your phone’s settings, then turn reminders on here.', 'Open settings')) Linking.openSettings().catch(() => tell('Could not open settings'));
      return;
    }
    await setSettings({ reminders: on });
  }
  async function phone(on: boolean) {
    if (on && !(await canUnlockWithPhone())) return;
    await setSettings({ phoneUnlock: on });
  }
  return (
    <Page keyboard top={<TopBar title="Settings" />}>
      <Section title="You">
        <Field label="Name" value={name} onChangeText={setName} />
        <Field label="Currency symbol" value={symbol} onChangeText={setSymbol} maxLength={3} />
        {changed ? <Button label="Save" onPress={() => setSettings({ userName: name.trim(), currencySymbol: symbol.trim() || '₦' })} /> : null}
      </Section>
      <Section title="Appearance"><Segmented value={settings.theme} onChange={(theme) => setSettings({ theme })} options={[{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]} /></Section>
      <Section title="Reminders"><Toggle label="Remind me on due days" detail="At 8 in the morning, for debts and regular items" value={settings.reminders} onChange={reminders} /></Section>
      <Section title="Set up">
        <List>
          <Row title="Buckets" detail="The shares your salary splits into" onPress={go('/buckets')} chevron />
          <Row title="Categories" detail="What your spending is sorted by" onPress={go('/categories')} chevron />
          <Row title="Regular items" detail="Recorded for you on their day" onPress={go('/recurring')} chevron />
        </List>
      </Section>
      <Section title="Your records">
        <List>
          <Row title="Reports" detail="Month or year, as Excel or PDF" onPress={go('/reports')} chevron />
          <Row title="Back up and restore" detail={settings.lastBackup ? `Last backup ${dateLabel(settings.lastBackup)}` : 'Not backed up yet'} onPress={go('/backup')} chevron />
        </List>
      </Section>
      <Section title="Security">
        <Toggle label="Unlock with fingerprint" detail="Or your phone’s own screen lock. Your PIN still works" value={settings.phoneUnlock} onChange={phone} />
        <List>
          <Row title="Change PIN" onPress={go('/change-pin')} chevron />
          <Row title="Lock now" onPress={() => set({ unlocked: false })} />
        </List>
      </Section>
      <View><Txt v="small" tone="muted">{`NoraWealth ${Constants.expoConfig?.version ?? ''}. Your records stay on this phone.`}</Txt></View>
    </Page>
  );
}
