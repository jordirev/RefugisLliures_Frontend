import React, { memo } from 'react';
import { HeartButton, RefugeCard, VisitedButton } from '../../design-system';
import type { Location } from '../../models';
import { useTranslation } from '../../hooks/useTranslation';
import { formatAltitude } from '../../utils/numbers';
import { conditionOf, placeOf } from './refugeView';
import { useCover } from './useCover';
import { useSavedRefuge } from './useSavedRefuge';

interface RefugeListItemProps {
  refuge: Location;
  place?: string;
  extra?: string;
  extraTone?: 'accent' | 'danger';
  onPress?: (id: string) => void;
  withHeart?: boolean;
  right?: React.ReactNode;
  withArrow?: boolean;
  onRemoved?: (refuge: Location) => void;
  onUnmark?: (refuge: Location) => void;
}

const MARK = { marginLeft: -12, marginRight: 8 };

function Heart({ refuge, onRemoved }: { refuge: Location; onRemoved?: (refuge: Location) => void }) {
  const { saved, toggle } = useSavedRefuge(refuge.id);
  return <HeartButton testID={`save-${refuge.id}`} saved={saved} onToggle={() => { toggle(); if (saved) onRemoved?.(refuge); }} style={MARK} />;
}

function Visited({ refuge, onUnmark }: { refuge: Location; onUnmark: (refuge: Location) => void }) {
  const { t } = useTranslation();
  return <VisitedButton testID={`unvisit-${refuge.id}`} label={t('saved.unvisit', { name: refuge.name })} onPress={() => onUnmark(refuge)} style={MARK} />;
}

export const RefugeListItem = memo(function RefugeListItem({ refuge, place, extra, extraTone, onPress, withHeart, withArrow, right, onRemoved, onUnmark }: RefugeListItemProps) {
  const { i18n } = useTranslation();
  const cover = useCover(refuge);
  return (
    <RefugeCard
      testID={`refuge-${refuge.id}`}
      id={refuge.id}
      name={refuge.name}
      place={place ?? placeOf(refuge)}
      altitude={typeof refuge.altitude === 'number' ? formatAltitude(refuge.altitude, i18n.language) : null}
      places={refuge.places ?? null}
      condition={conditionOf(refuge)}
      image={cover}
      extra={extra}
      extraTone={extraTone}
      onPress={onPress}
      arrow={withArrow}
      right={right ?? (withHeart ? <Heart refuge={refuge} onRemoved={onRemoved} /> : onUnmark ? <Visited refuge={refuge} onUnmark={onUnmark} /> : undefined)}
    />
  );
});
