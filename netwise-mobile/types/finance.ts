export type CurrencyCode = 'CAD' | 'INR';
export type CountryCode = 'CA' | 'IN';
export type LanguageCode = 'en' | 'hi' | 'te' | 'fr';
export type SpaceKind = 'personal' | 'household';
export type Role = 'owner' | 'member';
export type TransactionKind = 'income' | 'expense' | 'transfer' | 'goal_contribution';
export type Visibility = 'personal' | 'shared';

export interface Member {
  id: string;
  name: string;
  firstName: string;
  initials: string;
  role: Role;
  email: string;
  language: LanguageCode;
}

export interface Household {
  id: string;
  name: string;
  country: CountryCode;
  currency: CurrencyCode;
  members: Member[];
}

export interface Transaction {
  id: string;
  householdId?: string;
  monthKey: string;
  occurredOn: string;
  title: string;
  category: string;
  kind: TransactionKind;
  visibility: Visibility;
  payerId: string;
  payerName: string;
  amount: number;
  paymentMethod?: string;
  recurring?: string;
  note?: string;
  linkedGoalId?: string;
  linkedContributionId?: string;
}

export interface BudgetPlan {
  id: string;
  householdId?: string;
  ownerId?: string;
  scope: SpaceKind;
  category: string;
  limitAmount: number;
  alertThresholds: number[];
}

export interface GoalContribution {
  id: string;
  memberId: string;
  memberName: string;
  amount: number;
  dateIso: string;
  note?: string;
  linkedTransactionId?: string;
}

export interface SavingsGoal {
  id: string;
  householdId?: string;
  ownerId: string;
  scope: SpaceKind;
  title: string;
  targetAmount: number;
  timeframe: 'monthly' | 'yearly' | 'target_date';
  targetDate?: string;
  contributions: GoalContribution[];
}

export interface UserCategory {
  id: string;
  ownerId: string;
  name: string;
  kind: 'income' | 'expense';
  icon: string;
  color: string;
  archived: boolean;
}

export interface Invitation {
  id: string;
  householdId: string;
  householdName?: string;
  email: string;
  role: Role;
  status: 'pending' | 'accepted' | 'declined';
  sentAtLabel: string;
}

export interface NotificationItem {
  id: string;
  scope: SpaceKind;
  householdId?: string;
  title: string;
  detail: string;
  timeLabel: string;
  unread: boolean;
}

export interface OverviewWidget {
  id: string;
  enabled: boolean;
}

export interface BootstrapPayload {
  user: Member;
  currency: CurrencyCode;
  theme: 'system' | 'light' | 'dark';
  overviewWidgets: OverviewWidget[];
  knownAccounts: Member[];
  households: Household[];
  transactions: Transaction[];
  budgetPlans: BudgetPlan[];
  goals: SavingsGoal[];
  customCategories: UserCategory[];
  invitations: Invitation[];
  notifications: NotificationItem[];
}
