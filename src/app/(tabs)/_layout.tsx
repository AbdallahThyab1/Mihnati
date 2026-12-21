import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Tabs } from 'expo-router';
import { Bookmark, Compass, Search, UserRound } from 'lucide-react-native';
import { useUI } from '../../features/ui';
export default function Layout() {
  const { bottom } = useSafeAreaInsets();
  const { t, c } = useUI();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.accent,
        tabBarInactiveTintColor: c.soft,
        tabBarStyle: {
          height: 64 + Math.max(8, bottom),
          paddingBottom: Math.max(8, bottom),
          paddingTop: 6,
          backgroundColor: c.paper,
          borderTopColor: c.line,
        },
        tabBarLabelStyle: { fontFamily: 'Cairo_600SemiBold', fontSize: 12, lineHeight: 22 },
      }}
    >
      {([['index', t('استكشف', 'Explore'), Compass], ['search', t('بحث', 'Search'), Search], [
        'saved',
        t('المحفوظات', 'Saved'),
        Bookmark,
      ], ['account', t('حسابي', 'Account'), UserRound]] as const).map(([name, title, Icon]) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{ title, tabBarIcon: ({ color }) => <Icon color={color} size={22} /> }}
        />
      ))}
      <Tabs.Screen name='map' options={{ href: null }} />
      <Tabs.Screen name='results' options={{ href: null }} />
    </Tabs>
  );
}
