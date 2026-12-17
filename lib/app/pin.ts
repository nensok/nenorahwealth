import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { tell } from './dialog';

const KEY = 'app_pin'; // same key as 1.x, so the existing PIN keeps working
// The browser build is for previewing only; it has no secure store.
const web = Platform.OS === 'web';
const read = async () => (web ? localStorage.getItem(KEY) : SecureStore.getItemAsync(KEY));

export const pinExists = async () => !!(await read());
export const checkPin = async (pin: string) => (await read()) === pin;
export async function savePin(pin: string) {
  if (web) localStorage.setItem(KEY, pin);
  else await SecureStore.setItemAsync(KEY, pin);
}
/** Fingerprint, face, or the phone's own screen lock. */
export async function hasPhoneLock() {
  return !web && (await LocalAuthentication.getEnrolledLevelAsync()) !== LocalAuthentication.SecurityLevel.NONE;
}
export async function unlockWithPhone(message: string) {
  return (await LocalAuthentication.authenticateAsync({ promptMessage: message })).success;
}
/** Before switching fingerprint unlock on: prove it works here, or explain what is missing. */
export async function canUnlockWithPhone() {
  if (web) return true; // the browser preview only shows the switch
  if (!(await hasPhoneLock())) { tell('No screen lock on this phone', 'Add a fingerprint or screen lock in your phone’s settings first, then switch this on.'); return false; }
  return unlockWithPhone('Confirm it is you');
}
