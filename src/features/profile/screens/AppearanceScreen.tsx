import React from 'react';
import { StyleSheet } from 'react-native';
import { APPEARANCE_CHOICES, useAppearance } from '../../../contexts/AppearanceContext';
import { Body, Card, Header, ListRow, Rows, Screen, Text, spacing } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';

const ICONS = { auto: 'device', light: 'sun', dark: 'moon' } as const;

export function AppearanceScreen() {
  const { t } = useTranslation();
  const { choice, choose } = useAppearance();
  return (
    <Screen testID="appearance-screen">
      <Header title={t('prefs.appearance')} />
      <Body gap={spacing.s12} padding={styles.body}>
        <Card>
          <Rows>
            {APPEARANCE_CHOICES.map((item) => <ListRow key={item} testID={`appearance-${item}`} icon={ICONS[item]} title={t(`appearance.${item}`)} selected={choice === item} right={choice === item ? 'check' : null} onPress={() => choose(item)} />)}
          </Rows>
        </Card>
        <Text variant="small" tone="soft">{t('appearance.note')}</Text>
      </Body>
    </Screen>
  );
}

const styles = StyleSheet.create({ body: { paddingTop: spacing.s14 } });
