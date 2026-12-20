import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Alert, Text, View } from 'react-native';
import { z } from 'zod';

import { archiveCustomCategory, createCustomCategory, updateCustomCategory } from '@/api/endpoints';
import { Button, Card, ChoiceChips, Feedback, Field, LoadingState, PageHeader, Screen, AppText } from '@/components/ui';
import { useBootstrap } from '@/hooks/useBootstrap';
import { updateBootstrap } from '@/services/cache';
import { colors, spacing } from '@/theme/tokens';
import type { UserCategory } from '@/types/finance';

const schema = z.object({
  name: z.string().trim().min(1, 'Enter a category name.'),
});

const iconOptions = ['shopping', 'home', 'utensils', 'coffee', 'train', 'zap', 'heart', 'shirt', 'book', 'plane', 'briefcase', 'gift', 'piggy', 'transfer', 'wallet'];
const colorOptions = ['#0E4D34', '#14633F', '#1B7A4A', '#289E5E', '#3A8E4C', '#45BD75', '#6FD694', '#92DFAC'];

export function CategoriesScreen() {
  const { data, isPending } = useBootstrap();
  const [kind, setKind] = useState<'expense' | 'income'>('expense');
  const [icon, setIcon] = useState('wallet');
  const [color, setColor] = useState(colorOptions[2]);
  const [editing, setEditing] = useState<UserCategory | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { name: '' },
  });

  if (isPending || !data) return <LoadingState />;

  const visibleCategories = data.customCategories.filter((category) => category.kind === kind);
  const startCreate = () => {
    setEditing(null);
    setKind('expense');
    setIcon('wallet');
    setColor(colorOptions[2]);
    form.reset({ name: '' });
    setMessage('');
  };
  const startEdit = (category: UserCategory) => {
    setEditing(category);
    setKind(category.kind);
    setIcon(category.icon);
    setColor(category.color);
    form.reset({ name: category.name });
    setMessage('');
  };
  const save = form.handleSubmit(async ({ name }) => {
    setBusy(true);
    setMessage('');
    try {
      const input = { name: name.trim(), kind, icon, color };
      const next = editing
        ? await updateCustomCategory(editing.id, input)
        : await createCustomCategory(input);
      updateBootstrap(next);
      setEditing(null);
      form.reset({ name: '' });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not save this category.');
    } finally {
      setBusy(false);
    }
  });
  const archive = (category: UserCategory) => Alert.alert(
    'Archive category?',
    `${category.name} will no longer be offered for new transactions. Existing records stay unchanged.`,
    [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Archive',
        style: 'destructive',
        onPress: () => {
          setBusy(true);
          void archiveCustomCategory(category.id)
            .then(updateBootstrap)
            .catch((error: unknown) => setMessage(error instanceof Error ? error.message : 'Could not archive this category.'))
            .finally(() => setBusy(false));
        },
      },
    ],
  );

  return (
    <Screen>
      <PageHeader title="Categories" subtitle="Keep income and spending categories personal to your finances." />
      {message ? <Feedback message={message} /> : null}
      <ChoiceChips
        value={kind}
        onChange={(value) => {
          setKind(value as 'income' | 'expense');
          setEditing(null);
          form.reset({ name: '' });
        }}
        options={[{ label: 'Expenses', value: 'expense' }, { label: 'Income', value: 'income' }]}
      />
      <Card>
        <AppText variant="title">{editing ? 'Edit category' : 'New category'}</AppText>
        <Controller control={form.control} name="name" render={({ field }) => (
          <Field label="Category name" value={field.value} onChangeText={field.onChange} placeholder="e.g. Pet care" />
        )} />
        {form.formState.errors.name?.message ? <Feedback message={form.formState.errors.name.message} /> : null}
        <AppText variant="label">Icon</AppText>
        <ChoiceChips value={icon} onChange={setIcon} options={iconOptions.map((option) => ({ label: option, value: option }))} />
        <AppText variant="label">Color</AppText>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          {colorOptions.map((option) => (
            <Text
              key={option}
              accessibilityRole="button"
              accessibilityLabel={`Choose category color ${option}`}
              onPress={() => setColor(option)}
              style={{
                width: 34,
                height: 34,
                overflow: 'hidden',
                borderRadius: 17,
                backgroundColor: option,
                borderWidth: color === option ? 3 : 1,
                borderColor: color === option ? colors.lime : colors.border,
                textAlign: 'center',
                textAlignVertical: 'center',
              }}
            />
          ))}
        </View>
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <View style={{ flex: 1 }}><Button label={editing ? 'Save changes' : 'Add category'} onPress={save} loading={busy} /></View>
          {editing ? <View style={{ flex: 1 }}><Button label="Cancel" variant="secondary" onPress={startCreate} /></View> : null}
        </View>
      </Card>
      <AppText variant="title">Your {kind} categories</AppText>
      {visibleCategories.length ? visibleCategories.map((category) => (
        <Card key={category.id} style={{ opacity: category.archived ? 0.62 : 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
            <View style={{ width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: category.color }}>
              <Text style={{ color: colors.white, fontWeight: '800' }}>{category.icon.slice(0, 1).toUpperCase()}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <AppText style={{ fontWeight: '700' }}>{category.name}</AppText>
              <AppText variant="muted">{category.archived ? 'Archived' : `Custom ${kind} category`}</AppText>
            </View>
            {!category.archived ? (
              <>
                <Button label="Edit" variant="ghost" onPress={() => startEdit(category)} />
                <Button label="Archive" variant="ghost" onPress={() => archive(category)} />
              </>
            ) : null}
          </View>
        </Card>
      )) : <Card><AppText variant="muted">No custom {kind} categories yet.</AppText></Card>}
    </Screen>
  );
}
