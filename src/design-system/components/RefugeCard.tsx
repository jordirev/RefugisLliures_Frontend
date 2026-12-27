import React, { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { radius, spacing, type ConditionLevel } from '../tokens';
import { themed, useColors, useThemed } from '../theme';
import { Column, Icon, Press, Row, Text } from '../primitives';
import { Photo, type PhotoSource } from './Photo';
import { Altitude, ConditionLabel, Places } from './Labels';

export interface RefugeCardProps {
  id: string;
  name: string;
  place: string;
  altitude: string | null;
  places: number | null;
  condition: ConditionLevel | null;
  image: PhotoSource | number;
  extra?: string;
  extraTone?: 'accent' | 'danger';
  onPress?: (id: string) => void;
  right?: React.ReactNode;
  arrow?: boolean;
  testID?: string;
}

export const RefugeCard = memo(function RefugeCard({ id, name, place, altitude, places, condition, image, extra, extraTone = 'accent', onPress, right, arrow, testID }: RefugeCardProps) {
  const colors = useColors();
  const styles = useThemed(sheet);
  const content = (
    <>
      <Photo source={image} style={styles.image} transition={120} recyclingKey={id} />
      <Column flex={1} gap={3}>
        <Text variant="card" numberOfLines={2}>{name}</Text>
        {place ? <Text variant="small" tone="soft" numberOfLines={1}>{place}</Text> : null}
        <Row gap={spacing.s10} wrap style={styles.facts}>
          {altitude ? <Altitude text={altitude} /> : null}
          {places !== null ? <Places count={places} /> : null}
          <ConditionLabel level={condition} />
        </Row>
        {extra ? <Text variant="small" weight="semibold" tone={extraTone}>{extra}</Text> : null}
      </Column>
      {arrow ? <Icon name="chevronRight" size={20} color={colors.textSoft} /> : null}
    </>
  );
  const main = [styles.main, right ? null : styles.edge];
  return (
    <View style={styles.card}>
      {onPress ? (
        <Press testID={testID} feedback="fade" onPress={() => onPress(id)} accessibilityLabel={[name, place, altitude].filter(Boolean).join(', ')} style={main}>{content}</Press>
      ) : (
        <View style={main} testID={testID}>{content}</View>
      )}
      {right}
    </View>
  );
});

const sheet = themed((colors) => StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: radius.card },
  main: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: spacing.s12, paddingVertical: spacing.s10, paddingLeft: spacing.s10 },
  image: { width: 88, height: 88, borderRadius: radius.thumb, backgroundColor: colors.surfaceAccent },
  facts: { paddingTop: 3, rowGap: 2 },
  edge: { paddingRight: spacing.s12 },
}));
