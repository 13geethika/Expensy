import Decimal from 'decimal.js-light';

import type { BootstrapPayload, Household, Transaction } from '@/types/finance';

export function toIsoDate(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isValidIsoDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const [, year, month, day] = match;
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  return date.getUTCFullYear() === Number(year)
    && date.getUTCMonth() === Number(month) - 1
    && date.getUTCDate() === Number(day);
}

export function money(value: number, currency: string): string {
  const decimalValue = new Decimal(value || 0).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  const hasFraction = !decimalValue.mod(1).isZero();
  return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-CA', {
    style: 'currency',
    currency,
    minimumFractionDigits: currency === 'INR' && !hasFraction ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(decimalValue.toNumber());
}

export function sumMoney(values: number[]): number {
  return values.reduce((total, value) => total.plus(value), new Decimal(0)).toDecimalPlaces(2).toNumber();
}

export function calculateSavingsRate(income: number, expenses: number): number | null {
  if (income <= 0) return null;
  return new Decimal(income)
    .minus(expenses)
    .div(income)
    .times(100)
    .toDecimalPlaces(1)
    .toNumber();
}

export function getCurrency(
  data: BootstrapPayload,
  household: Household | null,
  space: 'personal' | 'household',
): string {
  return space === 'household' && household ? household.currency : data.currency;
}

export function getScopeTransactions(
  data: BootstrapPayload,
  household: Household | null,
  space: 'personal' | 'household',
  selectedMemberId?: string,
): Transaction[] {
  return data.transactions.filter((transaction) => {
    if (space === 'personal') {
      return transaction.payerId === data.user.id && transaction.visibility === 'personal';
    }
    if (!household || transaction.householdId !== household.id || transaction.visibility !== 'shared') {
      return false;
    }
    return !selectedMemberId || transaction.payerId === selectedMemberId;
  });
}

export function summarizeTransactions(transactions: Transaction[]) {
  const income = sumMoney(
    transactions.filter((item) => item.kind === 'income').map((item) => item.amount),
  );
  const expenses = sumMoney(
    transactions.filter((item) => item.kind === 'expense').map((item) => item.amount),
  );
  const contributions = sumMoney(
    transactions.filter((item) => item.kind === 'goal_contribution').map((item) => item.amount),
  );
  return {
    income,
    expenses,
    contributions,
    net: new Decimal(income).minus(expenses).toDecimalPlaces(2).toNumber(),
  };
}

export function sumGoalContributions(
  data: BootstrapPayload,
  household: Household | null,
  space: 'personal' | 'household',
): number {
  const visibleGoals = data.goals.filter((goal) => {
    if (space === 'personal') return goal.scope === 'personal' && goal.ownerId === data.user.id;
    return goal.scope === 'household' && Boolean(household && goal.householdId === household.id);
  });
  return sumMoney(visibleGoals.flatMap((goal) => goal.contributions.map((item) => item.amount)));
}

export type DashboardPeriod =
  | { type: 'month'; value: string }
  | { type: 'year'; value: string };

export function dashboardPeriodBounds(period: DashboardPeriod): { start: string; end: string } {
  if (period.type === 'month') {
    const [year, month] = period.value.split('-').map(Number);
    const nextMonth = new Date(year, month, 1);
    return {
      start: `${period.value}-01`,
      end: toIsoDate(nextMonth),
    };
  }

  const year = Number(period.value);
  return { start: `${year}-01-01`, end: `${year + 1}-01-01` };
}

export function filterTransactionsByPeriod(
  transactions: Transaction[],
  period: DashboardPeriod,
): Transaction[] {
  const { start, end } = dashboardPeriodBounds(period);
  return transactions.filter((item) => item.occurredOn >= start && item.occurredOn < end);
}

export function shiftDashboardPeriod(period: DashboardPeriod, amount: number): DashboardPeriod {
  if (period.type === 'year') return { type: 'year', value: String(Number(period.value) + amount) };
  const [year, month] = period.value.split('-').map(Number);
  const shifted = new Date(year, month - 1 + amount, 1);
  return { type: 'month', value: `${shifted.getFullYear()}-${String(shifted.getMonth() + 1).padStart(2, '0')}` };
}

export function aggregateTransactionCategories(
  transactions: Transaction[],
  kind: 'income' | 'expense',
) {
  const amounts = new Map<string, Decimal>();
  for (const transaction of transactions) {
    if (transaction.kind !== kind) continue;
    amounts.set(
      transaction.category,
      (amounts.get(transaction.category) ?? new Decimal(0)).plus(transaction.amount),
    );
  }

  const total = sumMoney([...amounts.values()].map((amount) => amount.toNumber()));
  return [...amounts.entries()]
    .map(([category, amount]) => ({
      category,
      amount: amount.toDecimalPlaces(2).toNumber(),
      percentage: total > 0 ? amount.div(total).times(100).toDecimalPlaces(1).toNumber() : 0,
    }))
    .sort((left, right) => right.amount - left.amount || left.category.localeCompare(right.category));
}

export function aggregateExpenseCategories(transactions: Transaction[]) {
  return aggregateTransactionCategories(transactions, 'expense');
}
