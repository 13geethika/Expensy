import { zodResolver } from '@hookform/resolvers/zod';
import { router, useLocalSearchParams } from 'expo-router';
import { Controller, useForm } from 'react-hook-form';
import React from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { z } from 'zod';

import { ApiError } from '@/api/client';
import { loginAccount, registerAccount, requestPasswordReset, resetPassword } from '@/api/endpoints';
import { bootstrapKey, queryClient } from '@/api/queryClient';
import { Button, Card, ChoiceChips, Feedback, Field, PageHeader, Screen } from '@/components/ui';
import { useAuthStore } from '@/store/auth';
import { colors, spacing } from '@/theme/tokens';
import type { CurrencyCode } from '@/types/finance';

const emailRule = z.string().trim().email('Enter a valid email address.');
const loginSchema = z.object({ email: emailRule, password: z.string().min(1, 'Enter your password.') });
const registerSchema = z.object({
  name: z.string().trim().min(2, 'Enter your full name.'),
  email: emailRule,
  password: z.string().min(6, 'Use at least 6 characters.'),
});
const forgotSchema = z.object({ email: emailRule });
const resetSchema = z.object({
  email: emailRule,
  otp: z.string().regex(/^\d{6}$/, 'Enter the 6-digit code.'),
  newPassword: z.string().min(6, 'Use at least 6 characters.'),
});

function BrandMark() {
  return (
    <View style={{ alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xl }}>
      <Image
        accessibilityLabel="NetWise logo"
        source={require('../../assets/images/splash-icon.png')}
        style={{ width: 76, height: 76 }}
      />
      <Text style={{ color: colors.text, fontSize: 30, fontWeight: '800', letterSpacing: -1 }}>NetWise</Text>
      <Text style={{ color: colors.textMuted, fontSize: 14 }}>Plan. Track. Save. Together.</Text>
    </View>
  );
}

function FormError({ message }: { message?: string }) {
  return message ? <Text style={{ color: colors.danger, fontSize: 13 }}>{message}</Text> : null;
}

export function WelcomeScreen() {
  return (
    <Screen>
      <BrandMark />
      <Card style={{ marginTop: spacing.xl }}>
        <PageHeader title="Your family’s financial home" subtitle="Bring your spending, plans and savings into one calm, shared space." />
        <Button label="Create your account" onPress={() => router.push('/(auth)/register')} />
        <Button label="I already have an account" variant="secondary" onPress={() => router.push('/(auth)/login')} />
      </Card>
      <Text style={{ color: colors.textMuted, textAlign: 'center', lineHeight: 20 }}>
        Your financial information stays protected by your account and household permissions.
      </Text>
    </Screen>
  );
}

export function LoginScreen() {
  const { inviteId } = useLocalSearchParams<{ inviteId?: string }>();
  const [message, setMessage] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const form = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const submit = form.handleSubmit(async (values) => {
    setBusy(true);
    setMessage('');
    try {
      const session = await loginAccount(values.email.trim(), values.password);
      await useAuthStore.getState().setToken(session.token);
      queryClient.setQueryData(bootstrapKey, session.bootstrap);
      router.replace(inviteId ? `/invitation/${encodeURIComponent(inviteId)}` : '/(tabs)');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Sign in failed. Try again.');
    } finally {
      setBusy(false);
    }
  });

  return (
    <Screen>
      <BrandMark />
      <PageHeader title="Welcome back" subtitle="Sign in to your family’s financial home." />
      <Card>
        <Controller control={form.control} name="email" render={({ field }) => (
          <Field label="Email" value={field.value} onChangeText={field.onChange} placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
        )} />
        <FormError message={form.formState.errors.email?.message} />
        <Controller control={form.control} name="password" render={({ field }) => (
          <Field label="Password" value={field.value} onChangeText={field.onChange} placeholder="Your password" secureTextEntry autoComplete="password" />
        )} />
        <FormError message={form.formState.errors.password?.message} />
        {message ? <Feedback message={message} /> : null}
        <Button label="Sign in" onPress={submit} loading={busy} />
        <Pressable onPress={() => router.push('/(auth)/forgot-password')} accessibilityRole="button">
          <Text style={{ color: colors.lime, fontWeight: '700', textAlign: 'center', padding: spacing.sm }}>Forgot password?</Text>
        </Pressable>
      </Card>
    </Screen>
  );
}

export function RegisterScreen() {
  const { inviteId } = useLocalSearchParams<{ inviteId?: string }>();
  const [message, setMessage] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [currency, setCurrency] = React.useState<CurrencyCode>('CAD');
  const form = useForm<z.infer<typeof registerSchema>>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: '', email: '', password: '' },
  });

  const submit = form.handleSubmit(async (values) => {
    setBusy(true);
    setMessage('');
    try {
      const session = await registerAccount({
        ...values,
        email: values.email.trim(),
        preferredCurrency: currency,
        language: 'en',
      });
      await useAuthStore.getState().setToken(session.token);
      queryClient.setQueryData(bootstrapKey, session.bootstrap);
      router.replace(inviteId ? `/invitation/${encodeURIComponent(inviteId)}` : '/create-household?onboarding=1');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Account creation failed. Try again.');
    } finally {
      setBusy(false);
    }
  });

  return (
    <Screen>
      <BrandMark />
      <PageHeader title="Create your account" subtitle="Start with your own space. You can invite family when you’re ready." />
      <Card>
        <Controller control={form.control} name="name" render={({ field }) => (
          <Field label="Full name" value={field.value} onChangeText={field.onChange} placeholder="Your name" autoComplete="name" />
        )} />
        <FormError message={form.formState.errors.name?.message} />
        <Controller control={form.control} name="email" render={({ field }) => (
          <Field label="Email" value={field.value} onChangeText={field.onChange} placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
        )} />
        <FormError message={form.formState.errors.email?.message} />
        <Controller control={form.control} name="password" render={({ field }) => (
          <Field label="Password" value={field.value} onChangeText={field.onChange} placeholder="At least 6 characters" secureTextEntry autoComplete="new-password" />
        )} />
        <FormError message={form.formState.errors.password?.message} />
        <Text style={{ color: colors.textMuted, fontWeight: '600' }}>Preferred currency</Text>
        <ChoiceChips value={currency} onChange={(value) => setCurrency(value as CurrencyCode)} options={[{ label: 'Canadian dollar', value: 'CAD' }, { label: 'Indian rupee', value: 'INR' }]} />
        {message ? <Feedback message={message} /> : null}
        <Button label="Create account" onPress={submit} loading={busy} />
      </Card>
    </Screen>
  );
}

export function ForgotPasswordScreen() {
  const [step, setStep] = React.useState<'email' | 'code'>('email');
  const [email, setEmail] = React.useState('');
  const [message, setMessage] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const emailForm = useForm<z.infer<typeof forgotSchema>>({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: '' },
  });
  const resetForm = useForm<z.infer<typeof resetSchema>>({
    resolver: zodResolver(resetSchema),
    defaultValues: { email: '', otp: '', newPassword: '' },
  });

  const submitEmail = emailForm.handleSubmit(async ({ email: inputEmail }) => {
    setBusy(true);
    setMessage('');
    try {
      const result = await requestPasswordReset(inputEmail.trim());
      setEmail(inputEmail.trim());
      resetForm.setValue('email', inputEmail.trim());
      if (result.deliveryMode !== 'smtp' || result.deliveryStatus !== 'sent') {
        setMessage('Password-reset email is not configured on the server. Contact support; the app will not display a reset code.');
      } else {
        setStep('code');
        setMessage('If this address is registered, a verification code has been sent.');
      }
    } catch (error) {
      setMessage(error instanceof ApiError && error.status === 404
        ? 'If this address is registered, a verification code will be sent.'
        : error instanceof Error ? error.message : 'Could not request a reset code.');
      setEmail(inputEmail.trim());
    } finally {
      setBusy(false);
    }
  });

  const submitCode = resetForm.handleSubmit(async ({ otp, newPassword }) => {
    setBusy(true);
    setMessage('');
    try {
      await resetPassword({ email, otp, newPassword });
      router.replace('/(auth)/login');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Password reset failed.');
    } finally {
      setBusy(false);
    }
  });

  return (
    <Screen>
      <PageHeader title={step === 'email' ? 'Reset password' : 'Enter your code'} subtitle="We’ll help you get back into your account securely." />
      <Card>
        {step === 'email' ? (
          <>
            <Controller control={emailForm.control} name="email" render={({ field }) => (
              <Field label="Email" value={field.value} onChangeText={field.onChange} placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
            )} />
            <FormError message={emailForm.formState.errors.email?.message} />
            <Button label="Send reset code" onPress={submitEmail} loading={busy} />
          </>
        ) : (
          <>
            <Text style={{ color: colors.textMuted }}>Code sent to {email}</Text>
            <Controller control={resetForm.control} name="otp" render={({ field }) => (
              <Field label="6-digit code" value={field.value} onChangeText={field.onChange} placeholder="000000" keyboardType="number-pad" />
            )} />
            <FormError message={resetForm.formState.errors.otp?.message} />
            <Controller control={resetForm.control} name="newPassword" render={({ field }) => (
              <Field label="New password" value={field.value} onChangeText={field.onChange} placeholder="At least 6 characters" secureTextEntry autoComplete="new-password" />
            )} />
            <FormError message={resetForm.formState.errors.newPassword?.message} />
            <Button label="Update password" onPress={submitCode} loading={busy} />
          </>
        )}
        {message ? <Feedback message={message} kind={message.includes('not configured') ? 'error' : 'info'} /> : null}
      </Card>
    </Screen>
  );
}

