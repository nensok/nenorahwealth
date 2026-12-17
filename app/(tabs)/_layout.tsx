import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, useTheme, type IconName } from '@/components/ui';
import { font } from '@/lib/app/theme';

const TABS: [string, string, IconName][] = [['index', 'Home', 'home'], ['plan', 'Plan', 'pie-chart'], ['money', 'Money', 'receipt-long'], ['wealth', 'Wealth', 'trending-up'], ['debts', 'Debts', 'handshake']];

export default function TabLayout() {
  const t = useTheme(), inset = useSafeAreaInsets();
  return (
    <Tabs screenOptions={{
      headerShown: false, tabBarActiveTintColor: t.link, tabBarInactiveTintColor: t.muted, sceneStyle: { backgroundColor: t.bg },
      tabBarStyle: { backgroundColor: t.surface, borderTopColor: t.line, height: 64 + inset.bottom, paddingTop: 6 },
      tabBarLabelStyle: { fontFamily: font.semibold, fontSize: 13 },
    }}>
      {TABS.map(([name, title, icon]) => <Tabs.Screen key={name} name={name} options={{ title, tabBarIcon: ({ color }) => <Icon name={icon} color={color as string} size={24} /> }} />)}
    </Tabs>
  );
}
