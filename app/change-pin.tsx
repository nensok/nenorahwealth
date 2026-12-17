import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { PinPad } from '@/components/pin-pad';
import { LinkButton, Txt, useTheme } from '@/components/ui';
import { tell } from '@/lib/app/dialog';
import { checkPin, savePin } from '@/lib/app/pin';
import { space } from '@/lib/app/theme';

export default function ChangePin() {
  const t = useTheme();
  const [step, setStep] = useState<'old' | 'new' | 'again'>('old');
  const [first, setFirst] = useState(''), [message, setMessage] = useState('');
  async function done(pin: string) {
    setMessage('');
    if (step === 'old') { if (await checkPin(pin)) { setStep('new'); return true; } setMessage('That PIN is not right.'); return false; }
    if (step === 'new') { setFirst(pin); setStep('again'); return true; }
    if (pin !== first) { setStep('new'); setMessage('Those two did not match. Choose a new PIN again.'); return false; }
    await savePin(pin);
    router.back();
    tell('PIN changed');
    return true;
  }
  return (
    <View style={{ flex: 1, backgroundColor: t.panel, alignItems: 'center', justifyContent: 'center', gap: space.xxl, padding: space.xl }}>
      <View style={{ alignItems: 'center', gap: space.xs }}><Txt v="heading" tone="onPanel">{{ old: 'Enter your current PIN', new: 'Choose a new PIN', again: 'Enter it once more' }[step]}</Txt><Txt tone="onPanelMuted">{message || ' '}</Txt></View>
      <PinPad onDone={done} />
      <LinkButton label="Cancel" onPanel onPress={() => router.back()} />
    </View>
  );
}
