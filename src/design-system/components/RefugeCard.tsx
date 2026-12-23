import React, { memo } from 'react';
import { StyleSheet, View } from 'react-native';
import { Image, type ImageSource } from 'expo-image';
import { colors, radius, spacing, type ConditionLevel } from '../tokens';
import { Column, Press, Row, Text } from '../primitives';
import { Altitude, ConditionLabel, Places } from './Labels';

export interface RefugeCardProps {
  id: string;
  name: string;
  place: string;
  altitude: string | null;
  places: number | null;
  condition: ConditionLevel | null;
  image: ImageSource | number;
  /** Línia de sota: la data d'una visita o un avís. */
  extra?: string;
  extraTone?: 'accent' | 'danger';
  onPress?: (id: string) => void;
  right?: React.ReactNode;
  testID?: string;
}

/** Targeta de refugi, igual a la llista, als desats, a les reformes i al perfil. */
export const RefugeCard = memo(function RefugeCard({ id, name, place, altitude, places, condition, image, extra, extraTone = 'accent', onPress, right, testID }: RefugeCardProps) {
  const content = (
    <>
      <Image source={image} style={styles.image} contentFit="cover" transition={120} recyclingKey={id} />
      <Column flex={1} gap={3}>
        <Text variant="card" numberOfLines={2}>{name}</Text>
        {place ? <Text variant="small" tone="soft" numberOfLines={1}>{place}</Text> : null}
        <Row gap={spacing.s10} wrap style={styles.facts}>
          {altitude ? <Altitude text={altitude} /> : null}
          {places !== null ? <Places count={places} /> : null}
          {condition !== null ? <ConditionLabel level={condition} /> : null}
        </Row>
        {condition === null ? <ConditionLabel level={null} /> : null}
        {extra ? <Text variant="small" weight="semibold" tone={extraTone}>{extra}</Text> : null}
      </Column>
    </>
  );
  return (
    <View style={styles.card}>
      {onPress ? (
        <Press testID={testID} feedback="fade" onPress={() => onPress(id)} accessibilityLabel={[name, place, altitude].filter(Boolean).join(', ')} style={styles.main}>{content}</Press>
      ) : (
        <View style={styles.main} testID={testID}>{content}</View>
      )}
      {right ?? <View style={styles.edge} />}
    </View>
  );
});

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: radius.card },
  main: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: spacing.s12, paddingVertical: spacing.s10, paddingLeft: spacing.s10 },
  image: { width: 88, height: 88, borderRadius: radius.thumb, backgroundColor: colors.surfaceAccent },
  facts: { paddingTop: 3, rowGap: 2 },
  edge: { width: spacing.s12 },
});
