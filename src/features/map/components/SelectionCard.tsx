import React from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import { Altitude, Button, Column, ConditionLabel, DangerMark, HeartButton, KindTag, Places, Press, Row, Text, Photo, duration, easeOut, radius, shadows, spacing, themed, useThemed } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import type { Location } from '../../../models';
import { formatAltitude } from '../../../utils/numbers';
import { useAvalancheRisk } from '../../shared/avalanches';
import { conditionOf, kindOf, placeOf } from '../../shared/refugeView';
import { useCover } from '../../shared/useCover';
import { useSavedRefuge } from '../../shared/useSavedRefuge';

/** Fitxa curta del refugi triat al mapa. */
export function SelectionCard({ refuge, onLayout }: { refuge: Location; onLayout: (height: number) => void }) {
  const styles = useThemed(sheet);
  const { t, i18n } = useTranslation();
  const navigation = useAppNavigation();
  const reduced = useReducedMotion();
  const { saved, toggle } = useSavedRefuge(refuge.id);
  const cover = useCover(refuge);
  const danger = useAvalancheRisk(refuge).zone?.level;
  const open = () => navigation.navigate('Refuge', { id: refuge.id });
  return (
    <Animated.View key={refuge.id} testID="selection-card" onLayout={(event) => onLayout(event.nativeEvent.layout.height)} style={[styles.card, reduced ? null : enterMotion]}>
      <Press feedback="fade" accessibilityLabel={refuge.name} accessibilityHint={t('explore.viewRefuge')} onPress={open} style={styles.main}>
        <Photo source={cover} style={styles.image} transition={duration.color} />
        <Column gap={spacing.s4} flex={1}>
          <Text variant="section" numberOfLines={2}>{refuge.name}</Text>
          <Text variant="small" tone="soft" numberOfLines={1}>{placeOf(refuge)}</Text>
          <Row gap={spacing.s12} style={styles.facts}>
            {typeof refuge.altitude === 'number' ? <Altitude text={formatAltitude(refuge.altitude, i18n.language)} /> : null}
            {typeof refuge.places === 'number' ? <Places count={refuge.places} /> : null}
          </Row>
          <Row gap={spacing.s8} wrap style={styles.tags}>
            <KindTag kind={kindOf(refuge.type)} />
            <ConditionLabel level={conditionOf(refuge)} />
            {danger ? <Row gap={spacing.s6}><DangerMark level={danger} size={22} /><Text variant="small" weight="medium">{t('avalanche.badge')}</Text></Row> : null}
          </Row>
        </Column>
      </Press>
      <Row gap={spacing.s8}>
        <View style={styles.flex}><Button testID="view-refuge" style={styles.open} label={t('explore.viewRefuge')} onPress={open} /></View>
        <HeartButton testID="selection-save" saved={saved} onToggle={toggle} size={48} style={styles.heart} />
      </Row>
    </Animated.View>
  );
}

const enterMotion = { animationName: { from: { transform: [{ translateY: 24 }], opacity: 0 } }, animationDuration: duration.card, animationTimingFunction: easeOut } as any;

const sheet = themed((colors) => StyleSheet.create({
  open: { minHeight: 48 },
  flex: { flex: 1 },
  card: { width: '100%', maxWidth: 480, gap: spacing.s12, padding: spacing.s12, borderRadius: radius.sheet, backgroundColor: colors.surface, boxShadow: shadows.high },
  main: { flexDirection: 'row', alignItems: 'center', gap: spacing.s14 },
  image: { width: 104, height: 104, borderRadius: radius.note, backgroundColor: colors.surfaceAccent },
  facts: { paddingTop: 2 },
  tags: { paddingTop: spacing.s4 },
  heart: { backgroundColor: colors.surfaceAccent },
}));
