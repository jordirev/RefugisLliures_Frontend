import React from 'react';
import { StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { Column, Press, Text, radius, spacing, themed, useThemed, type RefugeKind } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import { kindImage, KINDS } from '../../shared/refugeView';

export function KindPicker({ value, onChange }: { value: RefugeKind; onChange: (kind: RefugeKind) => void }) {
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  return (
    <Column gap={spacing.s8}>
      {KINDS.map((kind) => {
        const selected = kind === value;
        return (
          <Press key={kind} testID={`kind-${kind}`} accessibilityRole="radio" accessibilityState={{ checked: selected }} accessibilityLabel={`${t(`kinds.${kind}`)}. ${t(`refugePage.hint.${kind}`)}`} onPress={() => onChange(kind)} style={[styles.card, selected ? styles.selected : styles.unselected]}>
            <Image source={kindImage(kind)} style={styles.image} contentFit="cover" />
            <Column flex={1} gap={1}>
              <Text weight="semibold" tone={selected ? 'brand' : 'default'}>{t(`kinds.${kind}`)}</Text>
              <Text variant="small" tone="soft">{t(`refugePage.hint.${kind}`)}</Text>
            </Column>
          </Press>
        );
      })}
    </Column>
  );
}

const sheet = themed((colors) => StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.s14, borderRadius: radius.card, paddingRight: spacing.s16 },
  // El marc de 2 px no pot moure el contingut: es compensa amb el marge interior
  selected: { padding: 6, borderWidth: 2, borderColor: colors.accent, backgroundColor: colors.surfaceAccent },
  unselected: { padding: 7, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  image: { width: 60, height: 60, borderRadius: radius.field },
}));
