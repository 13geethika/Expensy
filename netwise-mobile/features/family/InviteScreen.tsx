import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Text } from 'react-native';
import { z } from 'zod';

import { sendInvitation } from '@/api/endpoints';
import { Button, Card, ChoiceChips, Feedback, Field, PageHeader, Screen } from '@/components/ui';
import { useFinanceContext } from '@/hooks/useFinanceContext';
import { updateBootstrap } from '@/services/cache';
import { colors } from '@/theme/tokens';

const schema = z.object({ email: z.string().email('Enter a valid email address.') });

export function InviteScreen() {
  const { household, data } = useFinanceContext();
  const [role, setRole] = useState<'member' | 'owner'>('member');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const form = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema), defaultValues: { email: '' } });
  const isOwner = Boolean(household?.members.some((item) => item.id === data?.user.id && item.role === 'owner'));

  const submit = form.handleSubmit(async ({ email }) => {
    if (!household || !isOwner) {
      setMessage('Only a household owner can invite family members.');
      return;
    }
    setBusy(true);
    setMessage('');
    try {
      updateBootstrap(await sendInvitation(household.id, email.trim(), role));
      router.back();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not send this invitation.');
    } finally {
      setBusy(false);
    }
  });

  if (!household) return <Screen><PageHeader title="Invite family" subtitle="Create a household before sending invitations." /></Screen>;

  return (
    <Screen>
      <PageHeader title="Invite family" subtitle={`Invite someone to ${household.name}.`} />
      <Card>
        <Controller control={form.control} name="email" render={({ field }) => (
          <Field label="Email address" value={field.value} onChangeText={field.onChange} placeholder="family@example.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
        )} />
        {form.formState.errors.email?.message ? <Feedback message={form.formState.errors.email.message} /> : null}
        <Text style={{ color: colors.textMuted, fontWeight: '600' }}>Household role</Text>
        <ChoiceChips value={role} onChange={(value) => setRole(value as 'member' | 'owner')} options={[{ label: 'Member', value: 'member' }, { label: 'Owner', value: 'owner' }]} />
        {!isOwner ? <Feedback message="Only the household owner can send invitations." /> : null}
        {message ? <Feedback message={message} /> : null}
        <Button label="Send invitation" onPress={submit} loading={busy} disabled={!isOwner} />
      </Card>
    </Screen>
  );
}
