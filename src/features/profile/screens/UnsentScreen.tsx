import React from 'react';
import { StyleSheet } from 'react-native';
import { Body, Column, EmptyState, Header, Screen, SectionHeader, Text, spacing } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import { UnsentCards } from '../../shared/UnsentCards';
import { useUnsent } from '../../shared/useUnsent';

export function UnsentScreen() {
  const { t } = useTranslation();
  const items = [...useUnsent()].reverse();
  const sections = [
    { title: 'unsent.uploading', text: 'unsent.uploadingText', items: items.filter((item) => item.sending) },
    { title: 'unsent.queueTitle', text: 'unsent.waitingText', items: items.filter((item) => !item.sending && !item.failed) },
    { title: 'unsent.failed', text: 'unsent.failedText', items: items.filter((item) => !item.sending && item.failed) },
  ].filter((section) => section.items.length);
  return (
    <Screen testID="unsent-screen">
      <Header title={t('unsent.title')} />
      <Body gap={spacing.s28} padding={styles.body}>
        {sections.length ? sections.map((section) => (
          <Column key={section.title} gap={spacing.s10}>
            <Column gap={spacing.s2}>
              <SectionHeader title={t(section.title)} />
              <Text variant="small" tone="soft">{t(section.text)}</Text>
            </Column>
            <UnsentCards inQueue items={section.items} />
          </Column>
        )) : <EmptyState icon={{ name: 'check', tone: 'accent' }} title={t('unsent.emptyTitle')} text={t('unsent.emptyText')} />}
      </Body>
    </Screen>
  );
}

const styles = StyleSheet.create({ body: { paddingTop: spacing.s12 } });
