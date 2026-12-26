import React from 'react';
import { StyleSheet, View } from 'react-native';
import { CheckRow, Column, Grid, Text, ToggleTile, spacing, useColors } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import { AMENITIES } from '../../shared/refugeView';
import type { RefugeDraft } from '../refugeDraft';

type Value = Pick<RefugeDraft, 'amenities' | 'brokenWall'>;

export function AmenityPicker({ value, onChange, compact }: { value: Value; onChange: (value: Partial<Value>) => void; compact?: boolean }) {
  const colors = useColors();
  const { t } = useTranslation();
  const { amenities, brokenWall } = value;
  return (
    <Column gap={spacing.s16}>
      <Grid columns={3}>
        {AMENITIES.map(({ key, icon }) => (
          <ToggleTile key={key} testID={`amenity-${key}`} icon={icon} label={t(`amenities.${key}`)} selected={amenities.includes(key)} onPress={() => onChange({ amenities: amenities.includes(key) ? amenities.filter((item) => item !== key) : [...amenities, key] })} />
        ))}
      </Grid>
      <View style={styles.problem}>
        {!compact ? <Text variant="card">{t('newRefuge.problem')}</Text> : null}
        <CheckRow testID="broken-wall" title={t('newRefuge.brokenWall')} subtitle={t('newRefuge.brokenWallText')} checked={brokenWall} onToggle={() => onChange({ brokenWall: !brokenWall })} icon={{ name: 'warning', color: colors.warning }} />
      </View>
    </Column>
  );
}

const styles = StyleSheet.create({ problem: { gap: spacing.s10 } });
