import React, { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Card, Icon, Photo, PhotoCaption, Press, Row, Tag, Text, spacing, themed, themes, useColors, useThemed } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import type { Location, Renovation } from '../../../models';
import { kindOf, placeOf } from '../../shared/refugeView';
import { useCover } from '../../shared/useCover';
import { useKnownRefuge } from '../../shared/useKnownRefuge';
import { descriptionOf, formatRange, isOver } from '../renovationView';
import { useRenovationPeople } from '../useRenovationPeople';
import { DateBlock } from './DateBlock';

function Cover({ refuge }: { refuge: Location }) {
  const cover = useCover(refuge);
  const isDrawing = typeof cover === 'number';
  return (
    <View style={[StyleSheet.absoluteFill, isDrawing && { backgroundColor: themes.light.kind[kindOf(refuge.type)].ground, paddingBottom: DRAWING_LIFT }]}>
      <Photo testID="renovation-cover" source={cover} recyclingKey={refuge.id} style={fill} />
    </View>
  );
}

const DRAWING_LIFT = 64;
const fill = { flex: 1 };

export const RenovationCard = memo(function RenovationCard({ renovation, uid, onPress }: { renovation: Renovation; uid?: string; onPress: (id: string) => void }) {
  const colors = useColors();
  const styles = useThemed(sheet);
  const { t, i18n } = useTranslation();
  const { refuge } = useKnownRefuge(renovation.refuge_id, { summary: true });
  const people = useRenovationPeople()(renovation);
  const role = isOver(renovation) ? null : renovation.creator_uid === uid ? t('reform.organising') : uid && people.includes(uid) ? t('reform.joined') : null;
  const description = descriptionOf(renovation);
  const name = refuge?.name ?? '';
  return (
    <Card>
      <Press testID={`renovation-${renovation.id}`} onPress={() => onPress(renovation.id)} accessibilityLabel={[name, formatRange(renovation.ini_date, renovation.fin_date, i18n.language, t), t('reform.people', { count: people.length }), role].filter(Boolean).join(', ')} style={styles.card}>
        {refuge ? <Cover refuge={refuge} /> : null}
        <Row style={styles.top}>
          <DateBlock renovation={renovation} onPhoto />
          {role ? <Tag label={role} background={colors.surface} /> : null}
        </Row>
        <PhotoCaption>
          <Text variant="card" tone="onBrand" numberOfLines={2}>{name}</Text>
          <Row gap={spacing.s6}>
            <Text variant="small" tone="onBrand" numberOfLines={1} style={styles.place}>{refuge ? placeOf(refuge) : ''}</Text>
            <View style={styles.whole}><Icon name="users" size={17} color={colors.textOnBrand} /></View>
            <Text variant="small" tone="onBrand" style={styles.whole}>{t('reform.people', { count: people.length })}</Text>
          </Row>
          {description ? <Text variant="small" tone="onBrand" numberOfLines={2} style={styles.what}>{description}</Text> : null}
        </PhotoCaption>
      </Press>
    </Card>
  );
});

const sheet = themed((colors) => StyleSheet.create({
  card: { minHeight: 236, justifyContent: 'space-between', backgroundColor: colors.surfaceAccent },
  top: { alignItems: 'flex-start', justifyContent: 'space-between', padding: spacing.s12, paddingBottom: 0 },
  place: { flexShrink: 1 },
  whole: { flexShrink: 0 },
  what: { paddingTop: 3 },
}));
