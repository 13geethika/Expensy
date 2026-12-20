import { zodResolver } from '@hookform/resolvers/zod';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Alert, Switch, Text, View } from 'react-native';
import { z } from 'zod';

import { logoutAccount, markNotificationsRead, updateAccount, updateHousehold } from '@/api/endpoints';
import { queryClient, bootstrapKey } from '@/api/queryClient';
import { Button, Card, ChoiceChips, Feedback, Field, LoadingState, PageHeader, Screen, AppText } from '@/components/ui';
import { useFinanceContext } from '@/hooks/useFinanceContext';
import { updateBootstrap } from '@/services/cache';
import { useAuthStore } from '@/store/auth';
import { colors, spacing } from '@/theme/tokens';
import type { CurrencyCode } from '@/types/finance';

const profileSchema = z.object({ name: z.string().trim().min(2, 'Enter your name.') });
const householdSchema = z.object({ name: z.string().trim().min(2, 'Enter a household name.') });

export function SettingsScreen() {
  const { data, isPending, household } = useFinanceContext();
  const clearSession = useAuthStore((state) => state.clear);
  const [currency, setCurrency] = useState<CurrencyCode | null>(null);
  const [householdCurrency, setHouseholdCurrency] = useState<CurrencyCode | null>(null);
  const [widgetOptions, setWidgetOptions] = useState(data?.overviewWidgets ?? []);
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState('');
  const profile = useForm<z.infer<typeof profileSchema>>({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: '' },
  });
  const householdForm = useForm<z.infer<typeof householdSchema>>({
    resolver: zodResolver(householdSchema),
    defaultValues: { name: '' },
  });
  const resetProfile = profile.reset;
  const resetHousehold = householdForm.reset;
  useEffect(() => {
    if (data) resetProfile({ name: data.user.name });
  }, [data?.user.name, resetProfile]);
  useEffect(() => {
    if (data) setWidgetOptions(data.overviewWidgets);
  }, [data?.overviewWidgets]);
  useEffect(() => {
    if (household) {
      resetHousehold({ name: household.name });
      setHouseholdCurrency(household.currency);
    }
  }, [household?.id, household?.name, household?.currency, resetHousehold]);

  if (isPending || !data) return <LoadingState />;

  const isOwner = household?.members.some((item) => item.id === data.user.id && item.role === 'owner') ?? false;
  const withBusy = async (key: string, operation: () => Promise<void>) => {
    setBusy(key);
    setMessage('');
    try {
      await operation();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not save your settings.');
    } finally {
      setBusy('');
    }
  };
  const saveProfile = profile.handleSubmit(async ({ name }) => {
    await withBusy('profile', async () => updateBootstrap(await updateAccount({ name, preferredCurrency: currency ?? data.currency })));
  });
  const saveHousehold = householdForm.handleSubmit(async ({ name }) => {
    if (!household) return;
    await withBusy('household', async () => updateBootstrap(await updateHousehold(household.id, {
      name,
      currency: householdCurrency ?? household.currency,
    })));
  });
  const saveWidgets = async () => {
    await withBusy('widgets', async () => updateBootstrap(await updateAccount({ overviewWidgets: widgetOptions })));
  };
  const readNotifications = async () => {
    await withBusy('notifications', async () => updateBootstrap(await markNotificationsRead(
      household ? 'household' : 'personal',
      household?.id,
    )));
  };
  const signOut = async () => {
    setBusy('logout');
    let logoutError: string | null = null;
    try {
      await logoutAccount();
    } catch (error) {
      logoutError = error instanceof Error ? error.message : 'The server could not revoke the session.';
    } finally {
      try {
        await clearSession();
      } catch (error) {
        logoutError = error instanceof Error ? error.message : 'Secure storage could not clear the local token.';
      } finally {
        queryClient.removeQueries({ queryKey: bootstrapKey });
        router.replace('/welcome');
      }
    }
    if (logoutError) Alert.alert('Signed out', `Your local session was cleared. The server could not revoke it: ${logoutError}`);
  };

  return (
    <Screen>
      <PageHeader title="Settings" subtitle="Manage your profile and household preferences." />
      {message ? <Feedback message={message} /> : null}
      <Card>
        <AppText variant="title">Your profile</AppText>
        <Controller control={profile.control} name="name" render={({ field }) => (
          <Field label="Full name" value={field.value} onChangeText={field.onChange} placeholder={data.user.name} autoComplete="name" />
        )} />
        {profile.formState.errors.name?.message ? <Feedback message={profile.formState.errors.name.message} /> : null}
        <Text style={{ color: colors.textMuted }}>Email · {data.user.email}</Text>
        <AppText variant="label">Preferred currency</AppText>
        <ChoiceChips value={currency ?? data.currency} onChange={(value) => setCurrency(value as CurrencyCode)} options={[{ label: 'CAD', value: 'CAD' }, { label: 'INR', value: 'INR' }]} />
        <Button label="Save profile" loading={busy === 'profile'} onPress={saveProfile} />
      </Card>
      {household ? (
        <Card>
          <AppText variant="title">Household</AppText>
          <Controller control={householdForm.control} name="name" render={({ field }) => (
            <Field label="Household name" value={field.value} onChangeText={field.onChange} placeholder={household.name} />
          )} />
          {householdForm.formState.errors.name?.message ? <Feedback message={householdForm.formState.errors.name.message} /> : null}
          {isOwner ? (
            <>
              <AppText variant="label">Household currency</AppText>
              <ChoiceChips value={householdCurrency ?? household.currency} onChange={(value) => setHouseholdCurrency(value as CurrencyCode)} options={[{ label: 'CAD', value: 'CAD' }, { label: 'INR', value: 'INR' }]} />
              <Button label="Update household" loading={busy === 'household'} onPress={saveHousehold} />
            </>
          ) : <AppText variant="muted">Household currency · {household.currency}. Only the owner can change settings.</AppText>}
        </Card>
      ) : null}
      <Card>
        <AppText variant="title">Dashboard cards</AppText>
        <AppText variant="muted">Choose which summaries appear on your home screen.</AppText>
        {[
          { id: 'summary', label: 'Cash flow summary' },
          { id: 'expense_pie', label: 'Spending by category' },
          { id: 'goal_preview', label: 'Savings goals' },
          { id: 'recent_tx', label: 'Recent transactions' },
          { id: 'budget_preview', label: 'Budget check-in' },
        ].map((item) => {
          const current = widgetOptions.find((widget) => widget.id === item.id);
          const enabled = current?.enabled ?? false;
          return (
            <View key={item.id} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: colors.border, paddingVertical: spacing.xs }}>
              <AppText>{item.label}</AppText>
              <Switch
                accessibilityLabel={`Show ${item.label}`}
                value={enabled}
                onValueChange={(nextEnabled) => setWidgetOptions((previous) => {
                  const existing = previous.some((widget) => widget.id === item.id);
                  return existing
                    ? previous.map((widget) => widget.id === item.id ? { ...widget, enabled: nextEnabled } : widget)
                    : [...previous, { id: item.id, enabled: nextEnabled }];
                })}
                trackColor={{ false: colors.surfaceRaised, true: colors.emerald }}
                thumbColor={colors.text}
              />
            </View>
          );
        })}
        <Button label="Save dashboard layout" variant="secondary" loading={busy === 'widgets'} onPress={() => void saveWidgets()} />
        <AppText variant="muted">Split-expense previews are not available in the current API.</AppText>
      </Card>
      <Card>
        <AppText variant="title">Transaction categories</AppText>
        <AppText variant="muted">Manage the labels and colors used to organize transactions and budgets.</AppText>
        <Button label="Manage categories" variant="secondary" onPress={() => router.push('/categories')} />
      </Card>
      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <AppText variant="title">Notifications</AppText>
          <Text style={{ color: colors.emerald, fontWeight: '700' }}>{data.notifications.filter((item) => item.unread).length} new</Text>
        </View>
        {data.notifications.slice(0, 3).map((notification) => (
          <View key={notification.id} style={{ gap: spacing.xs, paddingVertical: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border }}>
            <AppText style={{ fontWeight: '700' }}>{notification.title}</AppText>
            <AppText variant="muted">{notification.detail}</AppText>
          </View>
        ))}
        <Button label="Mark notifications read" variant="secondary" loading={busy === 'notifications'} onPress={() => void readNotifications()} />
        <AppText variant="muted">Push notification preferences are not available in the existing backend.</AppText>
      </Card>
      <Card>
        <AppText variant="title">Security and privacy</AppText>
        <AppText variant="muted">Your session token is stored in the device’s secure storage. Household authorization is enforced by the API.</AppText>
        <AppText variant="muted">The current service does not expose device, privacy-export, or notification-preference controls.</AppText>
      </Card>
      <Button label="Sign out" variant="danger" loading={busy === 'logout'} onPress={() => void signOut()} />
    </Screen>
  );
}
