import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import { Body, Button, Column, Field, Screen, SubmitButton, SubmitError, Text, spacing } from '../../../design-system';
import { useAuth } from '../../../contexts/AuthContext';
import { useTranslation } from '../../../hooks/useTranslation';
import { formatBirthDateInput, MIN_AGE, parseBirthDate } from '../../../utils/ageUtils';
import { EntryHero } from '../components/EntryHero';
import { birthDateError } from '../../shared/validation';

export function AgeGateScreen() {
  const { t } = useTranslation();
  const navigation = useAppNavigation();
  const { confirmAge, logout } = useAuth();
  const [birthDate, setBirthDate] = useState('');
  const [error, setError] = useState<string | null>(null);
  const validate = () => {
    const next = birthDateError(birthDate, t);
    setError(next);
    return !next;
  };
  const errorText = (cause: any) => (cause?.code === 'underage' ? t('entry.errors.underage', { age: MIN_AGE }) : t('ds.submitFailed'));
  return (
    <Screen testID="agegate-screen">
      <Body gap={0} padding={styles.body}>
        <EntryHero height={272} logoWidth={110} title={t('entry.age.title')} />
        <Column gap={18} flex={1} style={styles.content}>
          <Text>{t('entry.age.text', { age: MIN_AGE })}</Text>
          <Field testID="agegate-date" label={t('entry.signUp.birthDate')} hint={t('entry.age.hint')} placeholder={t('entry.signUp.birthPlaceholder')} value={birthDate} onChangeText={(text) => setBirthDate(formatBirthDateInput(text))} error={error} inputMode="numeric" />
          <SubmitError />
          <View style={styles.push} />
          <Column gap={spacing.s10}>
            <SubmitButton testID="agegate-submit" label={t('entry.age.confirm')} validate={validate} action={() => confirmAge(parseBirthDate(birthDate)!)} errorText={errorText} />
            <SubmitButton testID="agegate-logout" kind="plain" label={t('entry.age.signOut')} action={logout} />
            <Button testID="agegate-delete" kind="plain" label={t('prefs.deleteAccount')} onPress={() => navigation.navigate('DeleteAccount', { confirm: true })} />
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
