import React, { useDeferredValue, useMemo, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import { Altitude, Body, Column, IconButton, ListGroup, ListRow, Press, Row, Screen, Text, Photo, layout, radius, spacing, typography, useGoBack, useScreenInsets, themed, useColors, useThemed } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import type { Location } from '../../../models';
import { formatAltitude } from '../../../utils/numbers';
import { kindOf } from '../../shared/refugeView';
import { useCover } from '../../shared/useCover';
import { useExplorer } from '../ExplorerContext';
import { NO_FILTERS } from '../filters';
import { searchRefuges } from '../search';

function RefugeRow({ refuge, onPress }: { refuge: Location; onPress: () => void }) {
  const styles = useThemed(sheet);
  const { t, i18n } = useTranslation();
  const cover = useCover(refuge);
  return (
    <Press testID={`result-${refuge.id}`} feedback="fade" accessibilityLabel={refuge.name} onPress={onPress} style={styles.row}>
      <Photo source={cover} style={styles.image} />
      <Column flex={1} gap={1}>
        <Text weight="semibold">{refuge.name}</Text>
        <Text variant="small" tone="soft">{t(`kinds.${kindOf(refuge.type)}`)}</Text>
      </Column>
      {typeof refuge.altitude === 'number' ? <Altitude text={formatAltitude(refuge.altitude, i18n.language)} /> : null}
    </Press>
  );
}

export function SearchScreen() {
  const colors = useColors();
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  const navigation = useAppNavigation();
  const goBack = useGoBack();
  const { top } = useScreenInsets();
  const { all, recent, addRecent, removeRecent, setFilters, showArea } = useExplorer();
  const [query, setQuery] = useState('');
  const deferred = useDeferredValue(query);
  const { places, refuges } = useMemo(() => searchRefuges(all, deferred), [all, deferred]);
  const typed = deferred.trim().length >= 2;

  const openRefuge = (refuge: Location) => {
    addRecent(refuge.name);
    navigation.navigate('Refuge', { id: refuge.id });
  };
  const openPlace = (name: string, items: readonly Location[]) => {
    addRecent(name);
    setFilters({ ...NO_FILTERS, place: name });
    showArea(items);
    navigation.popTo('Tabs', { screen: 'Map', params: { mode: 'list' } });
  };

  return (
    <Screen testID="search-screen">
      <Row gap={spacing.s8} style={[styles.header, { paddingTop: top }]}>
        <IconButton testID="header-back" icon="arrowLeft" label={t('ds.back')} look="raised" onPress={goBack} />
        <View style={styles.box}>
          <TextInput testID="search-input" autoFocus value={query} onChangeText={setQuery} placeholder={t('explore.searchPlaceholder')} placeholderTextColor={colors.textSoft} accessibilityLabel={t('explore.search.title')} autoCorrect={false} returnKeyType="search" maxFontSizeMultiplier={1.4} style={styles.input} />
          {query ? <IconButton testID="search-clear" icon="close" label={t('explore.searchClear')} color={colors.textSoft} onPress={() => setQuery('')} /> : null}
        </View>
      </Row>
      <Body padding={styles.body}>
        {places.length ? (
          <ListGroup title={t('explore.search.places')}>
            {places.map((place) => (
              <ListRow key={place.name} testID={`place-${place.name}`} icon="pin" title={place.name} subtitle={t('explore.search.placeCount', { count: place.refuges.length, region: place.region }).replace(/, $/, '')} onPress={() => openPlace(place.name, place.refuges)} />
            ))}
          </ListGroup>
        ) : null}
        {refuges.length ? (
          <ListGroup title={t('explore.search.refuges')}>
            {refuges.map((refuge) => <RefugeRow key={refuge.id} refuge={refuge} onPress={() => openRefuge(refuge)} />)}
          </ListGroup>
        ) : null}
        {typed && !places.length && !refuges.length ? (
          <Column gap={spacing.s6}>
            <Text variant="figure">{t('explore.search.none', { query: deferred.trim() })}</Text>
            <Text tone="soft">{t('explore.search.noneText')}</Text>
          </Column>
        ) : null}
        {recent.length ? (
          <ListGroup title={t('explore.search.recent')}>
            {recent.map((item) => (
              <Row key={item} style={styles.recent}>
                <View style={styles.recentName}><ListRow testID={`recent-${item}`} icon="clock" title={item} right={null} onPress={() => setQuery(item)} /></View>
                <IconButton testID={`remove-recent-${item}`} icon="close" iconSize={18} label={t('explore.search.removeRecent', { query: item })} color={colors.textSoft} onPress={() => removeRecent(item)} />
              </Row>
            ))}
          </ListGroup>
        ) : null}
        {!typed && !recent.length ? <Text tone="soft">{t('explore.search.start')}</Text> : null}
      </Body>
    </Screen>
  );
}

const sheet = themed((colors) => StyleSheet.create({
  header: { width: '100%', maxWidth: layout.maxContentWidth, alignSelf: 'center', paddingHorizontal: layout.gutter, paddingBottom: spacing.s12 },
  box: { flex: 1, minWidth: 0, minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: spacing.s10, paddingLeft: 16, paddingRight: 2, borderRadius: radius.pill, borderWidth: 2, borderColor: colors.accent, backgroundColor: colors.surface },
  input: { ...typography.body, lineHeight: undefined, flex: 1, minWidth: 0, height: 48, padding: 0, color: colors.text, outlineStyle: 'none' } as any,
  body: { paddingTop: spacing.s10, paddingBottom: spacing.s24 },
  row: { minHeight: 64, flexDirection: 'row', alignItems: 'center', gap: spacing.s12, paddingVertical: spacing.s8, paddingLeft: spacing.s10, paddingRight: spacing.s16 },
  recent: { paddingRight: spacing.s6 },
  recentName: { flex: 1, minWidth: 0 },
  image: { width: 48, height: 48, borderRadius: radius.thumb, backgroundColor: colors.surfaceAccent },
}));
