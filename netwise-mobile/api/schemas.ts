import { z } from 'zod';

const currency = z.enum(['CAD', 'INR']);
const role = z.enum(['owner', 'member']);
const member = z.object({
  id: z.string(),
  name: z.string(),
  firstName: z.string(),
  initials: z.string(),
  role,
  email: z.string(),
  language: z.enum(['en', 'hi', 'te', 'fr']),
});
const household = z.object({
  id: z.string(),
  name: z.string(),
  country: z.enum(['CA', 'IN']),
  currency,
  members: z.array(member),
});
const contribution = z.object({
  id: z.string(),
  memberId: z.string(),
  memberName: z.string(),
  amount: z.number(),
  dateIso: z.string(),
  note: z.string().optional(),
  linkedTransactionId: z.string().optional(),
});
const transaction = z.object({
  id: z.string(),
  householdId: z.string().optional(),
  monthKey: z.string(),
  occurredOn: z.string(),
  title: z.string(),
  category: z.string(),
  kind: z.enum(['income', 'expense', 'transfer', 'goal_contribution']),
  visibility: z.enum(['personal', 'shared']),
  payerId: z.string(),
  payerName: z.string(),
  amount: z.number(),
  paymentMethod: z.string().optional(),
  recurring: z.string().optional(),
  note: z.string().optional(),
  linkedGoalId: z.string().optional(),
  linkedContributionId: z.string().optional(),
});
const budget = z.object({
  id: z.string(),
  householdId: z.string().optional(),
  ownerId: z.string().optional(),
  scope: z.enum(['personal', 'household']),
  category: z.string(),
  limitAmount: z.number(),
  alertThresholds: z.array(z.number()),
});
const goal = z.object({
  id: z.string(),
  householdId: z.string().optional(),
  ownerId: z.string(),
  scope: z.enum(['personal', 'household']),
  title: z.string(),
  targetAmount: z.number(),
  timeframe: z.enum(['monthly', 'yearly', 'target_date']),
  targetDate: z.string().optional(),
  contributions: z.array(contribution),
});
const invitation = z.object({
  id: z.string(),
  householdId: z.string(),
  householdName: z.string().optional(),
  email: z.string(),
  role,
  status: z.enum(['pending', 'accepted', 'declined']),
  sentAtLabel: z.string(),
});
const notification = z.object({
  id: z.string(),
  scope: z.enum(['personal', 'household']),
  householdId: z.string().optional(),
  title: z.string(),
  detail: z.string(),
  timeLabel: z.string(),
  unread: z.boolean(),
});

export const bootstrapSchema = z.object({
  user: member,
  currency,
  theme: z.enum(['system', 'light', 'dark']),
  overviewWidgets: z.array(z.object({ id: z.string(), enabled: z.boolean() })),
  knownAccounts: z.array(member),
  households: z.array(household),
  transactions: z.array(transaction),
  budgetPlans: z.array(budget),
  goals: z.array(goal),
  customCategories: z.array(
    z.object({
      id: z.string(),
      ownerId: z.string(),
      name: z.string(),
      kind: z.enum(['income', 'expense']),
      icon: z.string(),
      color: z.string(),
      archived: z.boolean(),
    }),
  ),
  invitations: z.array(invitation),
  notifications: z.array(notification),
});

export const sessionResponseSchema = z.object({
  token: z.string().min(1),
  bootstrap: bootstrapSchema,
});
export const bootstrapResponseSchema = z.object({ bootstrap: bootstrapSchema });
export const forgotPasswordSchema = z.object({
  ok: z.boolean(),
  deliveryMode: z.enum(['smtp', 'preview']),
  deliveryStatus: z.string(),
  expiresMinutes: z.number(),
  message: z.string(),
  previewOtp: z.string().optional(),
});
export const invitationPreviewSchema = z.object({
  invitation: z.object({
    id: z.string(),
    householdId: z.string(),
    householdName: z.string(),
    email: z.string(),
    role,
    status: z.enum(['pending', 'accepted', 'declined']),
    hasAccount: z.boolean(),
  }),
});
export const messageResponseSchema = z.object({
  ok: z.boolean().optional(),
  message: z.string().optional(),
  error: z.string().optional(),
});
