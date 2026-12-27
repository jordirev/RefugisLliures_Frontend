import React from 'react';
import { StyleSheet } from 'react-native';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import { Text } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';

export function TermsNotice({ prefix }: { prefix: 'acceptPrefix' | 'createPrefix' }) {
  const { t } = useTranslation();
  const navigation = useAppNavigation();
  const link = (testID: string, text: string) => (
    <Text testID={testID} variant="small" tone="accent" style={styles.link} accessibilityRole="link" onPress={() => navigation.navigate('Terms')}>{text}</Text>
  );
  return (
    <Text variant="small" tone="soft" align="center">
      {`${t(`entry.${prefix}`)} `}{link('open-terms', t('entry.termsLink'))}. {link('open-privacy', t('entry.privacyLink'))}.
    </Text>
  );
}

const styles = StyleSheet.create({ link: { textDecorationLine: 'underline' } });
