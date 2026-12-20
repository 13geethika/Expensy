import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { zodResolver } from '@hookform/resolvers/zod';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Alert, Platform, Text, View } from 'react-native';
import { z } from 'zod';
import Decimal from 'decimal.js-light';

import { createTransaction, deleteGoal, updateGoal } from '@/api/endpoints';
import { Button, Card, Feedback, Field, LoadingState, PageHeader, Screen, AppText } from '@/components/ui';
import { ProgressBar } from '@/components/finance';
import { useBootstrap } from '@/hooks/useBootstrap';
import { updateBootstrap } from '@/services/cache';
import { colors, spacing } from '@/theme/tokens';
import { getCurrency, isValidIsoDate, money, toIsoDate } from '@/utils/finance';

const contributionSchema = z.object({
  amount: z.string().regex(/^\d+(?:\.\d{1,2})?$/, 'Enter an amount with up to 2 decimals.')
    .refine((value) => Number(value) > 0, 'Contribution must be greater than zero.'),
  note: z.string(),
});
const editSchema = z.object({
  title: z.string().trim().min(2, 'Enter a goal name.'),
  target: z.string().regex(/^\d+(?:\.\d{1,2})?$/, 'Enter a target with up to 2 decimals.')
    .refine((value) => Number(value) > 0, 'Target must be greater than zero.'),
  targetDate: z.string().refine((value) => !value || isValidIsoDate(value), 'Enter a valid date in YYYY-MM-DD format.'),
});

export function GoalDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data } = useBootstrap();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [editing, setEditing] = useState(false);
  const [date, setDate] = useState(toIsoDate());
  const [showDate, setShowDate] = useState(false);
  const form = useForm<z.infer<typeof contributionSchema>>({
    resolver: zodResolver(contributionSchema),
    defaultValues: { amount: '', note: '' },
  });
  const editForm = useForm<z.infer<typeof editSchema>>({
    resolver: zodResolver(editSchema),
    defaultValues: { title: '', target: '', targetDate: '' },
  });
  const goal = data?.goals.find((item) => item.id === id);

  if (!data) return <LoadingState />;
  if (!goal) return <Screen><PageHeader title="Goal unavailable" subtitle="It may have been removed or is no longer visible to your account." /></Screen>;

  const currency = getCurrency(
    data,
    data.households.find((item) => item.id === goal.householdId) ?? null,
    goal.scope,
  );
  const saved = goal.contributions.reduce((sum, item) => sum.plus(item.amount), new Decimal(0));
  const contributionSubmit = form.handleSubmit(async (values) => {
    setBusy(true);
    setMessage('');
    try {
      const next = await createTransaction({
        title: goal.title,
        category: 'Goal contribution',
        kind: 'goal_contribution',
        visibility: goal.scope === 'household' ? 'shared' : 'personal',
        ...(goal.householdId ? { householdId: goal.householdId } : {}),
        amount: new Decimal(values.amount).toDecimalPlaces(2).toNumber(),
        occurredOn: date,
        monthKey: date.slice(0, 7),
        ...(values.note.trim() ? { note: values.note.trim() } : {}),
        linkedGoalId: goal.id,
      });
      updateBootstrap(next.bootstrap);
      form.reset({ amount: '', note: '' });
      setMessage('Contribution added to this goal.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not add this contribution.');
    } finally {
      setBusy(false);
    }
  });
  const dateChange = (event: DateTimePickerEvent, selected?: Date) => {
    if (Platform.OS === 'android') setShowDate(false);
    if (selected) setDate(toIsoDate(selected));
  };
  const remove = () => Alert.alert('Delete savings goal?', 'The goal will be removed. Its transactions will remain in your transaction history.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: () => {
      setBusy(true);
      void deleteGoal(goal.id).then((next) => {
        updateBootstrap(next);
        router.back();
      }).catch((error: unknown) => setMessage(error instanceof Error ? error.message : 'Could not delete the goal.')).finally(() => setBusy(false));
    } },
  ]);
  const isCreator = goal.ownerId === data.user.id;
  const saveGoal = editForm.handleSubmit(async (values) => {
    setBusy(true);
    setMessage('');
    try {
      updateBootstrap(await updateGoal(goal.id, {
        title: values.title.trim(),
        targetAmount: new Decimal(values.target).toDecimalPlaces(2).toNumber(),
        ...(values.targetDate ? { targetDate: values.targetDate } : {}),
        scope: goal.scope,
        ...(goal.householdId ? { householdId: goal.householdId } : {}),
      }));
      setEditing(false);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not update this goal.');
    } finally {
      setBusy(false);
    }
  });

  return (
    <Screen>
      <PageHeader title={goal.title} subtitle={goal.targetDate ? `Target date · ${goal.targetDate}` : 'A family savings goal'} />
      <Card style={{ backgroundColor: colors.forest, borderColor: colors.forest }}>
        <AppText variant="muted" style={{ color: '#D5E9DF' }}>Saved so far</AppText>
        <Text style={{ color: colors.white, fontSize: 32, fontWeight: '800' }}>{money(saved.toNumber(), currency)}</Text>
        <AppText variant="muted" style={{ color: '#D5E9DF' }}>Target · {money(goal.targetAmount, currency)}</AppText>
        <ProgressBar progress={goal.targetAmount > 0 ? saved.div(goal.targetAmount).times(100).toNumber() : 0} />
        <AppText variant="muted" style={{ color: '#D5E9DF' }}>{Math.min(100, Math.round(goal.targetAmount ? saved.div(goal.targetAmount).times(100).toNumber() : 0))}% complete</AppText>
      </Card>
      <Card>
        <AppText variant="title">Add a contribution</AppText>
        <Controller control={form.control} name="amount" render={({ field }) => (
          <Field label={`Amount (${currency})`} value={field.value} onChangeText={field.onChange} placeholder="0.00" keyboardType="decimal-pad" />
        )} />
        {form.formState.errors.amount?.message ? <Feedback message={form.formState.errors.amount.message} /> : null}
        <Text style={{ color: colors.textMuted, fontWeight: '600' }}>Contribution date</Text>
        <Button label={date} variant="secondary" onPress={() => setShowDate(true)} />
        {showDate ? <DateTimePicker value={new Date(`${date}T12:00:00`)} mode="date" display={Platform.OS === 'ios' ? 'inline' : 'default'} maximumDate={new Date()} onChange={dateChange} /> : null}
        <Controller control={form.control} name="note" render={({ field }) => (
          <Field label="Note (optional)" value={field.value} onChangeText={field.onChange} placeholder="What are you saving for?" />
        )} />
        {message ? <Feedback message={message} kind={message.startsWith('Contribution') ? 'info' : 'error'} /> : null}
        <Button label="Add contribution" onPress={contributionSubmit} loading={busy} />
      </Card>
      {isCreator && !editing ? <Button label="Edit goal" variant="secondary" onPress={() => {
        editForm.reset({ title: goal.title, target: String(goal.targetAmount), targetDate: goal.targetDate ?? '' });
        setEditing(true);
      }} /> : null}
      {editing ? (
        <Card>
          <AppText variant="title">Edit goal</AppText>
          <Controller control={editForm.control} name="title" render={({ field }) => (
            <Field label="Goal name" value={field.value} onChangeText={field.onChange} />
          )} />
          {editForm.formState.errors.title?.message ? <Feedback message={editForm.formState.errors.title.message} /> : null}
          <Controller control={editForm.control} name="target" render={({ field }) => (
            <Field label={`Target (${currency})`} value={field.value} onChangeText={field.onChange} keyboardType="decimal-pad" />
          )} />
          {editForm.formState.errors.target?.message ? <Feedback message={editForm.formState.errors.target.message} /> : null}
          <Controller control={editForm.control} name="targetDate" render={({ field }) => (
            <Field label="Target date (optional, YYYY-MM-DD)" value={field.value} onChangeText={field.onChange} autoCapitalize="none" />
          )} />
          {editForm.formState.errors.targetDate?.message ? <Feedback message={editForm.formState.errors.targetDate.message} /> : null}
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <View style={{ flex: 1 }}><Button label="Save changes" loading={busy} onPress={saveGoal} /></View>
            <View style={{ flex: 1 }}><Button label="Cancel" variant="secondary" onPress={() => setEditing(false)} /></View>
          </View>
        </Card>
      ) : null}
      <AppText variant="title">Contribution history</AppText>
      <Card>
        {goal.contributions.length ? [...goal.contributions].sort((a, b) => b.dateIso.localeCompare(a.dateIso)).map((item) => (
          <View key={item.id} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border }}>
            <View style={{ flex: 1 }}>
              <AppText style={{ fontWeight: '700' }}>{item.memberName}</AppText>
              <AppText variant="muted">{item.dateIso}{item.note ? ` · ${item.note}` : ''}</AppText>
            </View>
            <AppText style={{ color: colors.income, fontWeight: '700' }}>+{money(item.amount, currency)}</AppText>
          </View>
        )) : <AppText variant="muted">No contributions yet.</AppText>}
      </Card>
      {isCreator ? <Button label="Delete goal" variant="danger" loading={busy} onPress={remove} /> : null}
    </Screen>
  );
}
