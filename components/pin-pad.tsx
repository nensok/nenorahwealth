import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { brandPanel } from '@/lib/app/theme';
import { Icon, Txt } from './ui';

/** Four digits. `onDone` returns false to reject: the dots clear and the caller shows why. */
export function PinPad({ onDone, disabled }: { onDone: (pin: string) => Promise<boolean>; disabled?: boolean }) {
  const [pin, setPin] = useState('');
  async function press(k: string) {
    if (disabled) return;
    const next = k === 'del' ? pin.slice(0, -1) : (pin + k).slice(0, 4);
    if (Platform.OS !== 'web') Haptics.selectionAsync();
    setPin(next);
    if (next.length === 4 && k !== 'del') {
      const ok = await onDone(next);
      if (!ok && Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setPin('');
    }
  }
  return (
    <View style={{ gap: 32, alignItems: 'center', opacity: disabled ? 0.4 : 1 }}>
      <View accessible accessibilityLabel={`${pin.length} of 4 digits entered`} style={{ flexDirection: 'row', gap: 16 }}>
        {[0, 1, 2, 3].map((i) => <View key={i} style={{ width: 34, height: 8, transform: [{ skewX: '31deg' }], backgroundColor: i < pin.length ? brandPanel.gold : brandPanel.panelTrack }} />)}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', width: 276 }}>
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'].map((k) => k ? (
          <Pressable key={k} accessibilityRole="button" accessibilityLabel={k === 'del' ? 'Delete' : k} onPress={() => press(k)} style={({ pressed }) => ({ width: 92, height: 72, alignItems: 'center', justifyContent: 'center', borderRadius: 18, backgroundColor: pressed ? brandPanel.panelTrack : 'transparent' })}>
            {k === 'del' ? <Icon name="backspace" color={brandPanel.onPanel} /> : <Txt v="title" tone="onPanel">{k}</Txt>}
          </Pressable>
        ) : <View key="gap" style={{ width: 92, height: 72 }} />)}
      </View>
    </View>
  );
}
