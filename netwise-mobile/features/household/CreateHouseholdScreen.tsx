import { zodResolver } from '@hookform/resolvers/zod';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Text } from 'react-native';
import { z } from 'zod';

import { createHousehold } from '@/api/endpoints';
import { Button, Card, ChoiceChips, Feedback, Field, PageHeader, Screen } from '@/components/ui';
import { updateBootstrap } from '@/services/cache';
import { colors } from '@/theme/tokens';
import type { CountryCode, CurrencyCode } from '@/types/finance';
import { useBootstrap } from '@/hooks/useBootstrap';

const schema = z.object({
  name: z.string().trim().min(2, 'Enter a household name.'),
  invitations: z.string(),
});

export function CreateHouseholdScreen() {
  const params = useLocalSearchParams<{ onboarding?: string }>();
  const { data } = useBootstrap();
  const [currency, setCurrency] = useState<CurrencyCode>('CAD');
  const [country, setCountry] = useState<CountryCode>('CA');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', invitations: '' },
  });

  const submit = form.handleSubmit(async (values) => {
    setBusy(true);
    setMessage('');
    try {
      const emails = values.invitations.split(/[,\s]+/).map((item) => item.trim()).filter(Boolean);
      const next = await createHousehold({ name: values.name.trim(), country, currency, invitedEmails: emails });
      updateBootstrap(next);
      router.replace('/(tabs)');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not create the household.');
    } finally {
      setBusy(false);
    }
  });

  return (
    <Screen>
      <PageHeader title="Create your household" subtitle="Set up a shared space for family plans, budgets and savings." />
      <Card>
        <Controller control={form.control} name="name" render={({ field }) => (
          <Field label="Household name" value={field.value} onChangeText={field.onChange} placeholder="e.g. The Patel family" />
        )} />
        {form.formState.errors.name?.message ? <Feedback message={form.formState.errors.name.message} /> : null}
        <Text style={{ color: colors.textMuted, fontWeight: '600' }}>Country</Text>
        <ChoiceChips value={country} onChange={(value) => {
          setCountry(value as CountryCode);
          setCurrency(value === 'IN' ? 'INR' : 'CAD');
        }} options={[{ label: 'Canada', value: 'CA' }, { label: 'India', value: 'IN' }]} />
        <Text style={{ color: colors.textMuted, fontWeight: '600' }}>Household currency</Text>
        <ChoiceChips value={currency} onChange={(value) => setCurrency(value as CurrencyCode)} options={[{ label: 'CAD', value: 'CAD' }, { label: 'INR', value: 'INR' }]} />
        <Controller control={form.control} name="invitations" render={({ field }) => (
          <Field label="Invite family (optional)" value={field.value} onChangeText={field.onChange} placeholder="Separate email addresses with commas" keyboardType="email-address" autoCapitalize="none" multiline />
        )} />
        {message ? <Feedback message={message} /> : null}
        <Button label="Create household" onPress={submit} loading={busy} />
      </Card>
      {params.onboarding === '1' ? (
        <Button label="I’ll do this later" variant="ghost" onPress={() => router.replace('/(tabs)')} />
      ) : (
        <Button label="Cancel" variant="ghost" onPress={() => router.back()} />
      )}
      {data && data.households.length > 0 ? <Text style={{ color: colors.textMuted, textAlign: 'center' }}>You can belong to more than one household.</Text> : null}
    </Screen>
  );
}
