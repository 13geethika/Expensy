import Decimal from 'decimal.js-light';
import { Text, View } from 'react-native';

import { HouseholdPicker, ScopePicker } from '@/components/finance';
import { AppText, Card, EmptyState, LoadingState, PageHeader, Screen } from '@/components/ui';
import { ProgressBar } from '@/components/finance';
import { useFinanceContext } from '@/hooks/useFinanceContext';
import { colors } from '@/theme/tokens';
import { getCurrency, money, sumMoney } from '@/utils/finance';

export function SavingsScreen() {
  const { data, isPending, household, space } = useFinanceContext();
  if (isPending || !data) return <LoadingState />;

  const goals = data.goals.filter((goal) => space === 'personal'
    ? goal.scope === 'personal' && goal.ownerId === data.user.id
    : goal.scope === 'household' && goal.householdId === household?.id);
  const savedTotal = sumMoney(goals.flatMap((goal) => goal.contributions.map((item) => item.amount)));
  const currency = getCurrency(data, household, space);

  return (
    <Screen>
      <PageHeader title="Savings balance" subtitle="A transparent view of savings recorded in goals." />
      <ScopePicker />
      <HouseholdPicker />
      <Card style={{ backgroundColor: colors.forest, borderColor: colors.forest }}>
        <AppText variant="muted" style={{ color: '#D5E9DF' }}>Total goal contributions</AppText>
        <Text style={{ color: colors.white, fontSize: 34, fontWeight: '800' }}>{money(savedTotal, currency)}</Text>
        <AppText variant="muted" style={{ color: '#D5E9DF' }}>This is the sum of goal contribution records, not a bank or cash account balance.</AppText>
      </Card>
      {goals.length ? goals.map((goal) => {
        const saved = sumMoney(goal.contributions.map((item) => item.amount));
        const progress = goal.targetAmount ? new Decimal(saved).div(goal.targetAmount).times(100).toNumber() : 0;
        return (
          <Card key={goal.id}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <AppText variant="title">{goal.title}</AppText>
              <AppText variant="muted">{Math.min(100, Math.round(progress))}%</AppText>
            </View>
            <ProgressBar progress={progress} />
            <AppText>{money(saved, currency)} saved · {money(Math.max(0, new Decimal(goal.targetAmount).minus(saved).toNumber()), currency)} to go</AppText>
          </Card>
        );
      }) : <EmptyState title="No goal savings yet" detail="Create a savings goal and record contributions to see progress here." />}
      <AppText variant="muted">The current API has no general savings-account balance endpoint, so this screen reports only goal-linked savings.</AppText>
    </Screen>
  );
}
