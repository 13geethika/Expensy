import Decimal from 'decimal.js-light';
import { Fragment } from 'react';
import { useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Line, Path, Rect, Text as SvgText } from 'react-native-svg';

import { AppText } from '@/components/ui';
import { colors, spacing } from '@/theme/tokens';
import type { BudgetPlan, SavingsGoal, Transaction } from '@/types/finance';
import {
  aggregateTransactionCategories,
  filterTransactionsByPeriod,
  money,
  type DashboardPeriod,
} from '@/utils/finance';
import { categoryPresentation } from '@/features/dashboard/DashboardVisuals';

export function GoalProgressChart({
  goals,
  period,
  width,
}: {
  goals: SavingsGoal[];
  period: DashboardPeriod;
  width: number;
}) {
  const samples = period.type === 'month'
    ? new Date(Number(period.value.slice(0, 4)), Number(period.value.slice(5, 7)), 0).getDate()
    : 12;
  const height = 188;
  const left = 34;
  const right = 8;
  const top = 12;
  const bottom = 28;
  const plotWidth = Math.max(1, width - left - right);
  const plotHeight = height - top - bottom;
  const dates = Array.from({ length: samples }, (_, index) => {
    if (period.type === 'month') return `${period.value}-${String(index + 1).padStart(2, '0')}`;
    const month = index + 1;
    const lastDay = new Date(Number(period.value), month, 0).getDate();
    return `${period.value}-${String(month).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
  });

  return (
    <View style={{ gap: spacing.md }}>
      <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        {[0, 25, 50, 75, 100].map((tick) => {
          const y = top + plotHeight * (1 - tick / 100);
          return (
            <Fragment key={`goal-tick-${tick}`}>
              <Line x1={left} y1={y} x2={width - right} y2={y} stroke={colors.border} strokeDasharray="3 4" />
              <SvgText x={left - 6} y={y + 4} fill={colors.textMuted} fontSize="10" textAnchor="end">{tick}%</SvgText>
            </Fragment>
          );
        })}
        {goals.map((goal) => {
          const color = categoryPresentation(goal.title).color;
          const d = dates.map((date, index) => {
            const saved = goal.contributions
              .filter((item) => item.dateIso <= date)
              .reduce((sum, item) => sum.plus(item.amount), new Decimal(0));
            const percentage = goal.targetAmount > 0
              ? Math.min(100, saved.div(goal.targetAmount).times(100).toNumber())
              : 0;
            const x = left + (samples < 2 ? plotWidth / 2 : index / (samples - 1) * plotWidth);
            const y = top + plotHeight * (1 - percentage / 100);
            return `${index === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
          }).join(' ');
          return <Path key={goal.id} d={d} fill="none" stroke={color} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />;
        })}
        {[0, Math.floor((samples - 1) / 2), samples - 1].map((index) => {
          const label = period.type === 'month'
            ? String(index + 1)
            : new Date(Number(period.value), index, 1).toLocaleDateString(undefined, { month: 'short' });
          const x = left + (samples < 2 ? plotWidth / 2 : index / (samples - 1) * plotWidth);
          return <SvgText key={`goal-date-${index}`} x={x} y={height - 6} fill={colors.textMuted} fontSize="10" textAnchor="middle">{label}</SvgText>;
        })}
      </Svg>
      {goals.length ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md, justifyContent: 'center' }}>
          {goals.map((goal) => (
            <View key={goal.id} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: categoryPresentation(goal.title).color }} />
              <AppText variant="muted">{goal.title}</AppText>
            </View>
          ))}
        </View>
      ) : <AppText variant="muted">Create a goal to see its progress trend.</AppText>}
      <AppText variant="muted">
        Cumulative progress toward each goal target · {period.type === 'month' ? 'daily' : 'monthly'}
      </AppText>
    </View>
  );
}

export function BudgetTrackingChart({
  budgets,
  transactions,
  width,
  currency,
}: {
  budgets: BudgetPlan[];
  transactions: Transaction[];
  width: number;
  currency: string;
}) {
  const expenses = useMemo(() => aggregateTransactionCategories(transactions, 'expense'), [transactions]);
  const spentByCategory = new Map(expenses.map((item) => [item.category, item.amount]));
  const rows = budgets
    .map((budget) => ({
      category: budget.category,
      limit: budget.limitAmount,
      spent: spentByCategory.get(budget.category) ?? 0,
    }))
    .sort((a, b) => b.spent - a.spent || a.category.localeCompare(b.category))
    .slice(0, 5);
  const height = 184;
  const left = 50;
  const right = 8;
  const top = 12;
  const bottom = 38;
  const plotWidth = Math.max(1, width - left - right);
  const plotHeight = height - top - bottom;
  const maxValue = Math.max(1, ...rows.flatMap((item) => [item.limit, item.spent]));
  const stepValue = maxValue <= 100 ? 25 : Math.pow(10, Math.floor(Math.log10(maxValue)));
  const axisMax = Math.ceil(maxValue / stepValue) * stepValue || 1;

  if (!budgets.length) return <AppText variant="muted">No monthly category budgets in this space yet.</AppText>;

  return (
    <View style={{ gap: spacing.md }}>
      <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
        {[0, 0.5, 1].map((fraction) => {
          const value = axisMax * fraction;
          const y = top + plotHeight * (1 - fraction);
          return (
            <Fragment key={`budget-tick-${fraction}`}>
              <Line x1={left} y1={y} x2={width - right} y2={y} stroke={colors.border} strokeDasharray="3 4" />
              <SvgText x={left - 5} y={y + 4} fill={colors.textMuted} fontSize="9" textAnchor="end">{money(value, currency)}</SvgText>
            </Fragment>
          );
        })}
        {rows.map((item, index) => {
          const groupWidth = plotWidth / rows.length;
          const center = left + groupWidth * (index + 0.5);
          const budgetHeight = item.limit / axisMax * plotHeight;
          const spendingHeight = item.spent / axisMax * plotHeight;
          const spendColor = item.spent > item.limit ? colors.expense : colors.income;
          return (
            <Fragment key={item.category}>
              <Rect x={center - 22} y={top + plotHeight - budgetHeight} width={18} height={budgetHeight} rx={4} fill={colors.textMuted} opacity={0.65} />
              <Rect x={center + 2} y={top + plotHeight - spendingHeight} width={18} height={spendingHeight} rx={4} fill={spendColor} />
              <SvgText x={center} y={height - 8} fill={colors.textMuted} fontSize="9" textAnchor="middle">
                {item.category.length > 10 ? `${item.category.slice(0, 9)}…` : item.category}
              </SvgText>
            </Fragment>
          );
        })}
      </Svg>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing.md }}>
        <ChartLegend color={colors.textMuted} label="Budget limit" />
        <ChartLegend color={colors.income} label="Spending (under budget)" />
        <ChartLegend color={colors.expense} label="Spending (over budget)" />
      </View>
      <AppText variant="muted">Top {rows.length} categories by spending · actual spending vs budget limit</AppText>
    </View>
  );
}

export function StackedCategoryComparisonChart({
  title,
  kind,
  transactions,
  periods,
  width,
}: {
  title: string;
  kind: 'income' | 'expense';
  transactions: Transaction[];
  periods: [DashboardPeriod, DashboardPeriod];
  width: number;
}) {
  const datasets = periods.map((period) => {
    const filtered = filterTransactionsByPeriod(transactions, period);
    const categories = aggregateTransactionCategories(filtered, kind);
    const total = categories.reduce((sum, item) => sum.plus(item.amount), new Decimal(0)).toNumber();
    return { categories, total };
  });
  const categoryNames = [...new Set(datasets.flatMap((dataset) => dataset.categories.map((item) => item.category)))]
    .sort((a, b) => a.localeCompare(b));
  const chartHeight = 192;
  const left = 34;
  const top = 12;
  const bottom = 32;
  const plotHeight = chartHeight - top - bottom;
  const plotWidth = Math.max(1, width - left - 8);

  if (!categoryNames.length) {
    return (
      <View style={{ gap: spacing.sm }}>
        <AppText variant="title">{title}</AppText>
        <AppText variant="muted">No {kind} recorded in either selected period.</AppText>
      </View>
    );
  }

  return (
    <View style={{ gap: spacing.md }}>
      <View>
        <AppText variant="title">{title}</AppText>
        <AppText variant="muted">Each period is shown as a share of its {kind} total.</AppText>
      </View>
      <Svg width={width} height={chartHeight} viewBox={`0 0 ${width} ${chartHeight}`}>
        {[0, 25, 50, 75, 100].map((tick) => {
          const y = top + plotHeight * (1 - tick / 100);
          return (
            <Fragment key={`${kind}-tick-${tick}`}>
              <Line x1={left} y1={y} x2={width - 8} y2={y} stroke={colors.border} strokeDasharray="3 4" />
              <SvgText x={left - 5} y={y + 4} fill={colors.textMuted} fontSize="9" textAnchor="end">{tick}%</SvgText>
            </Fragment>
          );
        })}
        {datasets.map((dataset, periodIndex) => {
          const groupWidth = plotWidth / datasets.length;
          const barWidth = Math.min(58, groupWidth * 0.48);
          const x = left + groupWidth * (periodIndex + 0.5) - barWidth / 2;
          let accumulated = 0;
          const segments = categoryNames.map((category) => {
            const amount = dataset.categories.find((item) => item.category === category)?.amount ?? 0;
            const share = dataset.total > 0 ? amount / dataset.total : 0;
            const segment = { category, share, y: top + plotHeight * (1 - accumulated - share) };
            accumulated += share;
            return segment;
          });
          return (
            <Fragment key={`${kind}-${periodIndex}`}>
              {segments.filter((segment) => segment.share > 0).map((segment) => (
                <Fragment key={`${periodIndex}-${segment.category}`}>
                  <Rect
                    x={x}
                    y={segment.y}
                    width={barWidth}
                    height={Math.max(0, segment.share * plotHeight)}
                    fill={categoryPresentation(segment.category).color}
                  />
                  {segment.share >= 0.2 ? (
                    <SvgText
                      x={x + barWidth / 2}
                      y={segment.y + segment.share * plotHeight / 2 + 3}
                      fill={colors.forest}
                      fontSize="9"
                      fontWeight="700"
                      textAnchor="middle"
                    >
                      {Math.round(segment.share * 100)}%
                    </SvgText>
                  ) : null}
                </Fragment>
              ))}
              <SvgText x={x + barWidth / 2} y={chartHeight - 8} fill={colors.textMuted} fontSize="9" textAnchor="middle">
                {periodLabel(periods[periodIndex])}
              </SvgText>
            </Fragment>
          );
        })}
      </Svg>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: spacing.md }}>
        {categoryNames.map((category) => (
          <ChartLegend key={category} color={categoryPresentation(category).color} label={category} />
        ))}
      </View>
    </View>
  );
}

export function ChartLegend({ color, label }: { color: string; label: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
      <CircleDot color={color} />
      <AppText variant="muted">{label}</AppText>
    </View>
  );
}

function CircleDot({ color }: { color: string }) {
  return <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: color }} />;
}

function periodLabel(period: DashboardPeriod): string {
  return period.type === 'year'
    ? period.value
    : new Date(`${period.value}-01T12:00:00`).toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
}
