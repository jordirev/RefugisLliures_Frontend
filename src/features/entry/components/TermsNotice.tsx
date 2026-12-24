import React from 'react';
import { StyleSheet } from 'react-native';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import { Text } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';

export function TermsNotice({ prefix }: { prefix: 'acceptPrefix' | 'createPrefix' }) {
  const { t } = useTranslation();
  const navigation = useAppNavigation();
  return (
    <Text variant="small" tone="soft" align="center">
      {`${t(`entry.${prefix}`)} `}
      <Text testID="open-terms" variant="small" tone="accent" style={styles.link} accessibilityRole="link" onPress={() => navigation.navigate('Terms')}>{t('entry.termsLink')}</Text>.
    </Text>
  );
}

const styles = StyleSheet.create({ link: { textDecorationLine: 'underline' } });
