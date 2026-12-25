import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import { Body, Button, Field, Footer, Header, Screen, SubmitButton, SubmitError, Text, spacing, useSnackbar } from '../../../design-system';
import { useAuth } from '../../../contexts/AuthContext';
import { sessionRepository } from '../../../repositories';
import { useTranslation } from '../../../hooks/useTranslation';
import { authErrorText } from '../../../utils/authErrors';
import { emailError } from '../../shared/validation';
import { isWrongPassword } from '../wrongPassword';

/** El correu d'un compte de Google és el de Google: per canviar-lo cal poder entrar d'una altra manera. */
function GoogleEmail() {
  const { t } = useTranslation();
  const navigation = useAppNavigation();
  const { firebaseUser } = useAuth();
  return (
    <Screen testID="google-email">
      <Header title={t('changeMail.title')} />
      <Body aboveFooter padding={styles.body}>
        <Text>{t('changeMail.current')} <Text weight="semibold">{firebaseUser?.email ?? ''}</Text>.</Text>
        <Text>{t('newPass.forEmail')}</Text>
      </Body>
      <Footer vertical>
        <Button testID="email-create-password" label={t('newPass.title')} onPress={() => navigation.replace('ChangePassword')} />
      </Footer>
    </Screen>
  );
}

function ChangeEmail() {
  const { t } = useTranslation();
  const navigation = useAppNavigation();
  const { show } = useSnackbar();
  const { firebaseUser, changeEmail } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string | null; password?: string | null }>({});
  const current = firebaseUser?.email ?? '';
  const next = email.trim();
  const validate = () => {
    const found = { email: emailError(email, t) ?? (next.toLowerCase() === current.toLowerCase() ? t('changeMail.same') : null), password: password ? null : t('changeMail.passwordRequired') };
    setErrors(found);
    return !found.email && !found.password;
  };
  return (
    <Screen testID="change-email">
      <Header title={t('changeMail.title')} />
      <Body aboveFooter padding={styles.body}>
        <Text>{t('changeMail.current')} <Text weight="semibold">{current}</Text>.</Text>
        <Field testID="new-email" label={t('changeMail.new')} value={email} onChangeText={setEmail} error={errors.email} hint={t('changeMail.newHint')} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
        <Field testID="email-password" label={t('changeMail.password')} password value={password} onChangeText={setPassword} error={errors.password} autoComplete="current-password" />
        <SubmitError />
      </Body>
      <Footer vertical>
        <SubmitButton
          testID="change-email-submit"
          label={t('changeMail.submit')}
          validate={validate}
          action={() => changeEmail(password, next)}
          errorText={(error) => {
            if (!isWrongPassword(error)) return authErrorText(t)(error);
            setErrors({ password: t('changeMail.wrongPassword') });
            return null;
          }}
          onDone={() => { show(t('changeMail.sent', { email: next })); navigation.goBack(); }}
        />
      </Footer>
    </Screen>
  );
}

export function ChangeEmailScreen() {
  return sessionRepository.usesPassword() ? <ChangeEmail /> : <GoogleEmail />;
}

const styles = StyleSheet.create({ body: { paddingTop: spacing.s14 } });
