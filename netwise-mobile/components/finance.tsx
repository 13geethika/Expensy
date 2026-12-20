import { router } from 'expo-router';
import { Pressable, Text, View } from 'react-native';

import { useFinanceContext } from '@/hooks/useFinanceContext';
import { usePreferencesStore } from '@/store/preferences';
import { colors, radius, spacing } from '@/theme/tokens';
import type { Transaction } from '@/types/finance';
import { money } from '@/utils/finance';
import { AppText, Card, ChoiceChips } from '@/components/ui';

export function ScopePicker() {
  const { household, space, setSpace } = useFinanceContext();
  if (!household) return null;
  return (
    <ChoiceChips
      value={space}
      onChange={(value) => setSpace(value as 'personal' | 'household')}
      options={[{ label: 'Family', value: 'household' }, { label: 'You', value: 'personal' }]}
    />
  );
}

export function HouseholdPicker() {
  const { data } = useFinanceContext();
  const selected = usePreferencesStore((state) => state.selectedHouseholdId);
  const setSelected = usePreferencesStore((state) => state.setSelectedHouseholdId);
  if (!data || data.households.length < 2) return null;
  return (
    <ChoiceChips
      value={selected ?? data.households[0].id}
      onChange={setSelected}
      options={data.households.map((household) => ({ label: household.name, value: household.id }))}
    />
  );
}

export function ProgressBar({ progress }: { progress: number }) {
  const width = `${Math.max(0, Math.min(100, progress))}%` as `${number}%`;
  return (
    <View style={{ height: 8, borderRadius: radius.pill, backgroundColor: colors.surfaceMuted, overflow: 'hidden' }}>
      <View style={{ width, height: '100%', backgroundColor: colors.emerald, borderRadius: radius.pill }} />
    </View>
  );
}

export function TransactionRow({ transaction, currency }: { transaction: Transaction; currency: string }) {
  const positive = transaction.kind === 'income';
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push(`/transaction/${encodeURIComponent(transaction.id)}`)}
      style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border }}
    >
      <View style={{ width: 42, height: 42, borderRadius: 15, backgroundColor: positive ? colors.emeraldLight : colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ color: positive ? colors.income : colors.text, fontWeight: '700' }}>
          {positive ? '+' : transaction.kind === 'expense' ? '−' : '↗'}
        </Text>
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <AppText style={{ fontWeight: '700' }}>{transaction.title}</AppText>
        <AppText variant="muted">{transaction.category} · {transaction.occurredOn}</AppText>
      </View>
      <Text style={{ color: positive ? colors.income : colors.text, fontWeight: '700' }}>
        {positive ? '+' : '−'}{money(transaction.amount, currency)}
      </Text>
    </Pressable>
  );
}

export function MetricCard({ label, value, tone = 'default' }: { label: string; value: string; tone?: 'default' | 'positive' | 'negative' }) {
  return (
    <Card style={{ flex: 1, minWidth: '46%', padding: spacing.md }}>
      <AppText variant="muted">{label}</AppText>
      <Text style={{ color: tone === 'positive' ? colors.income : tone === 'negative' ? colors.expense : colors.text, fontSize: 20, fontWeight: '700' }}>{value}</Text>
    </Card>
  );
}
