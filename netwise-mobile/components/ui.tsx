import type { PropsWithChildren, ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type KeyboardTypeOptions,
  type StyleProp,
  type TextStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors, radius, spacing } from '@/theme/tokens';

export function Screen({
  children,
  scroll = true,
}: PropsWithChildren<{ scroll?: boolean }>) {
  const content = scroll ? (
    <ScrollView
      contentContainerStyle={styles.scrollContent}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  ) : (
    <View style={styles.fixedContent}>{children}</View>
  );
  return <SafeAreaView style={styles.screen}>{content}</SafeAreaView>;
}

export function PageHeader({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <View style={styles.pageHeader}>
      <Text accessibilityRole="header" style={styles.heading}>{title}</Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}

export function Card({ children, style }: PropsWithChildren<{ style?: object }>) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function AppText({
  children,
  variant = 'body',
  style,
  numberOfLines,
}: PropsWithChildren<{ variant?: 'body' | 'muted' | 'label' | 'title' | 'heading' | 'money'; style?: StyleProp<TextStyle>; numberOfLines?: number }>) {
  const variantStyle = {
    body: styles.body,
    muted: styles.muted,
    label: styles.label,
    title: styles.title,
    heading: styles.heading,
    money: styles.money,
  }[variant];
  return <Text numberOfLines={numberOfLines} style={[variantStyle, style]}>{children}</Text>;
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  icon,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  loading?: boolean;
  disabled?: boolean;
  icon?: ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        styles[`button_${variant}`],
        pressed && styles.pressed,
        (disabled || loading) && styles.disabled,
      ]}
    >
      {loading ? <ActivityIndicator color={variant === 'primary' ? colors.forest : colors.text} /> : icon}
      <Text style={[styles.buttonText, variant === 'primary' && styles.buttonPrimaryText, variant === 'secondary' && styles.buttonSecondaryText, variant === 'ghost' && styles.buttonGhostText, variant === 'danger' && styles.buttonDangerText]}>
        {loading ? 'Please wait…' : label}
      </Text>
    </Pressable>
  );
}

export function Field({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType = 'default',
  secureTextEntry,
  multiline,
  autoCapitalize = 'sentences',
  autoComplete,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  keyboardType?: KeyboardTypeOptions;
  secureTextEntry?: boolean;
  multiline?: boolean;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  autoComplete?: 'email' | 'name' | 'password' | 'new-password' | 'off';
}) {
  return (
    <View style={styles.fieldWrap}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        autoCapitalize={autoCapitalize}
        autoComplete={autoComplete}
        keyboardType={keyboardType}
        multiline={multiline}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        secureTextEntry={secureTextEntry}
        style={[styles.input, multiline && styles.multiline]}
        value={value}
      />
    </View>
  );
}

export function ChoiceChips({
  options,
  value,
  onChange,
}: {
  options: { label: string; value: string }[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <View style={styles.chipRow}>
      {options.map((option) => (
        <Pressable
          accessibilityRole="radio"
          accessibilityState={{ selected: option.value === value }}
          key={option.value}
          onPress={() => onChange(option.value)}
          style={[styles.chip, option.value === value && styles.chipSelected]}
        >
          <Text style={[styles.chipText, option.value === value && styles.chipTextSelected]}>{option.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function Feedback({ message, kind = 'error' }: { message: string; kind?: 'error' | 'info' }) {
  return (
    <View style={[styles.feedback, kind === 'error' ? styles.feedbackError : styles.feedbackInfo]}>
      <Text style={styles.feedbackText}>{message}</Text>
    </View>
  );
}

export function LoadingState({ label = 'Loading your finances…' }: { label?: string }) {
  return (
    <View style={styles.loading}>
      <ActivityIndicator color={colors.emerald} size="large" />
      <Text style={styles.muted}>{label}</Text>
    </View>
  );
}

export function EmptyState({ title, detail, action }: { title: string; detail: string; action?: ReactNode }) {
  return (
    <Card>
      <AppText variant="title">{title}</AppText>
      <AppText variant="muted" style={styles.emptyDetail}>{detail}</AppText>
      {action}
    </Card>
  );
}

export const uiStyles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  section: { gap: spacing.md, marginTop: spacing.xl },
  gap: { gap: spacing.md },
});

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  scrollContent: { flexGrow: 1, paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.lg },
  fixedContent: { flex: 1, padding: spacing.lg, gap: spacing.lg },
  pageHeader: { gap: spacing.xs, marginBottom: spacing.sm },
  heading: { color: colors.text, fontSize: 28, fontWeight: '700', letterSpacing: -0.7 },
  title: { color: colors.text, fontSize: 18, fontWeight: '700' },
  body: { color: colors.text, fontSize: 15, lineHeight: 22 },
  muted: { color: colors.textMuted, fontSize: 14, lineHeight: 20 },
  label: { color: colors.textMuted, fontSize: 13, fontWeight: '600', marginBottom: spacing.xs },
  money: { color: colors.text, fontSize: 28, fontWeight: '700', letterSpacing: -0.5 },
  subtitle: { color: colors.textMuted, fontSize: 15, lineHeight: 21 },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, borderColor: colors.border, borderWidth: 1, padding: spacing.lg, gap: spacing.md },
  button: { minHeight: 50, borderRadius: radius.pill, paddingHorizontal: spacing.lg, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: spacing.sm },
  button_primary: { backgroundColor: colors.lime },
  button_secondary: { backgroundColor: colors.surfaceRaised, borderWidth: 1, borderColor: colors.border },
  button_ghost: { backgroundColor: 'transparent' },
  button_danger: { backgroundColor: '#3A241F' },
  buttonText: { color: colors.white, fontSize: 15, fontWeight: '700' },
  buttonPrimaryText: { color: colors.forest },
  buttonSecondaryText: { color: colors.text },
  buttonGhostText: { color: colors.lime },
  buttonDangerText: { color: colors.danger },
  pressed: { opacity: 0.78, transform: [{ scale: 0.99 }] },
  disabled: { opacity: 0.55 },
  fieldWrap: { gap: spacing.xs },
  input: { minHeight: 50, borderColor: colors.border, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: spacing.md, color: colors.text, backgroundColor: colors.surfaceMuted, fontSize: 16 },
  multiline: { minHeight: 92, textAlignVertical: 'top', paddingTop: spacing.md },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: { borderRadius: radius.pill, backgroundColor: colors.surfaceMuted, paddingVertical: 9, paddingHorizontal: 14, borderWidth: 1, borderColor: colors.border },
  chipSelected: { backgroundColor: colors.lime, borderColor: colors.lime },
  chipText: { fontSize: 13, color: colors.text, fontWeight: '600' },
  chipTextSelected: { color: colors.forest },
  feedback: { padding: spacing.md, borderRadius: radius.md },
  feedbackError: { backgroundColor: '#3A241F', borderWidth: 1, borderColor: '#623C33' },
  feedbackInfo: { backgroundColor: colors.surfaceRaised, borderWidth: 1, borderColor: colors.border },
  feedbackText: { color: colors.text, lineHeight: 20 },
  loading: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: spacing.md },
  emptyDetail: { marginTop: spacing.xs },
});
