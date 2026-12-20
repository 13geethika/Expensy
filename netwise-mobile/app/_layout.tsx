import { QueryClientProvider } from '@tanstack/react-query';
import { Redirect, Stack, useSegments } from 'expo-router';
import { useEffect } from 'react';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { queryClient } from '@/api/queryClient';
import { useAuthStore } from '@/store/auth';
import { colors } from '@/theme/tokens';

function Navigation() {
  const restore = useAuthStore((state) => state.restore);
  const ready = useAuthStore((state) => state.ready);
  const token = useAuthStore((state) => state.token);
  const restoreError = useAuthStore((state) => state.restoreError);
  const segments = useSegments();

  useEffect(() => {
    void restore();
  }, [restore]);

  const route = segments[0];
  const publicRoute = !route || ['index', 'welcome', '(auth)', 'invitation', '+not-found'].includes(route);
  if (ready && !token && !publicRoute) {
    return <Redirect href={restoreError ? '/' : '/welcome'} />;
  }

  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
          headerStyle: { backgroundColor: colors.background },
          headerTintColor: colors.lime,
          headerTitleStyle: { color: colors.text },
          headerShadowVisible: false,
          animation: 'slide_from_right',
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="welcome" />
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="create-household" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="transactions" options={{ headerShown: true, title: 'Transactions', headerBackTitle: 'Back' }} />
        <Stack.Screen name="budgets" options={{ headerShown: true, title: 'Budgets', headerBackTitle: 'Back' }} />
        <Stack.Screen name="savings" options={{ headerShown: true, title: 'Savings balance', headerBackTitle: 'Back' }} />
        <Stack.Screen name="settings" options={{ headerShown: true, title: 'Settings', headerBackTitle: 'Back' }} />
        <Stack.Screen name="categories" options={{ headerShown: true, title: 'Categories', headerBackTitle: 'Back' }} />
        <Stack.Screen name="invite" options={{ headerShown: true, title: 'Invite family', headerBackTitle: 'Back' }} />
        <Stack.Screen name="goal/[id]" options={{ headerShown: true, title: 'Goal details', headerBackTitle: 'Back' }} />
        <Stack.Screen name="transaction/[id]" options={{ headerShown: true, title: 'Transaction details', headerBackTitle: 'Back' }} />
        <Stack.Screen name="transaction-form" options={{ headerShown: true, title: 'Transaction', presentation: 'modal' }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <Navigation />
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
