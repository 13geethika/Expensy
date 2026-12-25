import assert from 'node:assert/strict';
import test from 'node:test';

import type { BootstrapPayload, Transaction } from '@/types/finance';
import {
  aggregateExpenseCategories,
  aggregateTransactionCategories,
  calculateSavingsRate,
  filterTransactionsByPeriod,
  getScopeTransactions,
  isValidIsoDate,
  shiftDashboardPeriod,
  sumGoalContributions,
  summarizeTransactions,
  sumMoney,
} from '@/utils/finance';

const user = {
  id: 'user-a',
  name: 'Alex Example',
  firstName: 'Alex',
  initials: 'AE',
  role: 'owner' as const,
  email: 'alex@example.com',
  language: 'en' as const,
};

const household = {
  id: 'family-a',
  name: 'Example family',
  country: 'CA' as const,
  currency: 'CAD' as const,
  members: [user],
};

const makeTransaction = (
  id: string,
  kind: Transaction['kind'],
  amount: number,
  visibility: Transaction['visibility'],
  householdId?: string,
): Transaction => ({
  id,
  monthKey: '2026-12',
  occurredOn: '2026-12-01',
  title: id,
  category: id,
  kind,
  visibility,
  payerId: user.id,
  payerName: user.firstName,
  amount,
  ...(householdId ? { householdId } : {}),
});

const bootstrap: BootstrapPayload = {
  user,
  currency: 'CAD',
  theme: 'system',
  overviewWidgets: [],
  knownAccounts: [user],
  households: [household],
  transactions: [
    makeTransaction('personal-income', 'income', 1200, 'personal'),
    makeTransaction('personal-expense', 'expense', 275.4, 'personal'),
    makeTransaction('personal-goal', 'goal_contribution', 85, 'personal'),
    makeTransaction('shared-expense', 'expense', 75, 'shared', household.id),
    makeTransaction('other-family-expense', 'expense', 900, 'shared', 'family-b'),
  ],
  budgetPlans: [],
  goals: [
    {
      id: 'goal-personal',
      ownerId: user.id,
      scope: 'personal',
      title: 'Emergency fund',
      targetAmount: 1000,
      timeframe: 'target_date',
      contributions: [{ id: 'contribution-personal', memberId: user.id, memberName: 'Alex', amount: 85, dateIso: '2026-12-01' }],
    },
    {
      id: 'goal-family',
      householdId: household.id,
      ownerId: user.id,
      scope: 'household',
      title: 'Family trip',
      targetAmount: 2000,
      timeframe: 'target_date',
      contributions: [{ id: 'contribution-family', memberId: user.id, memberName: 'Alex', amount: 40.25, dateIso: '2026-12-01' }],
    },
  ],
  customCategories: [],
  invitations: [],
  notifications: [],
};

test('income, expenses, and goal contributions stay in separate totals', () => {
  const result = summarizeTransactions(bootstrap.transactions);
  assert.equal(result.income, 1200);
  assert.equal(result.expenses, 1250.4);
  assert.equal(result.contributions, 85);
  assert.equal(result.net, -50.4);
});

test('personal and household selectors do not mix shared or other-household transactions', () => {
  const personal = getScopeTransactions(bootstrap, household, 'personal');
  const family = getScopeTransactions(bootstrap, household, 'household');
  assert.deepEqual(personal.map((item) => item.id), ['personal-income', 'personal-expense', 'personal-goal']);
  assert.deepEqual(family.map((item) => item.id), ['shared-expense']);
});

test('goal savings uses contribution records once and remains scope-isolated', () => {
  assert.equal(sumGoalContributions(bootstrap, household, 'personal'), 85);
  assert.equal(sumGoalContributions(bootstrap, household, 'household'), 40.25);
});

test('dashboard period filters include selected month or year boundaries', () => {
  const transactions = [
    { ...makeTransaction('november', 'expense', 10, 'personal'), occurredOn: '2026-11-30', monthKey: '2026-11' },
    { ...makeTransaction('december-start', 'income', 20, 'personal'), occurredOn: '2026-12-01' },
    { ...makeTransaction('december-end', 'expense', 30, 'personal'), occurredOn: '2026-12-31' },
    { ...makeTransaction('next-year', 'expense', 40, 'personal'), occurredOn: '2027-01-01', monthKey: '2027-01' },
  ];

  assert.deepEqual(
    filterTransactionsByPeriod(transactions, { type: 'month', value: '2026-12' }).map((item) => item.id),
    ['december-start', 'december-end'],
  );
  assert.deepEqual(
    filterTransactionsByPeriod(transactions, { type: 'year', value: '2026' }).map((item) => item.id),
    ['november', 'december-start', 'december-end'],
  );
});

test('dashboard period navigation handles month and year boundaries', () => {
  assert.deepEqual(shiftDashboardPeriod({ type: 'month', value: '2026-01' }, -1), {
    type: 'month',
    value: '2025-12',
  });
  assert.deepEqual(shiftDashboardPeriod({ type: 'year', value: '2026' }, 1), {
    type: 'year',
    value: '2027',
  });
});

test('category breakdown sorts actual expense totals and excludes non-expense transactions', () => {
  const categories = aggregateExpenseCategories([
    { ...makeTransaction('food-one', 'expense', 25.5, 'personal'), category: 'Food' },
    { ...makeTransaction('travel', 'expense', 50, 'personal'), category: 'Travel' },
    { ...makeTransaction('food-two', 'expense', 24.5, 'personal'), category: 'Food' },
    { ...makeTransaction('salary', 'income', 900, 'personal'), category: 'Income' },
    { ...makeTransaction('goal', 'goal_contribution', 100, 'personal'), category: 'Goals' },
  ]);

  assert.deepEqual(categories, [
    { category: 'Food', amount: 50, percentage: 50 },
    { category: 'Travel', amount: 50, percentage: 50 },
  ]);
  assert.deepEqual(
    aggregateTransactionCategories([
      { ...makeTransaction('salary', 'income', 900, 'personal'), category: 'Salary' },
      { ...makeTransaction('rent', 'expense', 200, 'personal'), category: 'Rent' },
    ], 'income'),
    [{ category: 'Salary', amount: 900, percentage: 100 }],
  );
});

test('decimal summation avoids binary floating-point accumulation errors', () => {
  assert.equal(sumMoney([0.1, 0.2, 0.3]), 0.6);
});

test('savings rate uses income less expenses and is undefined without income', () => {
  assert.equal(calculateSavingsRate(4700, 318), 93.2);
  assert.equal(calculateSavingsRate(0, 25), null);
  assert.equal(calculateSavingsRate(100, 120), -20);
});

test('ISO date validation rejects impossible dates used in custom ranges and goals', () => {
  assert.equal(isValidIsoDate('2024-02-29'), true);
  assert.equal(isValidIsoDate('2025-02-29'), false);
  assert.equal(isValidIsoDate('2025-13-01'), false);
  assert.equal(isValidIsoDate('2025-1-01'), false);
});
