import { create } from 'zustand';

export interface DialogState { title: string; message: string; action: string; destructive: boolean; cancel: boolean; done: (ok: boolean) => void }
/** One dialog at a time, drawn by DialogHost in the app's own style. */
export const useDialog = create<{ current: DialogState | null }>(() => ({ current: null }));

const open = (d: Omit<DialogState, 'done'>) => new Promise<boolean>((resolve) => {
  useDialog.getState().current?.done(false); // a newer question replaces an unanswered one
  useDialog.setState({ current: { ...d, done: (ok) => { useDialog.setState({ current: null }); resolve(ok); } } });
});
export function tell(title: string, message = '') {
  void open({ title, message, action: 'OK', destructive: false, cancel: false });
}
export const ask = (title: string, message: string, action: string, destructive = false) => open({ title, message, action, destructive, cancel: true });
