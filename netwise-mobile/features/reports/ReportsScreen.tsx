import Decimal from 'decimal.js-light';
import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';

import { HouseholdPicker, ProgressBar, ScopePicker } from '@/components/finance';
import { AppText, Button, Card, Field, Feedback, LoadingState, PageHeader, Screen } from '@/components/ui';
import { useFinanceContext } from '@/hooks/useFinanceContext';
import { colors, spacing } from '@/theme/tokens';
import type { Transaction } from '@/types/finance';
import { getCurrency, isValidIsoDate, money, sumMoney, toIsoDate } from '@/utils/finance';

function monthKeys(count: number): string[] {
  const today = new Date();
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(today.getFullYear(), today.getMonth() - (count - index - 1), 1);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
  });
}

function sumKind(transactions: Transaction[], kind: Transaction['kind']): number {
  return transactions
    .filter((tx) => tx.kind === kind)
    .reduce((sum, tx) => sum.plus(tx.amount), new Decimal(0))
    .toDecimalPlaces(2)
    .toNumber();
}

export function ReportsScreen() {
  const { data, isPending, household, space } = useFinanceContext();
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [showCustom, setShowCustom] = useState(false);

  const transactions = useMemo(() => {
    if (!data) return [];
    return data.transactions.filter((tx) => {
      if (space === 'personal') return tx.payerId === data.user.id && tx.visibility === 'personal';
      return Boolean(household && tx.householdId === household.id && tx.visibility === 'shared');
    });
  }, [data, household, space]);

  if (isPending || !data) return <LoadingState />;

  const currency = getCurrency(data, household, space);
  const months = monthKeys(6);
  const validCustomRange = isValidIsoDate(customStart)
    && isValidIsoDate(customEnd)
    && customStart <= customEnd;
  const monthly = months.map((month) => {
    const items = transactions.filter((tx) => tx.monthKey === month);
    return { month, income: sumKind(items, 'income'), expenses: sumKind(items, 'expense'), savings: sumKind(items, 'goal_contribution') };
  });
  const currentMonth = toIsoDate().slice(0, 7);
  const selectedTransactions = showCustom
    ? validCustomRange
      ? transactions.filter((tx) => tx.occurredOn >= customStart && tx.occurredOn <= customEnd)
      : []
    : transactions.filter((tx) => tx.monthKey === currentMonth);
  const categories = [...selectedTransactions.filter((tx) => tx.kind === 'expense').reduce((map, tx) => {
    map.set(tx.category, (map.get(tx.category) ?? new Decimal(0)).plus(tx.amount));
    return map;
  }, new Map<string, Decimal>()).entries()]
    .map(([category, amount]) => ({ category, amount: amount.toDecimalPlaces(2).toNumber() }))
    .sort((a, b) => b.amount - a.amount);
  const categoryTotal = sumMoney(categories.map((item) => item.amount));
  const maxFlow = Math.max(1, ...monthly.flatMap((item) => [item.income, item.expenses]));

  return (
    <Screen>
      <PageHeader title="Your reports" subtitle="Understand your family’s cash flow and savings trends." />
      <ScopePicker />
      <HouseholdPicker />
      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <AppText variant="title">{showCustom ? 'Custom period' : 'This month'}</AppText>
          <Button label={showCustom ? 'Monthly' : 'Choose dates'} variant="ghost" onPress={() => setShowCustom(!showCustom)} />
        </View>
        {showCustom ? (
          <>
            <Field label="Start date (YYYY-MM-DD)" value={customStart} onChangeText={setCustomStart} placeholder="2026-01-01" autoCapitalize="none" />
            <Field label="End date (YYYY-MM-DD)" value={customEnd} onChangeText={setCustomEnd} placeholder="2026-01-31" autoCapitalize="none" />
            {customStart && !isValidIsoDate(customStart) ? <Feedback message="Enter a valid start date in YYYY-MM-DD format." /> : null}
            {customEnd && !isValidIsoDate(customEnd) ? <Feedback message="Enter a valid end date in YYYY-MM-DD format." /> : null}
            {customStart && customEnd && isValidIsoDate(customStart) && isValidIsoDate(customEnd) && customStart > customEnd ? <Feedback message="Start date must be on or before end date." /> : null}
            {(!customStart || !customEnd) ? <Feedback message="Enter both dates to calculate a custom range." kind="info" /> : null}
          </>
        ) : null}
        <View style={{ flexDirection: 'row', gap: spacing.md }}>
          <View style={{ flex: 1 }}>
            <AppText variant="muted">Income</AppText>
            <Text style={{ color: colors.income, fontSize: 19, fontWeight: '700' }}>{money(sumKind(selectedTransactions, 'income'), currency)}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <AppText variant="muted">Expenses</AppText>
            <Text style={{ color: colors.expense, fontSize: 19, fontWeight: '700' }}>{money(sumKind(selectedTransactions, 'expense'), currency)}</Text>
          </View>
        </View>
        <AppText variant="muted">Savings contributions are shown separately and are not counted as income.</AppText>
        <Text style={{ color: colors.lime, fontWeight: '700' }}>Goal contributions · {money(sumKind(selectedTransactions, 'goal_contribution'), currency)}</Text>
      </Card>
      <AppText variant="title">Monthly trend</AppText>
      <Card>
        <View style={{ flexDirection: 'row', gap: spacing.lg }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.lime }} />
            <AppText variant="muted">Income</AppText>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.expense }} />
            <AppText variant="muted">Expenses</AppText>
          </View>
        </View>
        <View style={{ height: 148, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: spacing.xs, paddingTop: spacing.md }}>
          {monthly.map((item) => {
            const incomeHeight = item.income > 0 ? Math.max(4, item.income / maxFlow * 104) : 2;
            const expenseHeight = item.expenses > 0 ? Math.max(4, item.expenses / maxFlow * 104) : 2;
            const monthLabel = new Date(`${item.month}-01T12:00:00`).toLocaleDateString(undefined, { month: 'short' });
            return (
              <View key={item.month} style={{ flex: 1, height: '100%', alignItems: 'center', justifyContent: 'flex-end', gap: spacing.xs }}>
                <View style={{ height: 108, flexDirection: 'row', alignItems: 'flex-end', gap: 3 }}>
                  <View style={{ width: 9, height: incomeHeight, borderRadius: 5, backgroundColor: colors.lime }} />
                  <View style={{ width: 9, height: expenseHeight, borderRadius: 5, backgroundColor: colors.expense }} />
                </View>
                <AppText variant="muted" style={{ fontSize: 11 }}>{monthLabel}</AppText>
              </View>
            );
          })}
        </View>
        <View style={{ borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.md, gap: spacing.sm }}>
          {monthly.map((item) => (
            <View key={`${item.month}-summary`} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <AppText variant="muted">{item.month}</AppText>
              <AppText style={{ fontWeight: '700' }}>Net {money(new Decimal(item.income).minus(item.expenses).toNumber(), currency)}</AppText>
              <AppText variant="muted">Saved {money(item.savings, currency)}</AppText>
            </View>
          ))}
        </View>
      </Card>
      <AppText variant="title">Expense categories</AppText>
      <Card>
        {categories.length ? categories.map((item) => (
          <View key={item.category} style={{ gap: spacing.xs }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <AppText style={{ fontWeight: '700' }}>{item.category}</AppText>
              <AppText>{money(item.amount, currency)}</AppText>
            </View>
            <ProgressBar progress={categoryTotal > 0 ? item.amount / categoryTotal * 100 : 0} />
          </View>
        )) : <AppText variant="muted">No expenses in the selected period.</AppText>}
      </Card>
      <AppText variant="muted">Reports are calculated from the transactions returned by the existing API; there is no separate report endpoint.</AppText>
    </Screen>
  );
}
