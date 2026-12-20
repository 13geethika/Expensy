import { z } from 'zod';

import {
  bootstrapResponseSchema,
  forgotPasswordSchema,
  invitationPreviewSchema,
  messageResponseSchema,
  sessionResponseSchema,
} from '@/api/schemas';
import { apiRequest, jsonBody } from '@/api/client';
import type {
  BootstrapPayload,
  BudgetPlan,
  CountryCode,
  CurrencyCode,
  GoalContribution,
  LanguageCode,
  SavingsGoal,
  OverviewWidget,
  SpaceKind,
  Transaction,
  Visibility,
} from '@/types/finance';

const createdSchema = z.object({
  txId: z.string().optional(),
  householdId: z.string().optional(),
  invitationId: z.string().optional(),
  goalId: z.string().optional(),
  goal: z.unknown().optional(),
  bootstrap: bootstrapResponseSchema.shape.bootstrap,
});

async function mutateBootstrap(path: string, method: string, body?: unknown): Promise<BootstrapPayload> {
  const result = await apiRequest(path, bootstrapResponseSchema, {
    method,
    ...(body === undefined ? {} : { body: jsonBody(body) }),
  });
  return result.bootstrap;
}

export async function loginAccount(email: string, password: string) {
  return apiRequest('/api/auth/login', sessionResponseSchema, {
    method: 'POST',
    body: jsonBody({ email, password }),
  });
}

export async function registerAccount(input: {
  name: string;
  email: string;
  password: string;
  preferredCurrency: CurrencyCode;
  language: LanguageCode;
}) {
  return apiRequest('/api/auth/register', sessionResponseSchema, {
    method: 'POST',
    body: jsonBody(input),
  });
}

export async function requestPasswordReset(email: string) {
  return apiRequest('/api/auth/forgot-password', forgotPasswordSchema, {
    method: 'POST',
    body: jsonBody({ email }),
  });
}

export async function resetPassword(input: { email: string; otp: string; newPassword: string }) {
  return apiRequest('/api/auth/reset-password', messageResponseSchema, {
    method: 'POST',
    body: jsonBody(input),
  });
}

export async function logoutAccount(): Promise<void> {
  await apiRequest('/api/auth/logout', messageResponseSchema, { method: 'POST' });
}

export async function fetchBootstrap(): Promise<BootstrapPayload> {
  return (await apiRequest('/api/bootstrap', bootstrapResponseSchema)).bootstrap;
}

export async function updateAccount(input: {
  name?: string;
  language?: LanguageCode;
  preferredCurrency?: CurrencyCode;
  theme?: 'system' | 'light' | 'dark';
  overviewWidgets?: OverviewWidget[];
}): Promise<BootstrapPayload> {
  return mutateBootstrap('/api/account', 'PATCH', input);
}

export async function createTransaction(input: Omit<Transaction, 'id' | 'payerId' | 'payerName'>) {
  const response = await apiRequest('/api/transactions', createdSchema, {
    method: 'POST',
    body: jsonBody(input),
  });
  return { transactionId: response.txId ?? '', bootstrap: response.bootstrap };
}

export async function updateTransaction(id: string, input: Omit<Transaction, 'id' | 'payerId' | 'payerName'>) {
  return mutateBootstrap(`/api/transactions/${encodeURIComponent(id)}`, 'PUT', input);
}

export async function deleteTransaction(id: string): Promise<BootstrapPayload> {
  return mutateBootstrap(`/api/transactions/${encodeURIComponent(id)}`, 'DELETE');
}

export async function restoreTransaction(transaction: Transaction, contribution?: GoalContribution): Promise<BootstrapPayload> {
  return mutateBootstrap('/api/transactions/restore', 'POST', {
    transaction,
    ...(contribution ? { contribution } : {}),
  });
}

export async function createBudget(input: {
  category: string;
  limitAmount: number;
  alertThresholds: number[];
  scope: SpaceKind;
  householdId?: string;
  monthKey?: string;
}) {
  const response = await apiRequest('/api/budgets', createdSchema, {
    method: 'POST',
    body: jsonBody(input),
  });
  return response.bootstrap;
}

export async function updateBudget(id: string, input: Omit<BudgetPlan, 'id' | 'ownerId'> & { monthKey?: string }) {
  return mutateBootstrap(`/api/budgets/${encodeURIComponent(id)}`, 'PUT', input);
}

export async function deleteBudget(id: string): Promise<BootstrapPayload> {
  return mutateBootstrap(`/api/budgets/${encodeURIComponent(id)}`, 'DELETE');
}

export async function createGoal(input: Omit<SavingsGoal, 'id' | 'ownerId'>) {
  const response = await apiRequest('/api/goals', createdSchema, {
    method: 'POST',
    body: jsonBody(input),
  });
  return response.bootstrap;
}

export async function updateGoal(
  id: string,
  input: { title: string; targetAmount: number; targetDate?: string; scope?: SpaceKind; householdId?: string },
) {
  return mutateBootstrap(`/api/goals/${encodeURIComponent(id)}`, 'PUT', input);
}

export async function deleteGoal(id: string): Promise<BootstrapPayload> {
  return mutateBootstrap(`/api/goals/${encodeURIComponent(id)}`, 'DELETE');
}

export async function createHousehold(input: {
  name: string;
  country: CountryCode;
  currency: CurrencyCode;
  invitedEmails: string[];
}) {
  const response = await apiRequest('/api/households', createdSchema, {
    method: 'POST',
    body: jsonBody(input),
  });
  return response.bootstrap;
}

export async function updateHousehold(id: string, input: { name?: string; currency?: CurrencyCode }) {
  return mutateBootstrap(`/api/households/${encodeURIComponent(id)}`, 'PATCH', input);
}

export async function deleteHousehold(id: string): Promise<BootstrapPayload> {
  return mutateBootstrap(`/api/households/${encodeURIComponent(id)}`, 'DELETE');
}

export async function sendInvitation(householdId: string, email: string, role: 'member' | 'owner') {
  const response = await apiRequest(
    `/api/households/${encodeURIComponent(householdId)}/invitations`,
    createdSchema,
    { method: 'POST', body: jsonBody({ email, role }) },
  );
  return response.bootstrap;
}

export async function previewInvitation(id: string) {
  return apiRequest(`/api/invitations/${encodeURIComponent(id)}/preview`, invitationPreviewSchema);
}

export async function acceptInvitation(id: string): Promise<BootstrapPayload> {
  return mutateBootstrap(`/api/invitations/${encodeURIComponent(id)}/accept`, 'POST', {});
}

export async function declineInvitation(id: string): Promise<BootstrapPayload> {
  return mutateBootstrap(`/api/invitations/${encodeURIComponent(id)}/decline`, 'POST', {});
}

export async function revokeInvitation(id: string): Promise<BootstrapPayload> {
  return mutateBootstrap(`/api/invitations/${encodeURIComponent(id)}`, 'DELETE');
}

export async function removeOrLeaveMember(householdId: string, memberId: string): Promise<BootstrapPayload> {
  return mutateBootstrap(
    `/api/households/${encodeURIComponent(householdId)}/members/${encodeURIComponent(memberId)}`,
    'DELETE',
  );
}

export async function markNotificationsRead(scope: SpaceKind, householdId?: string): Promise<BootstrapPayload> {
  return mutateBootstrap('/api/notifications/mark-read', 'POST', { scope, householdId });
}

export async function createCustomCategory(input: {
  name: string;
  kind: 'income' | 'expense';
  icon: string;
  color: string;
}): Promise<BootstrapPayload> {
  return mutateBootstrap('/api/categories', 'POST', input);
}

export async function updateCustomCategory(
  id: string,
  input: { name: string; kind: 'income' | 'expense'; icon: string; color: string },
): Promise<BootstrapPayload> {
  return mutateBootstrap(`/api/categories/${encodeURIComponent(id)}`, 'PUT', input);
}

export async function archiveCustomCategory(id: string): Promise<BootstrapPayload> {
  return mutateBootstrap(`/api/categories/${encodeURIComponent(id)}/archive`, 'PATCH');
}

export async function changeTransactionVisibility(
  id: string,
  visibility: Visibility,
  householdId?: string,
): Promise<BootstrapPayload> {
  return mutateBootstrap(`/api/transactions/${encodeURIComponent(id)}/visibility`, 'PATCH', {
    visibility,
    householdId,
  });
}
