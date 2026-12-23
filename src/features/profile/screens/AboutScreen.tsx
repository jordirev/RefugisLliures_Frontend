import React from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Body, Hero, IconButton, ListGroup, ListRow, Logo, Screen, Text, layout, spacing, useGoBack, useScreenInsets } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';

const SOURCES = [
  { name: 'pyrenees-refuges.com', url: 'https://www.pyrenees-refuges.com' },
  { name: 'refuges.info', url: 'https://www.refuges.info' },
];

export function AboutScreen() {
  const { t } = useTranslation();
  const goBack = useGoBack();
  const { top } = useScreenInsets();
  return (
    <Screen testID="about-screen">
      <StatusBar style="light" />
      <Hero height={284} top={<View style={[styles.back, { top }]}><IconButton testID="header-back" icon="arrowLeft" look="onDark" label={t('ds.back')} onPress={goBack} /></View>}>
        <Logo width={116} />
        <Text variant="title" tone="onBrand" accessibilityRole="header">Refugis Lliures</Text>
      </Hero>
      <Body gap={spacing.s24} padding={styles.body}>
        <Text style={styles.text}>{t('aboutPage.text')}</Text>
        <ListGroup title={t('aboutPage.sources')}>
          {SOURCES.map(({ name, url }) => <ListRow key={name} icon="globe" title={name} right="external" onPress={() => Linking.openURL(url).catch(() => undefined)} />)}
        </ListGroup>
        <Text variant="small" tone="soft">{t('aboutPage.warning')}</Text>
      </Body>
    </Screen>
  );
}

const styles = StyleSheet.create({
  back: { position: 'absolute', left: layout.gutter, zIndex: 1 },
  body: { paddingTop: 26 },
  text: { lineHeight: 24 },
});
