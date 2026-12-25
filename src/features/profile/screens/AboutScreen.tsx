import React from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { Body, Card, Column, Hero, IconButton, ListGroup, ListRow, Logo, Press, Screen, Text, layout, spacing, useGoBack, useScreenInsets } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import { LicenseMarks } from '../components/LicenseMarks';

const SOURCES = [
  { name: 'pyrenees-refuges.com', url: 'https://www.pyrenees-refuges.com' },
  { name: 'refuges.info', url: 'https://www.refuges.info' },
  // Les seves condicions demanen citar-lo, amb Copernicus i un enllaç
  { name: 'Open-Meteo', url: 'https://open-meteo.com', about: 'aboutPage.altitudes' },
];

/** La mateixa del fitxer LICENSE del projecte. Les dades dels refugis i els mapes tenen la seva. */
const LICENSE = { name: 'Creative Commons BY-NC-SA 4.0', url: 'https://creativecommons.org/licenses/by-nc-sa/4.0/deed' };

export function AboutScreen() {
  const { t } = useTranslation();
  const goBack = useGoBack();
  const { top } = useScreenInsets();
  return (
    <Screen testID="about-screen">
      <Hero height={284} top={<View style={[styles.back, { top }]}><IconButton testID="header-back" icon="arrowLeft" look="onDark" label={t('ds.back')} onPress={goBack} /></View>}>
        <Logo width={116} />
        <Text variant="title" tone="onBrand" accessibilityRole="header">Refugis Lliures</Text>
      </Hero>
      <Body gap={spacing.s24} padding={styles.body}>
        <Text style={styles.text}>{t('aboutPage.text')}</Text>
        <ListGroup title={t('aboutPage.sources')}>
          {SOURCES.map(({ name, url, about }) => <ListRow key={name} icon="globe" title={name} subtitle={about ? t(about) : undefined} right="external" onPress={() => Linking.openURL(url).catch(() => undefined)} />)}
        </ListGroup>
        <Column gap={spacing.s8}>
          <Text variant="card">{t('aboutPage.license')}</Text>
          <Card>
            <Press testID="open-license" feedback="fade" accessibilityRole="link" accessibilityLabel={`${LICENSE.name}. ${t('aboutPage.licenseText')}`} onPress={() => Linking.openURL(LICENSE.url).catch(() => undefined)} style={styles.license}>
              <LicenseMarks />
              <Text weight="medium">{LICENSE.name}</Text>
              <Text variant="small" tone="soft">{t('aboutPage.licenseText')}</Text>
            </Press>
          </Card>
        </Column>
        <Text variant="small" tone="soft">{t('aboutPage.warning')}</Text>
      </Body>
    </Screen>
  );
}

const styles = StyleSheet.create({
  back: { position: 'absolute', left: layout.gutter, zIndex: 1 },
  body: { paddingTop: 26 },
  text: { lineHeight: 24 },
  license: { padding: spacing.s16, gap: spacing.s8 },
});
