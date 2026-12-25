import { zodResolver } from '@hookform/resolvers/zod';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Text, View } from 'react-native';
import { z } from 'zod';
import Decimal from 'decimal.js-light';

import { createGoal } from '@/api/endpoints';
import { Button, Card, ChoiceChips, Feedback, Field, LoadingState, PageHeader, Screen, AppText } from '@/components/ui';
import { HouseholdPicker, ProgressBar, ScopePicker } from '@/components/finance';
import { useFinanceContext } from '@/hooks/useFinanceContext';
import { updateBootstrap } from '@/services/cache';
import { colors, spacing } from '@/theme/tokens';
import type { SpaceKind } from '@/types/finance';
import { getCurrency, isValidIsoDate, money } from '@/utils/finance';

const schema = z.object({
  title: z.string().trim().min(2, 'Enter a goal name.'),
  target: z.string().regex(/^\d+(?:\.\d{1,2})?$/, 'Enter a target with up to 2 decimals.')
    .refine((value) => Number(value) > 0, 'Target must be greater than zero.'),
  targetDate: z.string().refine((value) => !value || isValidIsoDate(value), 'Enter a valid date in YYYY-MM-DD format.'),
});

export function GoalsScreen() {
  const params = useLocalSearchParams<{ create?: string }>();
  const { data, isPending, household, space } = useFinanceContext();
  const [creating, setCreating] = useState(params.create === '1');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [scope, setScope] = useState<SpaceKind>(space);
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { title: '', target: '', targetDate: '' },
  });

  if (isPending || !data) return <LoadingState />;

  const currency = getCurrency(data, household, space);
  const goals = data.goals.filter((goal) => space === 'personal'
    ? goal.scope === 'personal' && goal.ownerId === data.user.id
    : goal.scope === 'household' && goal.householdId === household?.id);
  const submit = form.handleSubmit(async (values) => {
    if (scope === 'household' && !household) {
      setMessage('Create or select a household before adding a shared goal.');
      return;
    }
    setBusy(true);
    setMessage('');
    try {
      const next = await createGoal({
        title: values.title.trim(),
        targetAmount: new Decimal(values.target).toDecimalPlaces(2).toNumber(),
        timeframe: 'target_date',
        ...(values.targetDate ? { targetDate: values.targetDate } : {}),
        scope,
        ...(scope === 'household' && household ? { householdId: household.id } : {}),
        contributions: [],
      });
      updateBootstrap(next);
      form.reset({ title: '', target: '', targetDate: '' });
      setCreating(false);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not create this goal.');
    } finally {
      setBusy(false);
    }
  });

  return (
    <Screen>
      <PageHeader title="Savings goals" subtitle="Celebrate progress, one contribution at a time." />
      <ScopePicker />
      <HouseholdPicker />
      {message ? <Feedback message={message} /> : null}
      {!creating ? <Button label="Create a savings goal" onPress={() => { setScope(space); setCreating(true); }} /> : null}
      {creating ? (
        <Card>
          <AppText variant="title">New savings goal</AppText>
          <Controller control={form.control} name="title" render={({ field }) => (
            <Field label="Goal name" value={field.value} onChangeText={field.onChange} placeholder="e.g. Summer trip" />
          )} />
          {form.formState.errors.title?.message ? <Feedback message={form.formState.errors.title.message} /> : null}
          <Controller control={form.control} name="target" render={({ field }) => (
            <Field label={`Target (${currency})`} value={field.value} onChangeText={field.onChange} placeholder="0.00" keyboardType="decimal-pad" />
          )} />
          {form.formState.errors.target?.message ? <Feedback message={form.formState.errors.target.message} /> : null}
          <Controller control={form.control} name="targetDate" render={({ field }) => (
            <Field label="Target date (optional, YYYY-MM-DD)" value={field.value} onChangeText={field.onChange} placeholder="2027-06-01" autoCapitalize="none" />
          )} />
          {form.formState.errors.targetDate?.message ? <Feedback message={form.formState.errors.targetDate.message} /> : null}
          <ChoiceChips value={scope} onChange={(value) => setScope(value as SpaceKind)} options={[
            { label: 'Just me', value: 'personal' },
            ...(household ? [{ label: 'Family', value: 'household' }] : []),
          ]} />
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <View style={{ flex: 1 }}><Button label="Save goal" onPress={submit} loading={busy} /></View>
            <View style={{ flex: 1 }}><Button label="Cancel" variant="secondary" onPress={() => setCreating(false)} /></View>
          </View>
        </Card>
      ) : null}
      {goals.length ? goals.map((goal) => {
        const saved = goal.contributions.reduce((sum, contribution) => sum.plus(contribution.amount), new Decimal(0)).toNumber();
        const progress = goal.targetAmount ? new Decimal(saved).div(goal.targetAmount).times(100).toNumber() : 0;
        return (
          <Card key={goal.id}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <AppText variant="title">{goal.title}</AppText>
              <Text style={{ color: colors.emerald, fontWeight: '700' }}>{Math.min(100, Math.round(progress))}%</Text>
            </View>
            <ProgressBar progress={progress} />
            <AppText>{money(saved, currency)} saved of {money(goal.targetAmount, currency)}</AppText>
            <AppText variant="muted">{goal.targetDate ? `Target date · ${goal.targetDate}` : 'No target date set'}</AppText>
            <Button label="View goal" variant="secondary" onPress={() => router.push(`/goal/${encodeURIComponent(goal.id)}`)} />
          </Card>
        );
      }) : <Card><AppText variant="title">Your goals start here</AppText><AppText variant="muted">Create a savings goal to see shared progress and contribution history.</AppText></Card>}
      <Button label="Savings balance" variant="ghost" onPress={() => router.push('/savings')} />
    </Screen>
  );
}
