import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Decimal from 'decimal.js-light';

import { AppText, Button, Card, EmptyState, LoadingState, PageHeader, Screen } from '@/components/ui';
import { HouseholdPicker, ProgressBar, ScopePicker, TransactionRow } from '@/components/finance';
import { useFinanceContext } from '@/hooks/useFinanceContext';
import { colors, spacing } from '@/theme/tokens';
import {
  aggregateExpenseCategories,
  filterTransactionsByPeriod,
  getCurrency,
  getScopeTransactions,
  money,
  summarizeTransactions,
  toIsoDate,
  type DashboardPeriod,
} from '@/utils/finance';
import { CategoryBreakdownListRow, ExpensePieChart, FinancialSummary } from './DashboardVisuals';
import { DashboardPeriodPicker } from './DashboardPeriodPicker';

export function DashboardScreen() {
  const { data, isPending, isError, error, refetch, household, space } = useFinanceContext();
  const [period, setPeriod] = useState<DashboardPeriod>(() => ({
    type: 'month',
    value: toIsoDate().slice(0, 7),
  }));

  if (isPending) return <LoadingState />;
  if (isError || !data) {
    return (
      <Screen>
        <PageHeader title="Family dashboard" />
        <EmptyState title="Couldn’t load your dashboard" detail={error instanceof Error ? error.message : 'Try again when your connection is back.'} action={<Button label="Try again" onPress={() => void refetch()} />} />
      </Screen>
    );
  }

  const allScoped = getScopeTransactions(data, household, space);
  const currency = getCurrency(data, household, space);
  const periodTransactions = filterTransactionsByPeriod(allScoped, period);
  const { income, expenses, net } = summarizeTransactions(periodTransactions);
  const periodLabel = period.type === 'month'
    ? new Date(`${period.value}-01T12:00:00`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
    : period.value;
  const goals = data.goals.filter((goal) => space === 'personal'
    ? goal.scope === 'personal' && goal.ownerId === data.user.id
    : goal.scope === 'household' && goal.householdId === household?.id);
  const budgets = data.budgetPlans.filter((budget) => space === 'personal'
    ? budget.scope === 'personal' && budget.ownerId === data.user.id
    : budget.scope === 'household' && budget.householdId === household?.id);
  const spentByCategory = new Map<string, number>();
  for (const tx of periodTransactions.filter((item) => item.kind === 'expense')) {
    spentByCategory.set(
      tx.category,
      new Decimal(spentByCategory.get(tx.category) ?? 0).plus(tx.amount).toDecimalPlaces(2).toNumber(),
    );
  }
  const recent = [...periodTransactions].sort((a, b) => b.occurredOn.localeCompare(a.occurredOn)).slice(0, 5);
  const hasWidget = (id: string) => data.overviewWidgets.find((widget) => widget.id === id)?.enabled ?? true;
  const categorySpending = aggregateExpenseCategories(periodTransactions);
  const totalCategorySpend = categorySpending.reduce((sum, item) => new Decimal(sum).plus(item.amount).toNumber(), 0);
  const transactionYears = allScoped.map((transaction) => Number(transaction.occurredOn.slice(0, 4))).filter(Number.isFinite);
  const currentYear = new Date().getFullYear();
  const firstYear = Math.min(currentYear - 10, ...transactionYears);

  return (
    <Screen>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <AppText variant="muted">Good morning, {data.user.firstName}</AppText>
          <Text style={{ color: colors.text, fontSize: 26, fontWeight: '800' }}>Your money, in sync.</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open settings"
          onPress={() => router.push('/settings')}
          style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceRaised, borderWidth: 1, borderColor: colors.border }}
        >
          <Text style={{ color: colors.lime, fontWeight: '800' }}>{data.user.initials}</Text>
        </Pressable>
      </View>
      <View style={{ gap: spacing.sm }}>
        <AppText variant="muted">
          {space === 'household' ? 'Family financial snapshot' : 'Private financial snapshot'} · {periodLabel}
        </AppText>
        <DashboardPeriodPicker period={period} onChange={setPeriod} firstYear={firstYear} />
      </View>
      <ScopePicker />
      <HouseholdPicker />
      {space === 'household' && !household ? (
        <EmptyState title="Create your household" detail="Start a shared space to plan and save together." action={<Button label="Create household" onPress={() => router.push('/create-household')} />} />
      ) : null}
      {hasWidget('summary') ? (
        <FinancialSummary
          income={income}
          expenses={expenses}
          balance={net}
          currency={currency}
          periodLabel={periodLabel}
        />
      ) : null}
      {hasWidget('expense_pie') ? (
        <>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm }}>
            <View style={{ flex: 1 }}>
              <AppText variant="title">Category breakdown</AppText>
              <AppText variant="muted">{periodLabel} · expenses by category</AppText>
            </View>
            <Button label="Report" variant="ghost" onPress={() => router.navigate('/(tabs)/reports')} />
          </View>
          <Card style={{ gap: 0 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingBottom: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border }}>
              <AppText variant="muted">Total expenses</AppText>
              <AppText style={{ fontWeight: '800' }}>{money(totalCategorySpend, currency)}</AppText>
            </View>
            {categorySpending.length ? (
              <>
                <ExpensePieChart categories={categorySpending} />
                {categorySpending.map((item) => (
                  <CategoryBreakdownListRow
                    key={item.category}
                    category={item.category}
                    amount={item.amount}
                    percentage={item.percentage}
                    currency={currency}
                  />
                ))}
              </>
            ) : (
              <AppText variant="muted" style={{ paddingVertical: spacing.lg }}>
                No expenses recorded for {periodLabel}.
              </AppText>
            )}
          </Card>
        </>
      ) : null}
      {hasWidget('recent_tx') ? (
        <>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: spacing.sm }}>
            <View>
              <AppText variant="title">Recent transactions</AppText>
              <AppText variant="muted">{periodLabel}</AppText>
            </View>
            <Button label="See all" variant="ghost" onPress={() => router.push('/transactions')} />
          </View>
          <Card>
            {recent.length ? recent.map((tx) => <TransactionRow key={tx.id} transaction={tx} currency={currency} />) : <AppText variant="muted">No transactions recorded for {periodLabel}.</AppText>}
          </Card>
        </>
      ) : null}
      {hasWidget('budget_preview') ? (
        <>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: spacing.sm }}>
            <View>
              <AppText variant="title">Budget check-in</AppText>
              <AppText variant="muted">Monthly category limits</AppText>
            </View>
            <Button label="Manage" variant="ghost" onPress={() => router.push('/budgets')} />
          </View>
          <Card>
            {period.type === 'year' ? (
              <AppText variant="muted">Budget limits are monthly. Choose a month to compare spending with your limits.</AppText>
            ) : budgets.length ? budgets.slice(0, 3).map((budget) => {
              const spent = spentByCategory.get(budget.category) ?? 0;
              const remaining = Math.max(0, new Decimal(budget.limitAmount).minus(spent).toNumber());
              return (
                <View key={budget.id} style={{ gap: spacing.sm }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <AppText style={{ fontWeight: '700' }}>{budget.category}</AppText>
                    <AppText variant="muted">{money(remaining, currency)} left</AppText>
                  </View>
                  <ProgressBar progress={budget.limitAmount > 0 ? spent / budget.limitAmount * 100 : 0} />
                  <AppText variant="muted">{money(spent, currency)} of {money(budget.limitAmount, currency)}</AppText>
                </View>
              );
            }) : <AppText variant="muted">No category budgets in this space yet.</AppText>}
          </Card>
        </>
      ) : null}
      {hasWidget('goal_preview') ? (
        goals.length ? (
          <View style={{ gap: spacing.md }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <AppText variant="title">Savings goals</AppText>
              <Button label="View all" variant="ghost" onPress={() => router.navigate('/(tabs)/goals')} />
            </View>
            {goals.slice(0, 2).map((goal) => {
              const progress = goal.contributions.reduce((sum, item) => sum.plus(item.amount), new Decimal(0)).toNumber();
              return (
                <Card key={goal.id}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <AppText style={{ fontWeight: '700' }}>{goal.title}</AppText>
                    <AppText variant="muted">{Math.min(100, Math.round(goal.targetAmount > 0 ? new Decimal(progress).div(goal.targetAmount).times(100).toNumber() : 0))}%</AppText>
                  </View>
                  <ProgressBar progress={goal.targetAmount > 0 ? progress / goal.targetAmount * 100 : 0} />
                  <AppText variant="muted">{money(progress, currency)} of {money(goal.targetAmount, currency)}</AppText>
                </Card>
              );
            })}
          </View>
        ) : (
          <Card>
            <AppText variant="title">Make a plan together</AppText>
            <AppText variant="muted">Create a savings goal and watch progress build over time.</AppText>
            <Button label="Explore goals" variant="secondary" onPress={() => router.navigate('/(tabs)/goals')} />
          </Card>
        )
      ) : null}
    </Screen>
  );
}
