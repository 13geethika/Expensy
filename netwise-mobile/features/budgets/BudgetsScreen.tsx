import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Alert, Text, View } from 'react-native';
import { z } from 'zod';
import Decimal from 'decimal.js-light';

import { createBudget, deleteBudget, updateBudget } from '@/api/endpoints';
import { Button, Card, ChoiceChips, Feedback, Field, LoadingState, PageHeader, Screen, AppText } from '@/components/ui';
import { HouseholdPicker, ProgressBar, ScopePicker } from '@/components/finance';
import { expenseCategories } from '@/constants/categories';
import { useFinanceContext } from '@/hooks/useFinanceContext';
import { updateBootstrap } from '@/services/cache';
import { colors, spacing } from '@/theme/tokens';
import type { BudgetPlan } from '@/types/finance';
import { getCurrency, money, toIsoDate } from '@/utils/finance';

const schema = z.object({
  category: z.string().min(1, 'Choose a category.'),
  limit: z.string().regex(/^\d+(?:\.\d{1,2})?$/, 'Enter a positive limit with up to 2 decimals.')
    .refine((value) => Number(value) > 0, 'Budget limit must be greater than zero.'),
});

export function BudgetsScreen() {
  const { data, isPending, household, space } = useFinanceContext();
  const [editing, setEditing] = useState<BudgetPlan | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { category: expenseCategories[0], limit: '' },
  });

  if (isPending || !data) return <LoadingState />;

  const plans = data.budgetPlans.filter((item) => space === 'personal'
    ? item.scope === 'personal' && item.ownerId === data.user.id
    : item.scope === 'household' && item.householdId === household?.id);
  const monthKey = toIsoDate(selectedMonth).slice(0, 7);
  const currentMonthKey = toIsoDate().slice(0, 7);
  const currency = getCurrency(data, household, space);
  const relevantTransactions = data.transactions.filter((tx) => tx.monthKey === monthKey && tx.kind === 'expense' && (
    space === 'personal'
      ? tx.visibility === 'personal' && tx.payerId === data.user.id
      : tx.visibility === 'shared' && tx.householdId === household?.id
  ));
  const spentFor = (category: string) => relevantTransactions
    .filter((tx) => tx.category === category)
    .reduce((sum, tx) => sum.plus(tx.amount), new Decimal(0))
    .toDecimalPlaces(2)
    .toNumber();

  const startAdd = () => {
    setEditing(null);
    form.reset({ category: expenseCategories[0], limit: '' });
    setShowForm(true);
    setMessage('');
  };
  const startEdit = (budget: BudgetPlan) => {
    setEditing(budget);
    form.reset({ category: budget.category, limit: String(budget.limitAmount) });
    setShowForm(true);
    setMessage('');
  };
  const submit = form.handleSubmit(async (values) => {
    setBusy(true);
    setMessage('');
    try {
      const input = {
        category: values.category,
        limitAmount: new Decimal(values.limit).toDecimalPlaces(2).toNumber(),
        alertThresholds: [80, 90, 100],
        scope: space,
        ...(space === 'household' && household ? { householdId: household.id } : {}),
        monthKey,
      };
      const next = editing
        ? await updateBudget(editing.id, input)
        : await createBudget(input);
      updateBootstrap(next);
      setShowForm(false);
      form.reset({ category: expenseCategories[0], limit: '' });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not save this budget.');
    } finally {
      setBusy(false);
    }
  });
  const remove = (budget: BudgetPlan) => Alert.alert('Delete budget?', `${budget.category} will be removed from this space.`, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: () => {
      setBusy(true);
      void deleteBudget(budget.id).then(updateBootstrap).catch((error: unknown) => setMessage(error instanceof Error ? error.message : 'Could not delete budget.')).finally(() => setBusy(false));
    } },
  ]);
  const customCategories = data.customCategories.filter((item) => item.kind === 'expense' && !item.archived).map((item) => item.name);
  const categoryChoices = [...new Set([...(editing ? [editing.category] : []), ...expenseCategories, ...customCategories])];

  return (
    <Screen>
      <PageHeader title="Budgets" subtitle="Set category limits and keep an eye on spending this month." />
      <ScopePicker />
      <HouseholdPicker />
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Button label="‹" variant="secondary" onPress={() => setSelectedMonth((month) => new Date(month.getFullYear(), month.getMonth() - 1, 1))} />
          <AppText variant="title">{selectedMonth.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</AppText>
          <Button label="›" variant="secondary" disabled={monthKey >= currentMonthKey} onPress={() => setSelectedMonth((month) => new Date(month.getFullYear(), month.getMonth() + 1, 1))} />
        </View>
        <AppText variant="muted">The API stores category limits without a month; this selector changes the spending period only.</AppText>
      </Card>
      {message ? <Feedback message={message} /> : null}
      {!showForm ? <Button label="Create category budget" onPress={startAdd} /> : null}
      {showForm ? (
        <Card>
          <AppText variant="title">{editing ? 'Edit budget' : 'New budget'}</AppText>
          <Text style={{ color: colors.textMuted }}>Budgets apply to this space. The current API stores category limits without a separate month value.</Text>
          <Text style={{ color: colors.textMuted, fontWeight: '600' }}>Category</Text>
          <ChoiceChips value={form.watch('category')} onChange={(value) => form.setValue('category', value, { shouldValidate: true })} options={categoryChoices.map((item) => ({ label: item, value: item }))} />
          {form.formState.errors.category?.message ? <Feedback message={form.formState.errors.category.message} /> : null}
          <Controller control={form.control} name="limit" render={({ field }) => (
            <Field label={`Monthly limit (${currency})`} value={field.value} onChangeText={field.onChange} placeholder="0.00" keyboardType="decimal-pad" />
          )} />
          {form.formState.errors.limit?.message ? <Feedback message={form.formState.errors.limit.message} /> : null}
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <View style={{ flex: 1 }}><Button label={editing ? 'Save changes' : 'Create budget'} loading={busy} onPress={submit} /></View>
            <View style={{ flex: 1 }}><Button label="Cancel" variant="secondary" onPress={() => setShowForm(false)} /></View>
          </View>
        </Card>
      ) : null}
      {plans.length ? plans.map((budget) => {
        const spent = spentFor(budget.category);
        const remaining = Math.max(0, new Decimal(budget.limitAmount).minus(spent).toNumber());
        const percent = budget.limitAmount > 0 ? new Decimal(spent).div(budget.limitAmount).times(100).toNumber() : 0;
        const tone = percent >= 100 ? colors.expense : percent >= 80 ? colors.warning : colors.emerald;
        return (
          <Card key={budget.id}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <AppText variant="title">{budget.category}</AppText>
              <Text style={{ color: tone, fontWeight: '800' }}>{Math.round(percent)}%</Text>
            </View>
            <ProgressBar progress={percent} />
            <AppText>{money(spent, currency)} spent of {money(budget.limitAmount, currency)}</AppText>
            <AppText variant="muted">{remaining > 0 ? `${money(remaining, currency)} remaining` : `${money(Math.abs(new Decimal(budget.limitAmount).minus(spent).toNumber()), currency)} over budget`}</AppText>
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              <View style={{ flex: 1 }}><Button label="Edit" variant="secondary" onPress={() => startEdit(budget)} /></View>
              <View style={{ flex: 1 }}><Button label="Delete" variant="ghost" loading={busy} onPress={() => remove(budget)} /></View>
            </View>
          </Card>
        );
      }) : <Card><AppText variant="title">No budgets yet</AppText><AppText variant="muted">Create a category budget to see your spending progress.</AppText></Card>}
    </Screen>
  );
}
