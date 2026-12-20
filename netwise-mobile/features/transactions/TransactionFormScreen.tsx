import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { zodResolver } from '@hookform/resolvers/zod';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Alert, Platform, Text } from 'react-native';
import { z } from 'zod';
import Decimal from 'decimal.js-light';

import { createTransaction, updateTransaction } from '@/api/endpoints';
import { useBootstrap } from '@/hooks/useBootstrap';
import { Button, Card, ChoiceChips, Field, Feedback, LoadingState, PageHeader, Screen, AppText } from '@/components/ui';
import { expenseCategories, incomeCategories } from '@/constants/categories';
import { useFinanceContext } from '@/hooks/useFinanceContext';
import { updateBootstrap } from '@/services/cache';
import { colors, spacing } from '@/theme/tokens';
import { usePreferencesStore } from '@/store/preferences';
import type { Transaction, TransactionKind } from '@/types/finance';
import { getCurrency, toIsoDate } from '@/utils/finance';

const schema = z.object({
  title: z.string().trim().min(1, 'Enter a transaction name.'),
  amount: z.string().regex(/^\d+(?:\.\d{1,2})?$/, 'Enter an amount with up to 2 decimal places.')
    .refine((value) => Number(value) > 0, 'Amount must be greater than zero.'),
  category: z.string().min(1, 'Choose a category.'),
  occurredOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a valid date.'),
  note: z.string(),
});

type FormValues = z.infer<typeof schema>;

function parseLocalDate(value: string): Date {
  const parsed = new Date(`${value}T12:00:00`);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
}

export function TransactionFormScreen() {
  const params = useLocalSearchParams<{ transactionId?: string; kind?: 'expense' | 'income' }>();
  const { data } = useBootstrap();
  const { household, space } = useFinanceContext();
  const setSelectedHouseholdId = usePreferencesStore((state) => state.setSelectedHouseholdId);
  const [kind, setKind] = useState<'expense' | 'income'>('expense');
  const [visibility, setVisibility] = useState<'personal' | 'shared'>('personal');
  const [showDate, setShowDate] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const transaction = data?.transactions.find((item) => item.id === params.transactionId);
  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      title: transaction?.title ?? '',
      amount: transaction ? String(transaction.amount) : '',
      category: transaction?.category ?? expenseCategories[0],
      occurredOn: transaction?.occurredOn ?? toIsoDate(),
      note: transaction?.note ?? '',
    },
  });
  useEffect(() => {
    if (!transaction) {
      setVisibility(space === 'household' && household ? 'shared' : 'personal');
      setKind(params.kind === 'income' ? 'income' : 'expense');
      return;
    }
    if (transaction.householdId) setSelectedHouseholdId(transaction.householdId);
    form.reset({
      title: transaction.title,
      amount: String(transaction.amount),
      category: transaction.category,
      occurredOn: transaction.occurredOn,
      note: transaction.note ?? '',
    });
    setVisibility(transaction.visibility);
    setKind(transaction.kind === 'income' ? 'income' : 'expense');
  }, [form.reset, household, params.kind, setSelectedHouseholdId, space, transaction]);

  const categoryOptions = useMemo(() => {
    if (!data) return kind === 'income' ? incomeCategories : expenseCategories;
    const categoryKind = transaction?.kind === 'income' ? 'income' : kind;
    const builtIn = categoryKind === 'income' ? incomeCategories : expenseCategories;
    const custom = data.customCategories.filter((item) => item.kind === categoryKind && !item.archived).map((item) => item.name);
    return [...new Set([...(transaction ? [transaction.category] : []), ...builtIn, ...custom])];
  }, [data, kind, transaction]);

  if (!data) return <LoadingState />;

  const dateChange = (event: DateTimePickerEvent, selected?: Date) => {
    if (Platform.OS === 'android') setShowDate(false);
    if (selected) form.setValue('occurredOn', toIsoDate(selected), { shouldValidate: true });
  };

  const submit = form.handleSubmit(async (values) => {
    setBusy(true);
    setMessage('');
    try {
      const txKind: TransactionKind = transaction?.kind ?? kind;
      const shared = visibility === 'shared' && Boolean(household);
      const draft: Omit<Transaction, 'id' | 'payerId' | 'payerName'> = {
        ...(transaction?.householdId ? { householdId: transaction.householdId } : {}),
        monthKey: values.occurredOn.slice(0, 7),
        occurredOn: values.occurredOn,
        title: values.title.trim(),
        category: values.category,
        kind: txKind,
        visibility: shared ? 'shared' : 'personal',
        amount: new Decimal(values.amount).toDecimalPlaces(2).toNumber(),
        ...(values.note.trim() ? { note: values.note.trim() } : {}),
        ...(transaction?.linkedGoalId ? { linkedGoalId: transaction.linkedGoalId } : {}),
        ...(transaction?.linkedContributionId ? { linkedContributionId: transaction.linkedContributionId } : {}),
        ...(shared && household ? { householdId: household.id } : {}),
      };
      const next = transaction
        ? await updateTransaction(transaction.id, draft)
        : (await createTransaction(draft)).bootstrap;
      updateBootstrap(next);
      Alert.alert(transaction ? 'Transaction updated' : 'Transaction added', 'Your changes are saved.');
      router.back();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not save this transaction.');
    } finally {
      setBusy(false);
    }
  });

  const selectedKind = transaction?.kind ?? kind;
  const selectedDate = form.watch('occurredOn');
  const currency = getCurrency(data, household, (transaction?.visibility ?? visibility) === 'shared' ? 'household' : 'personal');

  return (
    <Screen>
      <PageHeader title={transaction ? 'Edit transaction' : 'Add a transaction'} subtitle="Keep your family’s money story accurate." />
      {!transaction ? (
        <ChoiceChips value={kind} onChange={(value) => {
          const nextKind = value as 'expense' | 'income';
          setKind(nextKind);
          form.setValue('category', nextKind === 'income' ? incomeCategories[0] : expenseCategories[0]);
        }} options={[{ label: 'Expense', value: 'expense' }, { label: 'Income', value: 'income' }]} />
      ) : (
        <Card><AppText variant="label">Transaction type</AppText><AppText variant="title">{transaction.kind.replace('_', ' ')}</AppText></Card>
      )}
      <Card>
        <Controller control={form.control} name="title" render={({ field }) => (
          <Field label="Name" value={field.value} onChangeText={field.onChange} placeholder={selectedKind === 'income' ? 'e.g. Monthly salary' : 'e.g. Grocery shopping'} />
        )} />
        {form.formState.errors.title?.message ? <Feedback message={form.formState.errors.title.message} /> : null}
        <Controller control={form.control} name="amount" render={({ field }) => (
          <Field label={`Amount (${currency})`} value={field.value} onChangeText={field.onChange} placeholder="0.00" keyboardType="decimal-pad" />
        )} />
        {form.formState.errors.amount?.message ? <Feedback message={form.formState.errors.amount.message} /> : null}
        <Text style={{ color: colors.textMuted, fontWeight: '600' }}>Category</Text>
        <ChoiceChips
          value={form.watch('category')}
          onChange={(value) => form.setValue('category', value, { shouldValidate: true })}
          options={categoryOptions.map((item) => ({ label: item, value: item }))}
        />
        <Text style={{ color: colors.textMuted, fontWeight: '600', marginTop: spacing.sm }}>Date</Text>
        <Button label={selectedDate} variant="secondary" onPress={() => setShowDate(true)} />
        {showDate ? (
          <DateTimePicker
            value={parseLocalDate(selectedDate)}
            mode="date"
            display={Platform.OS === 'ios' ? 'inline' : 'default'}
            maximumDate={new Date()}
            onChange={dateChange}
          />
        ) : null}
        <Controller control={form.control} name="note" render={({ field }) => (
          <Field label="Note (optional)" value={field.value} onChangeText={field.onChange} placeholder="Add a little context" multiline />
        )} />
      </Card>
      <Card>
        <AppText variant="title">Who can see this?</AppText>
        <ChoiceChips
          value={visibility}
          onChange={(value) => setVisibility(value as 'personal' | 'shared')}
          options={[{ label: 'Just me', value: 'personal' }, ...(household ? [{ label: 'Family', value: 'shared' }] : [])]}
        />
        <AppText variant="muted">Paid by {data.user.firstName}. The existing API records transactions for the signed-in member.</AppText>
        {selectedKind === 'expense' ? <AppText variant="muted">Receipt uploads are not supported by the current API.</AppText> : null}
      </Card>
      {message ? <Feedback message={message} /> : null}
      <Button label={transaction ? 'Save changes' : 'Save transaction'} onPress={submit} loading={busy} />
    </Screen>
  );
}
