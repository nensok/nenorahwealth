import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Mark } from '@/components/figures';
import { PinPad } from '@/components/pin-pad';
import { LinkButton, Txt, useTheme } from '@/components/ui';
import { tell } from '@/lib/app/dialog';
import { checkPin, hasPhoneLock, savePin, unlockWithPhone } from '@/lib/app/pin';
import { space } from '@/lib/app/theme';
import { useApp } from '@/stores/app';

const TRIES = 5, WAIT_S = 30;

export default function Pin() {
  const t = useTheme();
  const { pinSet, set, settings } = useApp();
  // Entering an existing PIN, or choosing a new one (first use, or after proving who you are with the phone's lock).
  const [choosing, setChoosing] = useState(!pinSet);
  const [first, setFirst] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [wrong, setWrong] = useState(0);
  const [wait, setWait] = useState(0);
  const [phoneLock, setPhoneLock] = useState(false);
  useEffect(() => { hasPhoneLock().then(setPhoneLock).catch(() => {}); }, []);
  // Offer the fingerprint straight away, once, when it is switched on.
  const usePhone = pinSet && settings.phoneUnlock;
  useEffect(() => {
    if (usePhone) hasPhoneLock().then((ok) => (ok ? unlockWithPhone('Unlock NoraWealth') : false)).then((ok) => { if (ok) set({ unlocked: true }); }).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!wait) return;
    const id = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);

  async function done(pin: string) {
    if (choosing) {
      if (!first) { setFirst(pin); setMessage(''); return true; }
      if (first !== pin) { setFirst(null); setMessage('Those two did not match. Choose a PIN again.'); return false; }
      await savePin(pin);
      set({ pinSet: true, unlocked: true });
      return true;
    }
    if (await checkPin(pin)) { set({ unlocked: true }); return true; }
    const n = wrong + 1;
    setWrong(n);
    if (n % TRIES === 0) setWait(WAIT_S);
    setMessage('That PIN is not right.');
    return false;
  }
  async function withPhone() { if (await unlockWithPhone('Unlock NoraWealth')) set({ unlocked: true }); }
  async function forgot() {
    if (!phoneLock) return tell('Forgot your PIN?', 'Set a screen lock or fingerprint in your phone’s settings, then come back here. NoraWealth will use it to confirm it is you and let you choose a new PIN. Your records are not affected.');
    if (await unlockWithPhone('Confirm it is you')) { setChoosing(true); setFirst(null); setMessage(''); }
  }

  const heading = choosing ? (first ? 'Enter it once more' : 'Choose a 4-digit PIN') : settings.userName ? `Welcome back, ${settings.userName}` : 'Enter your PIN';
  return (
    <View style={{ flex: 1, backgroundColor: t.panel, alignItems: 'center', justifyContent: 'center', padding: space.xl, gap: space.xxl }}>
      <Mark size={72} stem={t.onPanel} bar={t.gold} />
      <View style={{ alignItems: 'center', gap: space.xs }}>
        <Txt v="heading" tone="onPanel">{heading}</Txt>
        <Txt tone="onPanelMuted">{wait ? `Too many tries. Wait ${wait} seconds.` : message || (choosing ? 'You will need it each time you open the app' : 'Enter your PIN')}</Txt>
      </View>
      <PinPad onDone={done} disabled={wait > 0} />
      {choosing ? null : (
        <View style={{ flexDirection: 'row', gap: space.xxl }}>
          {usePhone ? <LinkButton onPanel label="Use fingerprint" onPress={withPhone} /> : null}
          <LinkButton onPanel label="Forgot PIN" onPress={forgot} />
        </View>
      )}
    </View>
  );
}
