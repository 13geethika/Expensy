import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Text } from 'react-native';

import { deleteTransaction, restoreTransaction } from '@/api/endpoints';
import { Button, Card, LoadingState, PageHeader, Screen, AppText, Feedback } from '@/components/ui';
import { useBootstrap } from '@/hooks/useBootstrap';
import { updateBootstrap } from '@/services/cache';
import { colors } from '@/theme/tokens';
import { money } from '@/utils/finance';

export function TransactionDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data } = useBootstrap();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const transaction = data?.transactions.find((item) => item.id === id);

  if (!data) return <LoadingState />;
  if (!transaction) {
    return (
      <Screen>
        <PageHeader title="Transaction unavailable" subtitle="It may have been deleted or is no longer visible to your account." />
        {message ? <Feedback message={message} /> : null}
        <Button label="Back to transactions" variant="secondary" onPress={() => router.back()} />
      </Screen>
    );
  }

  const canEdit = transaction.payerId === data.user.id;
  const currency = transaction.householdId
    ? data.households.find((item) => item.id === transaction.householdId)?.currency ?? data.currency
    : data.currency;
  const confirmDelete = () => Alert.alert('Delete transaction?', 'Linked goal contributions will also be removed. You can undo this immediately after deletion.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Delete', style: 'destructive', onPress: () => void remove() },
  ]);
  const restore = async () => {
    const contribution = transaction.linkedContributionId
      ? data.goals.flatMap((goal) => goal.contributions).find((item) => item.id === transaction.linkedContributionId)
      : undefined;
    if (transaction.linkedContributionId && !contribution) {
      setMessage('The linked goal contribution is unavailable, so this transaction cannot be safely restored.');
      return;
    }

    setBusy(true);
    setMessage('');
    try {
      updateBootstrap(await restoreTransaction(transaction, contribution));
      router.back();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not restore the transaction.');
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    setBusy(true);
    setMessage('');
    try {
      updateBootstrap(await deleteTransaction(transaction.id));
      Alert.alert('Transaction deleted', 'Restore it now?', [
        { text: 'Undo', onPress: () => void restore() },
        { text: 'Done', onPress: () => router.back() },
      ]);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not delete the transaction.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <PageHeader title={transaction.title} subtitle={`${transaction.category} · ${transaction.occurredOn}`} />
      <Card>
        <Text style={{ color: transaction.kind === 'income' ? colors.income : colors.text, fontSize: 32, fontWeight: '800' }}>
          {transaction.kind === 'income' ? '+' : '−'}{money(transaction.amount, currency)}
        </Text>
        <AppText>Type · {transaction.kind.replace('_', ' ')}</AppText>
        <AppText>Paid by · {transaction.payerName}</AppText>
        <AppText>Visibility · {transaction.visibility === 'shared' ? 'Family' : 'Just me'}</AppText>
        {transaction.note ? <AppText variant="muted">Note · {transaction.note}</AppText> : null}
      </Card>
      {message ? <Feedback message={message} /> : null}
      {canEdit ? (
        <>
          <Button label="Edit transaction" onPress={() => router.push({ pathname: '/transaction-form', params: { transactionId: transaction.id } })} />
          <Button label="Delete transaction" variant="danger" loading={busy} onPress={confirmDelete} />
        </>
      ) : <AppText variant="muted">Only the person who added this transaction can edit or delete it.</AppText>}
    </Screen>
  );
}
