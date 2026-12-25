import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import type { RootStackParamList } from '../../../shell/navigation/types';
import { Body, Field, Footer, Header, Note, Screen, SubmitButton, SubmitError, Text, spacing } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import { sessionRepository } from '../../../repositories';
import { authErrorText } from '../../../utils/authErrors';
import { emailError } from '../../shared/validation';

export function ResetPasswordScreen() {
  const { t } = useTranslation();
  const { params } = useRoute<RouteProp<RootStackParamList, 'ResetPassword'>>();
  const [email, setEmail] = useState(params?.email ?? '');
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const validate = () => {
    const next = emailError(email, t);
    setError(next);
    return !next;
  };
  return (
    <Screen testID="reset-screen">
      <Header title={t('entry.reset.title')} />
      <Body aboveFooter padding={styles.body}>
        <Text tone="soft">{t('entry.reset.text')}</Text>
        <Field testID="reset-email" label={t('entry.email')} value={email} onChangeText={setEmail} error={error} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
        {sentTo ? <Note kind="success" text={t('entry.reset.sent', { email: sentTo })} /> : null}
        <SubmitError />
      </Body>
      <Footer vertical>
        <SubmitButton testID="reset-submit" label={t(sentTo ? 'entry.reset.again' : 'entry.reset.submit')} validate={validate} action={() => sessionRepository.sendPasswordReset(email.trim())} errorText={authErrorText(t)} onDone={() => setSentTo(email.trim())} />
      </Footer>
    </Screen>
  );
}

const styles = StyleSheet.create({ body: { paddingHorizontal: spacing.s20, paddingTop: spacing.s14 } });
