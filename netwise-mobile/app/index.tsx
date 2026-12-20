import { Redirect, router } from 'expo-router';
import { useEffect } from 'react';

import { Button, Feedback, LoadingState, PageHeader, Screen } from '@/components/ui';
import { useBootstrap } from '@/hooks/useBootstrap';
import { useAuthStore } from '@/store/auth';

export default function IndexRoute() {
  const ready = useAuthStore((state) => state.ready);
  const token = useAuthStore((state) => state.token);
  const restoreError = useAuthStore((state) => state.restoreError);
  const clear = useAuthStore((state) => state.clear);
  const query = useBootstrap();

  useEffect(() => {
    if (query.error && 'status' in query.error && query.error.status === 401) {
      void clear();
    }
  }, [clear, query.error]);

  if (!ready) return <LoadingState label="Plan. Track. Save. Together." />;
  if (restoreError) {
    return (
      <Screen>
        <PageHeader title="Session storage unavailable" subtitle="Sign in again to continue. Your saved session could not be read securely." />
        <Feedback message={restoreError} />
        <Button label="Go to sign in" onPress={() => router.replace('/(auth)/login')} />
      </Screen>
    );
  }
  if (!token) return <Redirect href="/welcome" />;
  if (query.isPending) return <LoadingState />;
  if (query.isError) {
    return (
      <Screen>
        <PageHeader title="Can’t connect right now" subtitle="Your session is still saved securely on this device." />
        <Feedback message={query.error.message} />
        <Button label="Try again" onPress={() => void query.refetch()} />
        <Button label="Sign out" variant="ghost" onPress={() => void clear()} />
      </Screen>
    );
  }
  return <Redirect href="/(tabs)" />;
}
