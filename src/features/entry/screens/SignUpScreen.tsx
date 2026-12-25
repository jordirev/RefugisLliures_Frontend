import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import type { RootStackParamList } from '../../../shell/navigation/types';
import { Body, Button, Column, Field, Footer, Header, Screen, SelectField, Steps, SubmitButton, SubmitError, spacing, useGoBack } from '../../../design-system';
import { useAuth } from '../../../contexts/AuthContext';
import { useTranslation } from '../../../hooks/useTranslation';
import { changeLanguage, LANGUAGES, type LanguageCode } from '../../../i18n';
import { formatBirthDateInput, MIN_AGE, parseBirthDate } from '../../../utils/ageUtils';
import { authErrorText } from '../../../utils/authErrors';
import { USERNAME_MAX } from '../../../utils/accountRules';
import { PasswordRules } from '../../shared/PasswordRules';
import { TermsNotice } from '../components/TermsNotice';
import { rememberPending } from '../useEmailVerification';
import { birthDateError, emailError, newPasswordError, usernameError } from '../../shared/validation';

const LANGUAGE_OPTIONS = Object.entries(LANGUAGES).map(([value, { nativeName }]) => ({ value: value as LanguageCode, label: nativeName }));

export function SignUpScreen() {
  const { t, i18n } = useTranslation();
  const navigation = useAppNavigation();
  const goBack = useGoBack();
  const { params } = useRoute<RouteProp<RootStackParamList, 'SignUp'>>();
  const { signup } = useAuth();
  const [step, setStep] = useState(params?.step === '2' ? 1 : 0);
  const [form, setForm] = useState({ username: '', birthDate: '', email: '', password: '' });
  const [errors, setErrors] = useState<Partial<Record<keyof typeof form, string | null>>>({});
  const set = (key: keyof typeof form) => (value: string) => setForm((current) => ({ ...current, [key]: value }));
  const language = i18n.language.slice(0, 2) as LanguageCode;

  const whoErrors = () => ({ username: usernameError(form.username, t), birthDate: birthDateError(form.birthDate, t) });
  const goNext = () => {
    const next = whoErrors();
    setErrors(next);
    if (!next.username && !next.birthDate) setStep(1);
  };
  const validate = () => {
    // Un enllaç pot obrir el segon pas directament, amb el primer buit
    const who = whoErrors();
    if (who.username || who.birthDate) {
      setErrors(who);
      setStep(0);
      return false;
    }
    const next = { email: emailError(form.email, t), password: newPasswordError(form.password, t) };
    setErrors(next);
    return !next.email && !next.password;
  };
  const submit = () => signup(form.email.trim(), form.password, form.username.trim(), language, parseBirthDate(form.birthDate) ?? undefined);
  const errorText = (error: any) => (error?.code === 'underage' ? t('entry.errors.underage', { age: MIN_AGE }) : authErrorText(t)(error));

  return (
    <Screen testID="signup-screen">
      <Header title={t('entry.signUp.title')} subtitle={t('entry.signUp.stepOf', { step: step + 1, total: 2 })} onBack={step === 0 ? goBack : () => setStep(0)} />
      <Steps current={step} steps={[{ label: t('entry.signUp.who'), onPress: () => setStep(0) }, { label: t('entry.signUp.access') }]} />
      <Body aboveFooter padding={styles.body}>
        {step === 0 ? (
          <>
            <Field testID="signup-username" label={t('entry.signUp.username')} hint={t('entry.signUp.usernameHint')} value={form.username} onChangeText={set('username')} error={errors.username} maxLength={USERNAME_MAX} autoComplete="username-new" />
            <Field testID="signup-birthdate" label={t('entry.signUp.birthDate')} hint={t('entry.signUp.birthHint', { age: MIN_AGE })} placeholder={t('entry.signUp.birthPlaceholder')} value={form.birthDate} onChangeText={(text) => set('birthDate')(formatBirthDateInput(text))} error={errors.birthDate} inputMode="numeric" autoComplete="birthdate-full" />
            <SelectField testID="signup-language" label={t('entry.signUp.language')} value={language} options={LANGUAGE_OPTIONS} onChange={changeLanguage} />
          </>
        ) : (
          <>
            <Field testID="signup-email" label={t('entry.email')} hint={t('entry.signUp.emailHint')} value={form.email} onChangeText={set('email')} error={errors.email} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
            <Column gap={spacing.s12}>
              <Field testID="signup-password" password label={t('entry.password')} value={form.password} onChangeText={set('password')} error={errors.password} autoComplete="new-password" textContentType="newPassword" />
              <PasswordRules password={form.password} />
            </Column>
            <SubmitError />
          </>
        )}
      </Body>
      <Footer vertical>
        {step === 0 ? (
          <Button testID="signup-next" label={t('entry.signUp.next')} onPress={goNext} />
        ) : (
          <>
            <TermsNotice prefix="createPrefix" />
            <SubmitButton
              testID="signup-submit"
              label={t('entry.signUp.submit')}
              validate={validate}
              action={submit}
              errorText={errorText}
              onDone={() => {
                rememberPending(form.email.trim(), form.password);
                navigation.navigate('VerifyEmail', { email: form.email.trim() });
              }}
            />
          </>
        )}
      </Footer>
    </Screen>
  );
}

const styles = StyleSheet.create({ body: { paddingHorizontal: spacing.s20, paddingTop: 22, paddingBottom: 22 } });
