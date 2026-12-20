import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Text, View } from 'react-native';

import { acceptInvitation, declineInvitation, deleteHousehold, removeOrLeaveMember, revokeInvitation } from '@/api/endpoints';
import { Button, Card, EmptyState, Feedback, LoadingState, PageHeader, Screen, AppText } from '@/components/ui';
import { HouseholdPicker, ScopePicker } from '@/components/finance';
import { useFinanceContext } from '@/hooks/useFinanceContext';
import { updateBootstrap } from '@/services/cache';
import { colors, spacing } from '@/theme/tokens';
import type { BootstrapPayload } from '@/types/finance';

export function FamilyScreen() {
  const { data, isPending, household } = useFinanceContext();
  const [busyId, setBusyId] = useState('');
  const [message, setMessage] = useState('');

  if (isPending || !data) return <LoadingState />;

  const isOwner = household?.members.some((item) => item.id === data.user.id && item.role === 'owner') ?? false;
  const membershipHouseholdIds = new Set(data.households.map((item) => item.id));
  const incoming = data.invitations.filter((item) => !membershipHouseholdIds.has(item.householdId));
  const outgoing = data.invitations.filter((item) => membershipHouseholdIds.has(item.householdId));

  const run = async (id: string, operation: () => Promise<BootstrapPayload>) => {
    setBusyId(id);
    setMessage('');
    try {
      updateBootstrap(await operation());
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not complete this action.');
    } finally {
      setBusyId('');
    }
  };

  const removeMember = (householdId: string, memberId: string, label: string) => {
    Alert.alert(label, memberId === data.user.id ? 'You will leave this household.' : 'This member will lose access to shared household information.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Continue', style: 'destructive', onPress: () => void run(memberId, () => removeOrLeaveMember(householdId, memberId)) },
    ]);
  };

  return (
    <Screen>
      <PageHeader title="Family" subtitle="Keep your shared space and invitations in one place." />
      <ScopePicker />
      <HouseholdPicker />
      {message ? <Feedback message={message} /> : null}
      {!data.households.length ? (
        <EmptyState title="Start a household" detail="Create a shared home for family budgets and savings goals." action={<Button label="Create household" onPress={() => router.push('/create-household')} />} />
      ) : household ? (
        <>
          <Card style={{ backgroundColor: colors.forest, borderColor: colors.forest }}>
            <AppText variant="muted" style={{ color: '#D5E9DF' }}>Shared household</AppText>
            <Text style={{ color: colors.white, fontSize: 24, fontWeight: '800' }}>{household.name}</Text>
            <Text style={{ color: '#D5E9DF' }}>{household.members.length} member{household.members.length === 1 ? '' : 's'} · {household.currency}</Text>
            {isOwner ? (
              <>
                <Button label="Invite family" variant="secondary" onPress={() => router.push('/invite')} />
                <Button
                  label="Delete household"
                  variant="danger"
                  onPress={() => Alert.alert(
                    'Delete household?',
                    'The household will be removed. The existing service converts its shared transactions and goals to personal records.',
                    [
                      { text: 'Cancel', style: 'cancel' },
                      { text: 'Delete household', style: 'destructive', onPress: () => void run(household.id, () => deleteHousehold(household.id)) },
                    ],
                  )}
                />
              </>
            ) : null}
          </Card>
          <AppText variant="title">Members</AppText>
          {household.members.map((member) => {
            const isSelf = member.id === data.user.id;
            const canRemove = isOwner ? !isSelf : isSelf && member.role !== 'owner';
            return (
              <Card key={member.id}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
                  <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: colors.emeraldLight, alignItems: 'center', justifyContent: 'center' }}>
                    <Text style={{ color: colors.lime, fontWeight: '800' }}>{member.initials}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <AppText style={{ fontWeight: '700' }}>{member.name}{isSelf ? ' · You' : ''}</AppText>
                    <AppText variant="muted">{member.email} · {member.role}</AppText>
                  </View>
                  {canRemove ? <Button label={isSelf ? 'Leave' : 'Remove'} variant="ghost" loading={busyId === member.id} onPress={() => removeMember(household.id, member.id, isSelf ? 'Leave household?' : 'Remove member?')} /> : null}
                </View>
              </Card>
            );
          })}
        </>
      ) : null}
      {incoming.length ? (
        <>
          <AppText variant="title">Invitations for you</AppText>
          {incoming.map((invitation) => (
            <Card key={invitation.id}>
              <AppText style={{ fontWeight: '700' }}>{invitation.householdName ?? 'Household invitation'}</AppText>
              <AppText variant="muted">Invited as {invitation.role}</AppText>
              <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                <View style={{ flex: 1 }}><Button label="Accept" loading={busyId === invitation.id} onPress={() => void run(invitation.id, () => acceptInvitation(invitation.id))} /></View>
                <View style={{ flex: 1 }}><Button label="Decline" variant="secondary" onPress={() => void run(invitation.id, () => declineInvitation(invitation.id))} /></View>
              </View>
            </Card>
          ))}
        </>
      ) : null}
      {outgoing.length ? (
        <>
          <AppText variant="title">Pending invitations</AppText>
          {outgoing.map((invitation) => (
            <Card key={invitation.id}>
              <AppText style={{ fontWeight: '700' }}>{invitation.email}</AppText>
              <AppText variant="muted">{invitation.householdName ?? 'Household'} · {invitation.role} · pending</AppText>
              {isOwner ? <Button label="Revoke invitation" variant="ghost" loading={busyId === invitation.id} onPress={() => void run(invitation.id, () => revokeInvitation(invitation.id))} /> : null}
            </Card>
          ))}
        </>
      ) : null}
      {data.households.length ? <Button label="Create another household" variant="secondary" onPress={() => router.push('/create-household')} /> : null}
    </Screen>
  );
}
