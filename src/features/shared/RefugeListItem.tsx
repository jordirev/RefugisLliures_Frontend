import React, { memo } from 'react';
import { View } from 'react-native';
import { HeartButton, Icon, RefugeCard, useColors } from '../../design-system';
import type { Location } from '../../models';
import { useTranslation } from '../../hooks/useTranslation';
import { formatAltitude } from '../../utils/numbers';
import { conditionOf, placeOf } from './refugeView';
import { useCover } from './useCover';
import { useSavedRefuge } from './useSavedRefuge';

interface RefugeListItemProps {
  refuge: Location;
  /** Substitueix el lloc: «Seira, a 2 km». */
  place?: string;
  extra?: string;
  extraTone?: 'accent' | 'danger';
  onPress?: (id: string) => void;
  withHeart?: boolean;
  right?: React.ReactNode;
  /** Porta a la fitxa des d'un formulari: una fletxa ho diu. */
  withArrow?: boolean;
  /** S'executa després de treure'l de desats, per poder-ho desfer. */
  onRemoved?: (refuge: Location) => void;
}

// El cor té marge propi: les dades poden arribar fins a la vora del dibuix
const HEART = { marginLeft: -12, marginRight: 8 };
const ARROW = { paddingHorizontal: 12 };

function Heart({ refuge, onRemoved }: { refuge: Location; onRemoved?: (refuge: Location) => void }) {
  const { saved, toggle } = useSavedRefuge(refuge.id);
  return <HeartButton testID={`save-${refuge.id}`} saved={saved} onToggle={() => { toggle(); if (saved) onRemoved?.(refuge); }} style={HEART} />;
}

function Arrow() {
  const colors = useColors();
  return <View style={ARROW}><Icon name="chevronRight" size={20} color={colors.textSoft} /></View>;
}

/** Un refugi en una llista, amb el cor si es pot desar. */
export const RefugeListItem = memo(function RefugeListItem({ refuge, place, extra, extraTone, onPress, withHeart, withArrow, right, onRemoved }: RefugeListItemProps) {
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
      right={right ?? (withArrow ? <Arrow /> : withHeart ? <Heart refuge={refuge} onRemoved={onRemoved} /> : undefined)}
    />
  );
});
