import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Text, View } from 'react-native';

import { Button, Card, ChoiceChips, EmptyState, Feedback, Field, LoadingState, PageHeader, Screen } from '@/components/ui';
import { HouseholdPicker, ScopePicker, TransactionRow } from '@/components/finance';
import { useFinanceContext } from '@/hooks/useFinanceContext';
import { colors, spacing } from '@/theme/tokens';
import type { Transaction } from '@/types/finance';
import { getCurrency, getScopeTransactions, isValidIsoDate } from '@/utils/finance';

export function TransactionsScreen() {
  const { data, isPending, household, space } = useFinanceContext();
  const [search, setSearch] = useState('');
  const [kind, setKind] = useState('all');
  const [memberId, setMemberId] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [showDates, setShowDates] = useState(false);
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const filtered = useMemo(() => {
    if (!data) return [];
    if ((startDate && !isValidIsoDate(startDate)) || (endDate && !isValidIsoDate(endDate)) || (startDate && endDate && startDate > endDate)) return [];
    const source = getScopeTransactions(data, household, space);
    const normalized = search.trim().toLowerCase();
    return [...source]
      .filter((tx) => kind === 'all' || tx.kind === kind)
      .filter((tx) => memberId === 'all' || tx.payerId === memberId)
      .filter((tx) => !normalized || `${tx.title} ${tx.category} ${tx.note ?? ''}`.toLowerCase().includes(normalized))
      .filter((tx) => !startDate || tx.occurredOn >= startDate)
      .filter((tx) => !endDate || tx.occurredOn <= endDate)
      .sort((a, b) => b.occurredOn.localeCompare(a.occurredOn));
  }, [data, endDate, household, kind, memberId, search, space, startDate]);
  useEffect(() => {
    setPage(1);
  }, [endDate, household?.id, kind, memberId, search, space, startDate]);

  if (isPending || !data) return <LoadingState />;

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const pageTransactions = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);
  const members = space === 'household' && household
    ? [{ label: 'Everyone', value: 'all' }, ...household.members.map((member) => ({ label: member.firstName, value: member.id }))]
    : [];
  const currency = getCurrency(data, household, space);
  const grouped = pageTransactions.reduce<Record<string, Transaction[]>>((result, tx) => {
    (result[tx.occurredOn] ??= []).push(tx);
    return result;
  }, {});

  return (
    <Screen>
      <PageHeader title="Transactions" subtitle="Search and filter your family’s money activity." />
      <ScopePicker />
      <HouseholdPicker />
      <Field label="Search" value={search} onChangeText={setSearch} placeholder="Search name, category or note" />
      <ChoiceChips value={kind} onChange={setKind} options={[
        { label: 'All', value: 'all' },
        { label: 'Income', value: 'income' },
        { label: 'Expenses', value: 'expense' },
        { label: 'Savings', value: 'goal_contribution' },
      ]} />
      {members.length ? <ChoiceChips value={memberId} onChange={setMemberId} options={members} /> : null}
      <Button label={showDates ? 'Hide date range' : 'Filter by dates'} variant="secondary" onPress={() => setShowDates(!showDates)} />
      {showDates ? (
        <Card>
          <Field label="From (YYYY-MM-DD)" value={startDate} onChangeText={setStartDate} placeholder="2026-01-01" autoCapitalize="none" />
          <Field label="To (YYYY-MM-DD)" value={endDate} onChangeText={setEndDate} placeholder="2026-12-31" autoCapitalize="none" />
          {startDate && !isValidIsoDate(startDate) ? <Feedback message="Enter a valid start date in YYYY-MM-DD format." /> : null}
          {endDate && !isValidIsoDate(endDate) ? <Feedback message="Enter a valid end date in YYYY-MM-DD format." /> : null}
          {startDate && endDate && isValidIsoDate(startDate) && isValidIsoDate(endDate) && startDate > endDate ? <Feedback message="Start date must be on or before end date." /> : null}
        </Card>
      ) : null}
      <Text style={{ color: colors.textMuted, fontSize: 13 }}>
        {filtered.length ? `Showing ${(safePage - 1) * pageSize + 1}–${Math.min(safePage * pageSize, filtered.length)} of ` : ''}{filtered.length} transaction{filtered.length === 1 ? '' : 's'} · filtered on this device
      </Text>
      {Object.keys(grouped).length ? Object.entries(grouped).map(([date, items]) => (
        <Card key={date}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ color: colors.lime, fontWeight: '700' }}>{date}</Text>
            <Button label="Add" variant="ghost" onPress={() => router.push('/transaction-form')} />
          </View>
          {items.map((tx) => <TransactionRow key={tx.id} transaction={tx} currency={currency} />)}
        </Card>
      )) : (
        <EmptyState title="No matching transactions" detail="Try changing your filters, or add an income or expense." action={<Button label="Add transaction" onPress={() => router.push('/transaction-form')} />} />
      )}
      {filtered.length > pageSize ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md }}>
          <Button label="Previous" variant="secondary" disabled={safePage <= 1} onPress={() => setPage((current) => Math.max(1, current - 1))} />
          <Text style={{ color: colors.textMuted }}>Page {safePage} of {pageCount}</Text>
          <Button label="Next" variant="secondary" disabled={safePage >= pageCount} onPress={() => setPage((current) => Math.min(pageCount, current + 1))} />
        </View>
      ) : null}
      <View style={{ height: spacing.sm }} />
    </Screen>
  );
}
