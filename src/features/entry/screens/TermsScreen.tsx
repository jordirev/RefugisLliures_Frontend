import React from 'react';
import { StyleSheet } from 'react-native';
import { SUPPORT_EMAIL } from '../../../config/legal';
import { Body, Card, Column, DisclosureRow, Header, Rows, Screen, Text, spacing } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import { MIN_AGE } from '../../../utils/ageUtils';

/** Cada apartat i quants paràgrafs té. Si canvia què fa l'app amb les dades, cal canviar-ne el text i la data. */
const TERMS = { acceptance: 2, service: 3, permissions: 2, content: 4, reports: 3, mountain: 3, license: 2, changes: 2 } as const;
const PRIVACY = { controller: 1, collected: 6, location: 3, phone: 2, usage: 3, visible: 1, providers: 6, retention: 4, rights: 3, security: 2 } as const;
const VALUES = { age: MIN_AGE, email: SUPPORT_EMAIL };

function Clauses({ title, clauses }: { title: string; clauses: Readonly<Record<string, number>> }) {
  const { t } = useTranslation();
  return (
    <Column gap={spacing.s8}>
      <Text variant="card">{title}</Text>
      <Card>
        <Rows>
          {Object.entries(clauses).map(([id, paragraphs]) => (
            <DisclosureRow key={id} testID={`legal-${id}`} title={t(`legal.${id}.name`)} subtitle={t(`legal.${id}.summary`)}>
              <Column gap={spacing.s10} style={styles.clause}>
                {Array.from({ length: paragraphs }, (_, index) => <Text key={index}>{t(`legal.${id}.p${index + 1}`, VALUES)}</Text>)}
              </Column>
            </DisclosureRow>
          ))}
        </Rows>
      </Card>
    </Column>
  );
}

export function TermsScreen() {
  const { t } = useTranslation();
  return (
    <Screen testID="terms-screen">
      <Header title={t('legal.title')} subtitle={t('legal.updated')} />
      <Body padding={styles.body}>
        <Clauses title={t('legal.terms')} clauses={TERMS} />
        <Clauses title={t('legal.privacy')} clauses={PRIVACY} />
      </Body>
    </Screen>
  );
}

const styles = StyleSheet.create({ body: { paddingTop: spacing.s14 }, clause: { paddingHorizontal: spacing.s16, paddingBottom: spacing.s16 } });
