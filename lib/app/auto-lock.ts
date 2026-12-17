import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useApp } from '@/stores/app';

const AFTER_MS = 5 * 60 * 1000;
/** Locks when the app comes back after five minutes away. */
export function useAutoLock() {
  useEffect(() => {
    let left: number | null = null;
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') {
        if (left !== null && Date.now() - left >= AFTER_MS) useApp.getState().set({ unlocked: false });
        left = null;
      } else left ??= Date.now();
    });
    return () => sub.remove();
  }, []);
}
