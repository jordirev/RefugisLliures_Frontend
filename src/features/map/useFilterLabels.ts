import { useCallback } from 'react';
import { useTranslation } from '../../hooks/useTranslation';
import { formatAltitude, formatNumber } from '../../utils/numbers';
import { ALTITUDE_LIMITS, PLACES_LIMITS, type ActiveFilter, type RefugeFilters } from './filters';

/** Text curt de cada filtre actiu: «4 tipus», «Xemeneia», «Fins a 2.400 m». */
export function useFilterLabels() {
  const { t, i18n } = useTranslation();
  const rangeLabel = useCallback((range: readonly [number, number], limits: readonly [number, number], format: (value: number) => string) => {
    const [from, to] = range;
    if (from === limits[0]) return t('explore.filter.pillUpTo', { value: format(to) });
    if (to === limits[1]) return t('explore.filter.pillFrom', { value: format(from) });
    return t('explore.filter.rangePlain', { from: format(from), to: format(to) });
  }, [t]);

  return useCallback((filter: ActiveFilter, filters: RefugeFilters): string => {
    switch (filter.kind) {
      case 'place':
        return filters.place ?? '';
      case 'kinds':
        return filters.kinds.length === 1 ? t(`kinds.${filters.kinds[0]}`) : t('explore.filter.pillKinds', { count: filters.kinds.length });
      case 'conditions':
        return filters.conditions.length === 1 ? t(`conditions.${filters.conditions[0]}`) : t('explore.filter.pillConditions', { count: filters.conditions.length });
      case 'altitude':
        return rangeLabel(filters.altitude, ALTITUDE_LIMITS, (value) => formatAltitude(value, i18n.language));
      case 'places':
        return t('explore.filter.pillPlaces', { value: rangeLabel(filters.places, PLACES_LIMITS, (value) => formatNumber(value, i18n.language)) });
      default:
        return t(`amenities.${filter.amenity}`);
    }
  }, [i18n.language, rangeLabel, t]);
}
