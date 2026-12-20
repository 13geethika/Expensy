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
