import Decimal from 'decimal.js-light';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, Text, View, useWindowDimensions } from 'react-native';

import { DashboardPeriodPicker } from '@/features/dashboard/DashboardPeriodPicker';
import { AppText, Button, Card, ChoiceChips, Feedback, Field, LoadingState, PageHeader, Screen } from '@/components/ui';
import { HouseholdPicker, ScopePicker } from '@/components/finance';
import { useFinanceContext } from '@/hooks/useFinanceContext';
import { colors, radius, spacing } from '@/theme/tokens';
import {
  calculateSavingsRate,
  filterTransactionsByPeriod,
  getCurrency,
  getScopeTransactions,
  isValidIsoDate,
  money,
  shiftDashboardPeriod,
  summarizeTransactions,
  toIsoDate,
  type DashboardPeriod,
} from '@/utils/finance';
import {
  BudgetTrackingChart,
  GoalProgressChart,
  StackedCategoryComparisonChart,
} from './ReportCharts';

type ComparisonPeriods = {
  type: DashboardPeriod['type'];
  first: DashboardPeriod;
  second: DashboardPeriod;
};

function periodLabel(period: DashboardPeriod): string {
  return period.type === 'year'
    ? period.value
    : new Date(`${period.value}-01T12:00:00`).toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
}

function asType(period: DashboardPeriod, type: DashboardPeriod['type']): DashboardPeriod {
  if (period.type === type) return period;
  return type === 'year'
    ? { type: 'year', value: period.value.slice(0, 4) }
    : { type: 'month', value: `${period.value}-01` };
}

function TogglePill({
  label,
  color,
  enabled,
  onPress,
}: {
  label: string;
  color: string;
  enabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: enabled }}
      onPress={onPress}
      style={{
        minHeight: 36,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        paddingHorizontal: spacing.md,
        borderRadius: radius.pill,
        borderWidth: 1,
        borderColor: enabled ? color : colors.border,
        backgroundColor: enabled ? `${color}18` : colors.surfaceMuted,
        opacity: enabled ? 1 : 0.6,
      }}
    >
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }} />
      <AppText style={{ color: enabled ? colors.text : colors.textMuted, fontWeight: '700', fontSize: 13 }}>
        {label} {enabled ? 'included' : 'excluded'}
      </AppText>
    </Pressable>
  );
}

export function ReportsScreen() {
  const { data, isPending, household, space } = useFinanceContext();
  const { width } = useWindowDimensions();
  const initialPeriod: DashboardPeriod = { type: 'month', value: toIsoDate().slice(0, 7) };
  const [period, setPeriod] = useState<DashboardPeriod>(initialPeriod);
  const [comparison, setComparison] = useState<ComparisonPeriods>(() => ({
    type: initialPeriod.type,
    first: shiftDashboardPeriod(initialPeriod, -1),
    second: initialPeriod,
  }));
  const [includeIncome, setIncludeIncome] = useState(true);
  const [includeExpenses, setIncludeExpenses] = useState(true);
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [showCustomRange, setShowCustomRange] = useState(false);

  useEffect(() => {
    setComparison({
      type: period.type,
      first: shiftDashboardPeriod(period, -1),
      second: period,
    });
  }, [period]);

  const allTransactions = useMemo(() => data
    ? getScopeTransactions(data, household, space)
    : [], [data, household, space]);

  if (isPending || !data) return <LoadingState />;

  const currency = getCurrency(data, household, space);
  const periodTransactions = filterTransactionsByPeriod(allTransactions, period);
  const customRangeValid = isValidIsoDate(customStart)
    && isValidIsoDate(customEnd)
    && customStart <= customEnd;
  const selectedTransactions = showCustomRange
    ? customRangeValid
      ? allTransactions.filter((transaction) => transaction.occurredOn >= customStart && transaction.occurredOn <= customEnd)
      : []
    : periodTransactions;
  const selectedTotals = summarizeTransactions(selectedTransactions);
  const savingsRate = calculateSavingsRate(selectedTotals.income, selectedTotals.expenses);
  const previousPeriod = shiftDashboardPeriod(period, -1);
  const previousTotals = summarizeTransactions(filterTransactionsByPeriod(allTransactions, previousPeriod));
  const previousSavingsRate = calculateSavingsRate(previousTotals.income, previousTotals.expenses);
  const savingsRateChange = !showCustomRange && savingsRate !== null && previousSavingsRate !== null
    ? new Decimal(savingsRate).minus(previousSavingsRate).toDecimalPlaces(1).toNumber()
    : null;
  const periodText = showCustomRange && customRangeValid
    ? `${customStart} – ${customEnd}`
    : period.type === 'month' ? periodLabel(period) : period.value;
  const goals = data.goals.filter((goal) => space === 'personal'
    ? goal.scope === 'personal' && goal.ownerId === data.user.id
    : goal.scope === 'household' && goal.householdId === household?.id);
  const budgets = data.budgetPlans.filter((budget) => space === 'personal'
    ? budget.scope === 'personal' && budget.ownerId === data.user.id
    : budget.scope === 'household' && budget.householdId === household?.id);
  const firstYear = Math.min(
    new Date().getFullYear() - 10,
    ...allTransactions.map((item) => Number(item.occurredOn.slice(0, 4))).filter(Number.isFinite),
  );
  const chartWidth = Math.max(
    230,
    Math.floor(width >= 760 ? (width - 48) / 2 - 32 : width - 64),
  );
  const compareFirstTransactions = filterTransactionsByPeriod(allTransactions, comparison.first);
  const compareSecondTransactions = filterTransactionsByPeriod(allTransactions, comparison.second);
  const firstTotals = summarizeTransactions(compareFirstTransactions);
  const secondTotals = summarizeTransactions(compareSecondTransactions);
  const effectiveFirstIncome = includeIncome ? firstTotals.income : 0;
  const effectiveFirstExpenses = includeExpenses ? firstTotals.expenses : 0;
  const effectiveSecondIncome = includeIncome ? secondTotals.income : 0;
  const effectiveSecondExpenses = includeExpenses ? secondTotals.expenses : 0;

  const updateComparisonPeriod = (side: 'first' | 'second', next: DashboardPeriod) => {
    setComparison((current) => {
      const type = next.type;
      if (type !== current.type) {
        return side === 'first'
          ? { type, first: next, second: shiftDashboardPeriod(next, 1) }
          : { type, first: shiftDashboardPeriod(next, -1), second: next };
      }
      const first = asType(current.first, type);
      const second = asType(current.second, type);
      return {
        type,
        first: side === 'first' ? next : first,
        second: side === 'second' ? next : second,
      };
    });
  };
  const updateComparisonType = (type: DashboardPeriod['type']) => {
    setComparison((current) => ({
      type,
      first: shiftDashboardPeriod(asType(current.second, type), -1),
      second: asType(current.second, type),
    }));
  };

  return (
    <Screen>
      {width >= 620 ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <PageHeader title="Reports" subtitle={`${space === 'personal' ? 'Personal' : 'Family'} trends, budgets, and comparisons · ${currency}`} />
          </View>
          <DashboardPeriodPicker period={period} onChange={setPeriod} firstYear={firstYear} />
        </View>
      ) : (
        <>
          <PageHeader title="Reports" subtitle={`${space === 'personal' ? 'Personal' : 'Family'} trends, budgets, and comparisons · ${currency}`} />
          <View style={{ alignSelf: 'flex-end' }}>
            <DashboardPeriodPicker period={period} onChange={setPeriod} firstYear={firstYear} />
          </View>
        </>
      )}
      <ScopePicker />
      <HouseholdPicker />

      <Card style={{ gap: spacing.md }}>
        <View style={{ gap: spacing.xs }}>
          <AppText variant="muted">Savings Rate · {periodText}</AppText>
          <Text style={{ color: colors.income, fontSize: 32, fontWeight: '800', letterSpacing: -0.5 }}>
            {savingsRate === null ? '—' : `${savingsRate.toFixed(1)}%`}
          </Text>
        </View>
        <AppText variant="muted">
          {savingsRate === null
            ? 'No income recorded in this period.'
            : showCustomRange
              ? `Custom date range · ${savingsRate.toFixed(1)}% of income remained after expenses.`
              : `As of ${toIsoDate()} · ${savingsRate.toFixed(1)}%${savingsRateChange === null ? ` · No income recorded for ${periodLabel(previousPeriod)}` : ` · ${savingsRateChange >= 0 ? '+' : ''}${savingsRateChange.toFixed(1)} points vs ${periodLabel(previousPeriod)}`}`}
        </AppText>
        <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
          <Button
            label={showCustomRange ? 'Use selected period' : 'Custom date range'}
            variant="ghost"
            onPress={() => setShowCustomRange((visible) => !visible)}
          />
        </View>
        {showCustomRange ? (
          <View style={{ gap: spacing.sm }}>
            <Field label="Start date (YYYY-MM-DD)" value={customStart} onChangeText={setCustomStart} placeholder="2026-01-01" autoCapitalize="none" />
            <Field label="End date (YYYY-MM-DD)" value={customEnd} onChangeText={setCustomEnd} placeholder="2026-01-31" autoCapitalize="none" />
            {customStart && !isValidIsoDate(customStart) ? <Feedback message="Enter a valid start date in YYYY-MM-DD format." /> : null}
            {customEnd && !isValidIsoDate(customEnd) ? <Feedback message="Enter a valid end date in YYYY-MM-DD format." /> : null}
            {customStart && customEnd && isValidIsoDate(customStart) && isValidIsoDate(customEnd) && customStart > customEnd ? <Feedback message="Start date must be on or before end date." /> : null}
            {(!customStart || !customEnd) ? <Feedback message="Enter both dates to calculate a custom range." kind="info" /> : null}
            {customRangeValid ? <Feedback message={`Showing reports for ${customStart} through ${customEnd}.`} kind="info" /> : null}
          </View>
        ) : null}
      </Card>

      <View style={{ flexDirection: width >= 760 ? 'row' : 'column', gap: spacing.lg }}>
        <Card style={{ flex: 1, minWidth: 0 }}>
          <AppText variant="title">Goal progress · {periodLabel(period)} ({period.type === 'month' ? 'daily' : 'monthly'})</AppText>
          <AppText variant="muted">Cumulative progress toward each goal’s target.</AppText>
          <GoalProgressChart goals={goals} period={period} width={chartWidth} />
        </Card>
        <Card style={{ flex: 1, minWidth: 0 }}>
          <AppText variant="title">Monthly Budget Tracking</AppText>
          {period.type === 'month' ? (
            <>
              <AppText variant="muted">Actual category spending vs budget limit · {periodLabel(period)}</AppText>
              <BudgetTrackingChart budgets={budgets} transactions={periodTransactions} width={chartWidth} currency={currency} />
            </>
          ) : (
            <AppText variant="muted">Budget limits are monthly and are not stored by year. Choose a month to compare actual spending against limits.</AppText>
          )}
        </Card>
      </View>

      <Card>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md }}>
          <View style={{ flex: 1 }}>
            <AppText variant="title">Period comparison</AppText>
            <AppText variant="muted">{periodLabel(comparison.first)} vs {periodLabel(comparison.second)}</AppText>
          </View>
          <ChoiceChips
            value={comparison.type}
            onChange={(value) => updateComparisonType(value as DashboardPeriod['type'])}
            options={[{ label: 'Month', value: 'month' }, { label: 'Year', value: 'year' }]}
          />
        </View>
        <View style={{ flexDirection: width >= 620 ? 'row' : 'column', gap: spacing.md }}>
          <View style={{ flex: 1, gap: spacing.xs }}>
            <AppText variant="muted">First {comparison.type}</AppText>
            <DashboardPeriodPicker
              period={comparison.first}
              onChange={(next) => updateComparisonPeriod('first', next)}
              firstYear={firstYear}
              showTypeControl={false}
            />
          </View>
          <View style={{ flex: 1, gap: spacing.xs }}>
            <AppText variant="muted">Second {comparison.type}</AppText>
            <DashboardPeriodPicker
              period={comparison.second}
              onChange={(next) => updateComparisonPeriod('second', next)}
              firstYear={firstYear}
              showTypeControl={false}
            />
          </View>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          <TogglePill label="Income" color={colors.income} enabled={includeIncome} onPress={() => setIncludeIncome((enabled) => !enabled)} />
          <TogglePill label="Expenses" color={colors.warning} enabled={includeExpenses} onPress={() => setIncludeExpenses((enabled) => !enabled)} />
        </View>
        <View style={{ flexDirection: width >= 620 ? 'row' : 'column', gap: spacing.md }}>
          <ComparisonSummaryCard
            period={comparison.first}
            income={effectiveFirstIncome}
            expenses={effectiveFirstExpenses}
            currency={currency}
          />
          <ComparisonSummaryCard
            period={comparison.second}
            income={effectiveSecondIncome}
            expenses={effectiveSecondExpenses}
            currency={currency}
          />
        </View>
      </Card>

      <View style={{ flexDirection: width >= 760 ? 'row' : 'column', gap: spacing.lg }}>
        {includeIncome ? (
          <Card style={{ flex: 1, minWidth: 0 }}>
            <StackedCategoryComparisonChart
              title="Income by category"
              kind="income"
              transactions={allTransactions}
              periods={[comparison.first, comparison.second]}
              width={chartWidth}
            />
          </Card>
        ) : null}
        {includeExpenses ? (
          <Card style={{ flex: 1, minWidth: 0 }}>
            <StackedCategoryComparisonChart
              title="Expenses by category"
              kind="expense"
              transactions={allTransactions}
              periods={[comparison.first, comparison.second]}
              width={chartWidth}
            />
          </Card>
        ) : null}
      </View>
      <AppText variant="muted">Reports are calculated from the transactions returned by the existing API; there is no separate report endpoint.</AppText>
    </Screen>
  );
}

function ComparisonSummaryCard({
  period,
  income,
  expenses,
  currency,
}: {
  period: DashboardPeriod;
  income: number;
  expenses: number;
  currency: string;
}) {
  const net = new Decimal(income).minus(expenses).toDecimalPlaces(2).toNumber();
  return (
    <View style={{ flex: 1, minWidth: 0, gap: spacing.sm, padding: spacing.md, backgroundColor: colors.surfaceMuted, borderRadius: radius.md }}>
      <AppText variant="title">{periodLabel(period)}</AppText>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: spacing.xs }}>
        <AppText variant="muted">Income</AppText>
        <AppText style={{ color: colors.income, fontWeight: '700' }}>{money(income, currency)}</AppText>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: spacing.xs }}>
        <AppText variant="muted">Expenses</AppText>
        <AppText style={{ color: colors.warning, fontWeight: '700' }}>{money(expenses, currency)}</AppText>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: spacing.xs }}>
        <AppText variant="muted">Net</AppText>
        <AppText style={{ color: net >= 0 ? colors.income : colors.expense, fontWeight: '700' }}>{money(net, currency)}</AppText>
      </View>
    </View>
  );
}
