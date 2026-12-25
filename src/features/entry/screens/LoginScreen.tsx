import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import { Body, Button, Column, Field, Note, Row, Screen, SubmitButton, SubmitError, Text, TextAction, spacing } from '../../../design-system';
import { useAuth } from '../../../contexts/AuthContext';
import { useTranslation } from '../../../hooks/useTranslation';
import { sessionRepository } from '../../../repositories';
import { authErrorText } from '../../../utils/authErrors';
import { useIsOffline } from '../../shared/useConnectivity';
import { EntryHero } from '../components/EntryHero';
import { GoogleMark } from '../components/GoogleMark';
import { TermsNotice } from '../components/TermsNotice';
import { rememberPending } from '../useEmailVerification';
import { emailError } from '../../shared/validation';
import { hasVerifiedEmail } from '../../../utils/verifiedSession';

export function LoginScreen() {
  const { t } = useTranslation();
  const navigation = useAppNavigation();
  const { login, loginWithGoogle, enterOfflineMode } = useAuth();
  const offline = useIsOffline();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string | null; password?: string | null }>({});

  const validate = () => {
    const next = { email: emailError(email, t), password: password ? null : t('entry.errors.password') };
    setErrors(next);
    return !next.email && !next.password;
  };
  const signIn = async () => {
    await login(email.trim(), password);
    const user = sessionRepository.currentUser();
    if (user && !hasVerifiedEmail(user)) {
      rememberPending(email.trim(), password);
      navigation.navigate('VerifyEmail', { email: email.trim() });
    }
  };

  return (
    <Screen testID="login-screen">
      <Body gap={0} padding={styles.body} alwaysBounceVertical={false}>
        <EntryHero fill height={200} logoWidth={132} title={t('entry.appName')} subtitle={t('entry.tagline')} />
        <Column gap={spacing.s16} style={styles.form}>
          <Column gap={spacing.s14}>
            <Field testID="login-email" label={t('entry.email')} placeholder={t('entry.emailPlaceholder')} value={email} onChangeText={setEmail} error={errors.email} keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="username" returnKeyType="next" />
            <Field testID="login-password" password label={t('entry.password')} value={password} onChangeText={setPassword} error={errors.password} autoComplete="current-password" textContentType="password" />
            <View style={styles.forgot}><TextAction testID="login-forgot" label={t('entry.forgot')} onPress={() => navigation.navigate('ResetPassword', { email: email.trim() })} /></View>
          </Column>
          <SubmitError />
          {offline ? <Note kind="warning" text={t('entry.offlineHint')} /> : null}
          <Column gap={spacing.s10}>
            <SubmitButton testID="login-submit" label={t('entry.signIn')} validate={validate} action={signIn} errorText={authErrorText(t)} />
            {offline ? <Button testID="login-offline" kind="surface" icon="download" label={t('entry.offlineEnter')} onPress={enterOfflineMode} /> : null}
            {sessionRepository.canUseGoogle() ? <SubmitButton testID="login-google" kind="surface" leading={<GoogleMark />} label={t('entry.google')} action={loginWithGoogle} errorText={authErrorText(t)} /> : null}
          </Column>
          <Column gap={spacing.s6}>
            <Row gap={spacing.s6} justify="center">
              <Text tone="soft">{t('entry.noAccount')}</Text>
              <TextAction testID="login-register" large label={t('entry.register')} onPress={() => navigation.navigate('SignUp')} />
            </Row>
            <TermsNotice prefix="acceptPrefix" />
          </Column>
        </Column>
      </Body>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: 0, paddingTop: 0, paddingBottom: 0, maxWidth: undefined },
  form: { width: '100%', maxWidth: 600, alignSelf: 'center', padding: spacing.s24, paddingBottom: spacing.s16 },
  forgot: { alignSelf: 'flex-end', marginTop: -10, marginBottom: -4 },
});
