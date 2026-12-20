import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import Decimal from 'decimal.js-light';

import { Button, Card, EmptyState, LoadingState, PageHeader, Screen, AppText } from '@/components/ui';
import { HouseholdPicker, MetricCard, ProgressBar, ScopePicker, TransactionRow } from '@/components/finance';
import { useFinanceContext } from '@/hooks/useFinanceContext';
import { colors, spacing } from '@/theme/tokens';
import { getCurrency, getScopeTransactions, money, sumGoalContributions, summarizeTransactions, toIsoDate } from '@/utils/finance';

export function DashboardScreen() {
  const { data, isPending, isError, error, refetch, household, space } = useFinanceContext();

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
  const monthKey = toIsoDate().slice(0, 7);
  const currentMonthTransactions = allScoped.filter((item) => item.monthKey === monthKey);
  const { income, expenses } = summarizeTransactions(currentMonthTransactions);
  const today = new Date();
  const previousMonthDate = new Date(today.getFullYear(), today.getMonth() - 1, 1);
  const previousMonthKey = toIsoDate(previousMonthDate).slice(0, 7);
  const previousMonthThroughDay = Math.min(
    today.getDate(),
    new Date(previousMonthDate.getFullYear(), previousMonthDate.getMonth() + 1, 0).getDate(),
  );
  const previousMonthToDate = allScoped.filter((item) =>
    item.monthKey === previousMonthKey && Number(item.occurredOn.slice(8, 10)) <= previousMonthThroughDay,
  );
  const previousNet = summarizeTransactions(previousMonthToDate).net;
  const goals = data.goals.filter((goal) => space === 'personal'
    ? goal.scope === 'personal' && goal.ownerId === data.user.id
    : goal.scope === 'household' && goal.householdId === household?.id);
  const budgets = data.budgetPlans.filter((budget) => space === 'personal'
    ? budget.scope === 'personal' && budget.ownerId === data.user.id
    : budget.scope === 'household' && budget.householdId === household?.id);
  const spentByCategory = new Map<string, number>();
  for (const tx of currentMonthTransactions.filter((item) => item.kind === 'expense')) {
    spentByCategory.set(
      tx.category,
      new Decimal(spentByCategory.get(tx.category) ?? 0).plus(tx.amount).toDecimalPlaces(2).toNumber(),
    );
  }
  const recent = [...allScoped].sort((a, b) => b.occurredOn.localeCompare(a.occurredOn)).slice(0, 5);
  const saved = sumGoalContributions(data, household, space);
  const net = summarizeTransactions(currentMonthTransactions).net;
  const hasWidget = (id: string) => data.overviewWidgets.find((widget) => widget.id === id)?.enabled ?? true;
  const categorySpending = [...currentMonthTransactions.filter((tx) => tx.kind === 'expense').reduce((result, tx) => {
    result.set(tx.category, new Decimal(result.get(tx.category) ?? 0).plus(tx.amount));
    return result;
  }, new Map<string, Decimal>()).entries()]
    .map(([category, amount]) => ({ category, amount: amount.toNumber() }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 4);
  const totalCategorySpend = categorySpending.reduce((sum, item) => new Decimal(sum).plus(item.amount).toNumber(), 0);

  return (
    <Screen>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <View>
          <AppText variant="muted">Good morning, {data.user.firstName}</AppText>
          <Text style={{ color: colors.text, fontSize: 26, fontWeight: '800' }}>Your money, in sync.</Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open settings"
          onPress={() => router.push('/settings')}
          style={{ width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surfaceRaised, borderWidth: 1, borderColor: colors.border }}
        >
          <Text style={{ color: colors.lime, fontWeight: '800' }}>{data.user.initials}</Text>
        </Pressable>
      </View>
      <ScopePicker />
      <HouseholdPicker />
      {space === 'household' && !household ? (
        <EmptyState title="Create your household" detail="Start a shared space to plan and save together." action={<Button label="Create household" onPress={() => router.push('/create-household')} />} />
      ) : null}
      {hasWidget('summary') ? <Card style={{ backgroundColor: colors.lime, borderColor: colors.lime, paddingVertical: spacing.xl }}>
        <AppText variant="muted" style={{ color: colors.forest }}>{space === 'household' ? household?.name ?? 'Family' : 'Your personal space'} · this month</AppText>
        <Text style={{ color: colors.forest, fontSize: 36, fontWeight: '800', letterSpacing: -1 }}>{money(net, currency)}</Text>
        <AppText variant="body" style={{ color: colors.forestSoft, fontWeight: '700' }}>Net cash flow · income less expenses</AppText>
        <AppText variant="muted" style={{ color: colors.forestSoft }}>
          {`Compared with the same period last month · ${new Decimal(net).minus(previousNet).gte(0) ? '+' : ''}${money(new Decimal(net).minus(previousNet).toNumber(), currency)}`}
        </AppText>
      </Card> : null}
      <View style={{ flexDirection: 'row', gap: spacing.md }}>
        <Button
          label="Add expense"
          variant="secondary"
          onPress={() => router.push('/transaction-form?kind=expense')}
        />
        <Button
          label="Add income"
          variant="secondary"
          onPress={() => router.push('/transaction-form?kind=income')}
        />
      </View>
      {hasWidget('summary') ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md }}>
        <MetricCard label="Income" value={money(income, currency)} tone="positive" />
        <MetricCard label="Expenses" value={money(expenses, currency)} tone="negative" />
        <MetricCard label="Saved in goals" value={money(saved, currency)} />
        <MetricCard label="Active goals" value={String(goals.length)} />
      </View> : null}
      {hasWidget('expense_pie') ? (
        <>
          <AppText variant="title">Spending by category</AppText>
          <Card>
            {categorySpending.length ? categorySpending.map((item) => (
              <View key={item.category} style={{ gap: spacing.xs }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <AppText style={{ fontWeight: '700' }}>{item.category}</AppText>
                  <AppText variant="muted">{money(item.amount, currency)}</AppText>
                </View>
                <ProgressBar progress={totalCategorySpend ? item.amount / totalCategorySpend * 100 : 0} />
              </View>
            )) : <AppText variant="muted">Your category totals will appear after you add expenses.</AppText>}
          </Card>
        </>
      ) : null}
      {hasWidget('recent_tx') ? <>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: spacing.sm }}>
        <AppText variant="title">Recent transactions</AppText>
        <Button label="See all" variant="ghost" onPress={() => router.push('/transactions')} />
      </View>
      <Card>
        {recent.length ? recent.map((tx) => <TransactionRow key={tx.id} transaction={tx} currency={currency} />) : <AppText variant="muted">Your transactions will appear here after you add one.</AppText>}
        <Button label="Add transaction" onPress={() => router.push('/transaction-form')} />
      </Card>
      </> : null}
      {hasWidget('budget_preview') ? <>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: spacing.sm }}>
        <AppText variant="title">Budget check-in</AppText>
        <Button label="Manage" variant="ghost" onPress={() => router.push('/budgets')} />
      </View>
      <Card>
        {budgets.length ? budgets.slice(0, 3).map((budget) => {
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
      </> : null}
      {hasWidget('goal_preview') && goals.length ? (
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
                <Button label="Goal details" variant="secondary" onPress={() => router.push(`/goal/${encodeURIComponent(goal.id)}`)} />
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
      )}
    </Screen>
  );
}
