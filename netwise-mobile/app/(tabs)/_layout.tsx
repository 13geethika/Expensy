import { Ionicons } from '@expo/vector-icons';
import { Redirect, Tabs } from 'expo-router';
import { View } from 'react-native';

import { useAuthStore } from '@/store/auth';
import { colors } from '@/theme/tokens';

export default function TabLayout() {
  const ready = useAuthStore((state) => state.ready);
  const token = useAuthStore((state) => state.token);

  if (!ready) return null;
  if (!token) return <Redirect href="/(auth)/login" />;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.lime,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600', paddingBottom: 4 },
        tabBarStyle: {
          height: 66,
          paddingTop: 7,
          borderTopColor: colors.border,
          backgroundColor: colors.surface,
          borderTopWidth: 1,
        },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: ({ color, size }) => <Ionicons name="home-outline" size={size} color={String(color)} /> }} />
      <Tabs.Screen name="reports" options={{ title: 'Reports', tabBarIcon: ({ color, size }) => <Ionicons name="stats-chart-outline" size={size} color={String(color)} /> }} />
      <Tabs.Screen
        name="add"
        options={{
          title: 'Add',
          tabBarIcon: () => (
            <View style={{ width: 50, height: 50, marginTop: -22, borderRadius: 25, backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center', borderWidth: 4, borderColor: colors.surface }}>
              <Ionicons name="add" size={28} color={String(colors.forest)} />
            </View>
          ),
          tabBarLabelStyle: { fontSize: 11, fontWeight: '700' },
        }}
      />
      <Tabs.Screen name="goals" options={{ title: 'Goals', tabBarIcon: ({ color, size }) => <Ionicons name="flag-outline" size={size} color={String(color)} /> }} />
      <Tabs.Screen name="family" options={{ title: 'Family', tabBarIcon: ({ color, size }) => <Ionicons name="people-outline" size={size} color={String(color)} /> }} />
    </Tabs>
  );
}
