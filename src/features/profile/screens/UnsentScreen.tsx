import React from 'react';
import { StyleSheet } from 'react-native';
import { Body, EmptyState, Header, Screen, spacing } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import { UnsentCards } from '../../shared/UnsentCards';
import { useUnsent } from '../../shared/useUnsent';

/** Tot el que aquest compte ha escrit i encara no és al servidor. */
export function UnsentScreen() {
  const { t } = useTranslation();
  const items = useUnsent();
  return (
    <Screen testID="unsent-screen">
      <Header title={t('unsent.title')} />
      <Body gap={spacing.s10} padding={styles.body}>
        {items.length ? <UnsentCards items={items} /> : <EmptyState icon={{ name: 'check', tone: 'accent' }} title={t('unsent.emptyTitle')} text={t('unsent.emptyText')} />}
      </Body>
    </Screen>
  );
}

const styles = StyleSheet.create({ body: { paddingTop: spacing.s12 } });
