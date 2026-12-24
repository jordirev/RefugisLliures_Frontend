import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import type { RootStackParamList } from '../../../shell/navigation/types';
import { Body, Button, Column, Note, Screen, SubmitButton, SubmitError, Text, spacing } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import { authErrorText } from '../../../utils/authErrors';
import { EntryHero } from '../components/EntryHero';
import { NotVerifiedError, useEmailVerification } from '../useEmailVerification';

export function VerifyEmailScreen() {
  const { t } = useTranslation();
  const navigation = useAppNavigation();
  const { params } = useRoute<RouteProp<RootStackParamList, 'VerifyEmail'>>();
  const email = params?.email ?? '';
  const { confirm, resend, canCheck } = useEmailVerification();
  const [resent, setResent] = useState(false);
  const errorText = (error: any) => (error instanceof NotVerifiedError ? t('entry.errors.notVerified') : authErrorText(t)(error));

  return (
    <Screen testID="verify-screen">
      <Body gap={0} padding={styles.body}>
        <EntryHero height={300} icon="mail" title={t('entry.verify.title')} />
        <Column gap={spacing.s16} flex={1} style={styles.content}>
          <Text>{t('entry.verify.textBefore')} <Text weight="semibold">{email}</Text>{t('entry.verify.textAfter')}</Text>
          {resent ? <Note kind="success" text={t('entry.verify.resent', { email })} /> : <Note text={t('entry.verify.spam')} />}
          <SubmitError />
          <View style={styles.push} />
          <Column gap={spacing.s10}>
            {canCheck ? (
              <>
                <SubmitButton testID="verify-confirm" label={t('entry.verify.opened')} action={confirm} errorText={errorText} />
                <SubmitButton testID="verify-resend" kind="secondary" label={t('entry.verify.resend')} action={resend} errorText={errorText} onDone={() => setResent(true)} />
              </>
            ) : (
              <Button testID="verify-login" label={t('entry.signIn')} onPress={() => navigation.navigate('Login')} />
            )}
            <Button testID="verify-change" kind="plain" label={t('entry.verify.change')} onPress={() => navigation.navigate('SignUp', { step: '2' })} />
          </Column>
        </Column>
      </Body>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: 0, paddingTop: 0, paddingBottom: 0, maxWidth: undefined },
  content: { width: '100%', maxWidth: 600, alignSelf: 'center', paddingTop: 26, paddingHorizontal: spacing.s24, paddingBottom: spacing.s20 },
  push: { flex: 1 },
});
