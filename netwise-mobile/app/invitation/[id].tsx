import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Text } from 'react-native';

import { acceptInvitation, previewInvitation } from '@/api/endpoints';
import { Button, Card, Feedback, LoadingState, PageHeader, Screen, AppText } from '@/components/ui';
import { updateBootstrap } from '@/services/cache';
import { useAuthStore } from '@/store/auth';
import { colors } from '@/theme/tokens';

export default function InvitationPreviewScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const token = useAuthStore((state) => state.token);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const query = useQuery({
    queryKey: ['invitation-preview', id],
    queryFn: () => previewInvitation(id),
    enabled: Boolean(id),
    staleTime: 0,
  });

  if (query.isPending) return <LoadingState label="Checking your invitation…" />;
  if (query.isError) {
    return <Screen><PageHeader title="Invitation unavailable" subtitle={query.error.message} /></Screen>;
  }

  const invitation = query.data.invitation;
  const canAccept = invitation.status === 'pending';
  const accept = async () => {
    setBusy(true);
    setMessage('');
    try {
      updateBootstrap(await acceptInvitation(invitation.id));
      router.replace('/(tabs)/family');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not accept this invitation.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <PageHeader title="You’re invited" subtitle={`Join ${invitation.householdName} and plan together.`} />
      <Card style={{ backgroundColor: colors.forest, borderColor: colors.forest }}>
        <Text style={{ color: '#D5E9DF' }}>Household invitation</Text>
        <Text style={{ color: colors.white, fontSize: 24, fontWeight: '800' }}>{invitation.householdName}</Text>
        <Text style={{ color: '#D5E9DF' }}>{invitation.email} · {invitation.role}</Text>
      </Card>
      {!token ? (
        <>
          <AppText variant="muted">Sign in or create an account with the invited email address to accept.</AppText>
          <Button label="Sign in to accept" onPress={() => router.push({ pathname: '/(auth)/login', params: { inviteId: invitation.id } })} />
          <Button label="Create account" variant="secondary" onPress={() => router.push({ pathname: '/(auth)/register', params: { inviteId: invitation.id } })} />
        </>
      ) : (
        <>
          {message ? <Feedback message={message} /> : null}
          {canAccept ? <Button label="Accept invitation" onPress={() => void accept()} loading={busy} /> : <Feedback message={`This invitation is ${invitation.status}.`} kind="info" />}
          <Button label="Go to family" variant="ghost" onPress={() => router.replace('/(tabs)/family')} />
        </>
      )}
    </Screen>
  );
}
