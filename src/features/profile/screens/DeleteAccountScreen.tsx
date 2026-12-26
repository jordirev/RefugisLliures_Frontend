import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import type { RootStackParamList } from '../../../shell/navigation/types';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import { Body, Button, Card, Column, Field, Footer, Header, Icon, Row, Screen, SubmitButton, SubmitError, Text, spacing, useColors, type IconName } from '../../../design-system';
import { useAuth } from '../../../contexts/AuthContext';
import { useTranslation } from '../../../hooks/useTranslation';
import { sessionRepository } from '../../../repositories';
import { authErrorText } from '../../../utils/authErrors';
import { forgetAccountData } from '../../shared/accountData';
import { useProfileSummary } from '../useProfileSummary';
import { isWrongPassword } from '../wrongPassword';

/** Abans d'esborrar res: què s'hi perd, i que tancar la sessió ja serveix per marxar una temporada. */
function Before() {
  const colors = useColors();
  const { t } = useTranslation();
  const navigation = useAppNavigation();
  const { logout } = useAuth();
  const { stats, organising } = useProfileSummary();
  const items: { icon: IconName; text: string }[] = [
    { icon: 'heart', text: t('removeAccount.savedVisited', { saved: stats.saved, visited: stats.visited }) },
    { icon: 'chat', text: t('removeAccount.experiences', { count: stats.experiences }) },
    { icon: 'camera', text: t('removeAccount.photos', { count: stats.photos }) },
    ...(organising ? [{ icon: 'tools' as const, text: t('removeAccount.reforms', { count: organising }) }] : []),
  ];
  return (
    <Screen testID="delete-before">
      <Header title={t('removeAccount.title')} />
      <Body aboveFooter gap={22} padding={styles.before}>
        <Column gap={spacing.s10}>
          <Text variant="title" accessibilityRole="header">{t('removeAccount.beforeTitle')}</Text>
          <Text tone="soft">{t('removeAccount.beforeText')}</Text>
        </Column>
        <Card><Column style={styles.keep}>{items.map(({ icon, text }) => <Row key={icon} gap={spacing.s14} style={styles.keepRow}><Icon name={icon} size={22} color={colors.accentText} /><Text style={styles.flex}>{text}</Text></Row>)}</Column></Card>
        <Text weight="medium">{t('removeAccount.noProfit')}</Text>
        <SubmitError />
      </Body>
      <Footer vertical>
        <SubmitButton testID="delete-sign-out" label={t('removeAccount.signOut')} action={logout} />
        <Button testID="delete-continue" kind="neutral" label={t('removeAccount.continue')} onPress={() => navigation.push('DeleteAccount', { confirm: true })} />
      </Footer>
    </Screen>
  );
}

function Confirm() {
  const colors = useColors();
  const { t } = useTranslation();
  const { deleteAccount, firebaseUser } = useAuth();
  const uid = firebaseUser?.uid;
  const hasPassword = sessionRepository.usesPassword();
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const line = (icon: 'close' | 'check', text: string) => <Row key={text} gap={spacing.s12} align="flex-start"><Icon name={icon} size={19} color={icon === 'close' ? colors.danger : colors.accentText} strokeWidth={2.4} /><Text style={styles.flex}>{text}</Text></Row>;
  const submit = async () => {
    await deleteAccount(hasPassword ? password : undefined);
    if (uid) await forgetAccountData(uid);
  };
  const validate = () => {
    const next = hasPassword && !password ? t('changeMail.passwordRequired') : null;
    setError(next);
    return !next;
  };
  return (
    <Screen testID="delete-confirm">
      <Header title={t('removeAccount.title')} />
      <Body aboveFooter padding={styles.confirm}>
        <Column gap={spacing.s10}>
          <Text variant="card">{t('removeAccount.goneTitle')}</Text>
          <Card padded><Column gap={spacing.s14}>{(['profile', 'content', 'media', 'reforms'] as const).map((key) => line('close', t(`removeAccount.gone.${key}`)))}</Column></Card>
        </Column>
        <Column gap={spacing.s10}>
          <Text variant="card">{t('removeAccount.keptTitle')}</Text>
          <Card padded>{line('check', t('removeAccount.kept.proposals'))}</Card>
        </Column>
        {hasPassword ? <Field testID="delete-password" label={t('removeAccount.password')} password value={password} onChangeText={setPassword} error={error} autoComplete="current-password" /> : <Text tone="soft">{t('removeAccount.google')}</Text>}
        <SubmitError />
      </Body>
      <Footer vertical note={t('removeAccount.final')}>
        <SubmitButton
          testID="delete-submit"
          kind="danger"
          label={t('removeAccount.title')}
          validate={validate}
          action={submit}
          errorText={(failure) => {
            if (!isWrongPassword(failure)) return authErrorText(t)(failure);
            setError(t('changeMail.wrongPassword'));
            return null;
          }}
        />
      </Footer>
    </Screen>
  );
}

export function DeleteAccountScreen() {
  const { params } = useRoute<RouteProp<RootStackParamList, 'DeleteAccount'>>();
  // A l'adreça web el valor arriba com a text
  return params?.confirm ? <Confirm /> : <Before />;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  before: { paddingTop: 22 },
  confirm: { paddingTop: spacing.s14 },
  keep: { paddingVertical: spacing.s10, paddingHorizontal: spacing.s16 },
  keepRow: { minHeight: 44 },
});
