import React from 'react';
import { Linking, StyleSheet } from 'react-native';
import { Accordion, Body, Button, Card, Column, DisclosureRow, Header, ListRow, Rows, Screen, Text, spacing, useSnackbar } from '../../../design-system';
import { SUPPORT_EMAIL } from '../../../config/legal';
import { useTranslation } from '../../../hooks/useTranslation';

const QUESTIONS = [1, 2, 3, 4] as const;

export function HelpScreen() {
  const { t } = useTranslation();
  const { show } = useSnackbar();
  const write = () => Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(t('helpPage.mailSubject'))}`).catch(() => show(t('helpPage.mailFailed', { email: SUPPORT_EMAIL }), undefined, 'warning'));
  return (
    <Screen testID="help-screen">
      <Header title={t('helpPage.title')} />
      <Body gap={spacing.s16} padding={styles.body}>
        <Card>
          <Accordion><Rows>
            {QUESTIONS.map((number) => (
              <DisclosureRow key={number} testID={`question-${number}`} title={t(`helpPage.q${number}`)}>
                <Text tone="soft" style={styles.answer}>{t(`helpPage.a${number}`)}</Text>
              </DisclosureRow>
            ))}
          </Rows></Accordion>
        </Card>
        <Card><ListRow testID="help-112" icon="phone" tone="danger" title={t('helpPage.emergency')} subtitle={t('helpPage.emergencyText')} onPress={() => Linking.openURL('tel:112').catch(() => undefined)} /></Card>
        <Column gap={spacing.s4} style={styles.more}>
          <Text variant="section">{t('helpPage.moreTitle')}</Text>
          <Text tone="soft">{t('helpPage.moreText')}</Text>
        </Column>
        <Button testID="help-mail" icon="mail" label={t('helpPage.mail')} onPress={write} />
      </Body>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { flexGrow: 1, paddingTop: spacing.s14, paddingBottom: 28 },
  answer: { paddingHorizontal: spacing.s16, paddingBottom: spacing.s16 },
  more: { marginTop: 'auto' },
});
