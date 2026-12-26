import React, { useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { StyleSheet } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { Body, Button, Chip, Column, ConditionPicker, Footer, Header, ImageChip, PackedRow, RangeSlider, Row, Screen, Text, TextAction, spacing, useGoBack } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import { formatAltitude, formatNumber } from '../../../utils/numbers';
import { AMENITIES, kindImage, KINDS, type AmenityKey } from '../../shared/refugeView';
import { useExplorer } from '../ExplorerContext';
import { ALTITUDE_LIMITS, filterRefuges, NO_FILTERS, PLACES_LIMITS, type RefugeFilters } from '../filters';

const toggled = <T,>(list: readonly T[], item: T): T[] => (list.includes(item) ? list.filter((other) => other !== item) : [...list, item]);
/** El que més es busca abans de sortir. La resta es veu a la fitxa. */
const FILTER_AMENITIES: readonly AmenityKey[] = ['eau', 'cheminee', 'poele', 'matelas', 'couvertures', 'bas_flancs', 'bois'];

export function FiltersScreen() {
  const { t, i18n } = useTranslation();
  const goBack = useGoBack();
  const { all, filters, setFilters } = useExplorer();
  // Esborrany: tornar enrere sense tocar «Mostrar» deixa els filtres com estaven
  const [draft, setDraft] = useState(filters);
  // El mapa la prepara abans que es toqui el botó: mentre no es veu, segueix els filtres que hi ha posats
  const focused = useIsFocused();
  useEffect(() => {
    if (!focused) setDraft(filters);
  }, [filters, focused]);
  // El recompte pot anar un pas enrere: el dit no ha d'esperar que es repassin tots els refugis
  const counted = useDeferredValue(draft);
  const count = useMemo(() => filterRefuges(all, counted).length, [all, counted]);
  const change = useCallback((next: Partial<RefugeFilters>) => setDraft((current) => ({ ...current, ...next })), []);
  const setAltitude = useCallback((altitude: [number, number]) => change({ altitude }), [change]);
  const setPlaces = useCallback((places: [number, number]) => change({ places }), [change]);

  const meters = (value: number) => formatAltitude(value, i18n.language);
  const [minPlaces, maxPlaces] = draft.places;
  const allPlaces = minPlaces === PLACES_LIMITS[0] && maxPlaces === PLACES_LIMITS[1];

  return (
    <Screen testID="filters-screen">
      <Header title={t('explore.filters')} right={<TextAction testID="filters-clear" label={t('explore.filter.clear')} onPress={() => setDraft(NO_FILTERS)} />} />
      <Body aboveFooter gap={26} padding={styles.body}>
        <Column gap={spacing.s10}>
          <Row gap={spacing.s8}>
            <Text variant="card" style={styles.flex}>{t('explore.filter.kind')}</Text>
            {draft.kinds.length ? null : <Text weight="semibold" tone="soft">{t('explore.filter.any')}</Text>}
          </Row>
          <PackedRow gap={spacing.s8}>
            {KINDS.map((kind) => <ImageChip key={kind} testID={`kind-${kind}`} label={t(`kinds.${kind}`)} image={kindImage(kind)} selected={draft.kinds.includes(kind)} onPress={() => change({ kinds: toggled(draft.kinds, kind) })} />)}
          </PackedRow>
        </Column>
        <Column gap={spacing.s10}>
          <Row gap={spacing.s8}>
            <Text variant="card" style={styles.flex}>{t('explore.filter.condition')}</Text>
            {draft.conditions.length ? null : <Text weight="semibold" tone="soft">{t('explore.filter.any')}</Text>}
          </Row>
          <ConditionPicker value={draft.conditions} onChange={(level) => change({ conditions: toggled(draft.conditions, level) })} />
        </Column>
        <RangeSlider
          label={t('explore.filter.altitude')}
          summary={t('explore.filter.range', { from: formatNumber(draft.altitude[0], i18n.language), to: formatNumber(draft.altitude[1], i18n.language) })}
          min={ALTITUDE_LIMITS[0]} max={ALTITUDE_LIMITS[1]} step={100} value={draft.altitude} onChange={setAltitude}
          minLabel={meters(ALTITUDE_LIMITS[0])} maxLabel={meters(ALTITUDE_LIMITS[1])} fromLabel={t('explore.filter.minAltitude')} toLabel={t('explore.filter.maxAltitude')}
        />
        <RangeSlider
          label={t('explore.filter.places')}
          summary={allPlaces ? t('explore.filter.all') : maxPlaces === PLACES_LIMITS[1] ? t('explore.filter.orMore', { count: minPlaces }) : t('explore.filter.rangePlain', { from: minPlaces, to: maxPlaces })}
          min={PLACES_LIMITS[0]} max={PLACES_LIMITS[1]} step={1} value={draft.places} onChange={setPlaces}
          minLabel="0" maxLabel={t('explore.filter.orMore', { count: PLACES_LIMITS[1] })} fromLabel={t('explore.filter.minPlaces')} toLabel={t('explore.filter.maxPlaces')}
        />
        <Column gap={spacing.s10}>
          <Text variant="card">{t('explore.filter.wanted')}</Text>
          <PackedRow gap={spacing.s8}>
            {FILTER_AMENITIES.map((key) => <Chip key={key} testID={`amenity-${key}`} icon={AMENITIES.find((item) => item.key === key)!.icon} label={t(`amenities.${key}`)} selected={draft.amenities.includes(key)} onPress={() => change({ amenities: toggled(draft.amenities, key) })} />)}
          </PackedRow>
        </Column>
      </Body>
      <Footer vertical>
        <Button testID="filters-apply" label={t('explore.filter.show', { count })} onPress={() => { setFilters(draft); goBack(); }} />
      </Footer>
    </Screen>
  );
}

const styles = StyleSheet.create({ flex: { flex: 1 }, body: { paddingHorizontal: spacing.s20, paddingTop: spacing.s14, paddingBottom: spacing.s8 } });
