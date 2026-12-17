import { Modal, Pressable, View } from 'react-native';
import { useDialog } from '@/lib/app/dialog';
import { radius, space } from '@/lib/app/theme';
import { Button, Txt, useTheme } from './ui';

export function DialogHost() {
  const t = useTheme(), d = useDialog((s) => s.current);
  if (!d) return null;
  return (
    <Modal transparent animationType="fade" statusBarTranslucent onRequestClose={() => d.done(false)}>
      <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(6, 18, 12, 0.6)', padding: space.l, paddingBottom: space.xl }}>
        <Pressable accessibilityLabel="Close" onPress={() => d.done(false)} style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }} />
        <View accessibilityViewIsModal style={{ backgroundColor: t.surface, borderRadius: radius.panel, padding: space.xl, gap: space.s }}>
          <Txt v="heading">{d.title}</Txt>
          {d.message ? <Txt tone="muted">{d.message}</Txt> : null}
          <View style={{ gap: space.s, marginTop: space.m }}>
            <Button label={d.action} kind={d.destructive ? 'danger' : 'primary'} onPress={() => d.done(true)} />
            {d.cancel ? <Button label="Cancel" kind="quiet" onPress={() => d.done(false)} /> : null}
          </View>
        </View>
      </View>
    </Modal>
  );
}
