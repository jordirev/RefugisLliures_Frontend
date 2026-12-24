import React from 'react';
import { StyleSheet } from 'react-native';
import { Body, Card, Column, DisclosureRow, Header, Rows, Screen, Text, spacing } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';

const L = 'termsAndConditions';
const P = `${L}.privacy`;

/** Cada apartat legal: el títol i els paràgrafs. Una parella és un punt amb el nom en negreta. */
type Paragraph = string | readonly [string, string];
interface Clause { id: string; body: readonly Paragraph[] }

const pair = (key: string): Paragraph => [`${key}.title`, `${key}.content`];
const TERMS: readonly Clause[] = [
  { id: 'acceptance', body: [`${L}.acceptance.content`] },
  { id: 'description', body: [`${L}.description.content`] },
  { id: 'permissions', body: [`${L}.permissions.intro`, pair(`${L}.permissions.location`), pair(`${L}.permissions.media`), pair(`${L}.permissions.network`)] },
  { id: 'responsibility', body: [`${L}.responsibility.content`] },
];
const PRIVACY: readonly Clause[] = [
  { id: 'controller', body: [`${P}.dataController.content`] },
  { id: 'collected', body: [`${P}.dataCollection.intro`, ...['identification', 'location', 'userContent', 'usage'].map((key) => pair(`${P}.dataCollection.${key}`))] },
  { id: 'usage', body: [`${P}.dataPurpose.intro`, `${P}.dataPurpose.point1`, `${P}.dataPurpose.point2`, `${P}.dataPurpose.point3`] },
  { id: 'thirdParty', body: [`${P}.thirdParties.intro`, ...['firebase', 'cloudflare', 'analytics'].map((key) => pair(`${P}.thirdParties.${key}`))] },
  { id: 'rights', body: [`${P}.rights.intro`, `${P}.rights.point1`, `${P}.rights.point2`, `${P}.rights.point3`] },
  { id: 'security', body: [`${P}.security.content`] },
];

function Clauses({ title, clauses }: { title: string; clauses: readonly Clause[] }) {
  const { t } = useTranslation();
  return (
    <Column gap={spacing.s8}>
      <Text variant="card">{title}</Text>
      <Card>
        <Rows>
          {clauses.map((clause) => (
            <DisclosureRow key={clause.id} testID={`legal-${clause.id}`} title={t(`legal.name.${clause.id}`)} subtitle={t(`legal.${clause.id}`)}>
              <Column gap={spacing.s8} style={styles.clause}>
                {clause.body.map((item) =>
                  typeof item === 'string' ? (
                    <Text key={item}>{t(item)}</Text>
                  ) : (
                    <Text key={item[0]}><Text weight="semibold">{t(item[0])}</Text> {t(item[1])}</Text>
                  ),
                )}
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
