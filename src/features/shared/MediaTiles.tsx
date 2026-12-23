import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { Column, Icon, Note, Press, Row, Spinner, Text, colors, layout, radius, spacing } from '../../design-system';
import { useTranslation } from '../../hooks/useTranslation';
import type { MediaPicker } from './useMediaPicker';

/** Fotos i vídeos triats, amb la casella per afegir-ne més. */
export function MediaTiles({ picker }: { picker: MediaPicker }) {
  const { t } = useTranslation();
  const { files, warnings, add, remove, isPreparing, isFull } = picker;
  return (
    <Column gap={spacing.s14}>
      <Row gap={spacing.s8} wrap>
        {files.map((file) => (
          <View key={file.uri} style={styles.tile}>
            {file.mediaType === 'video' ? <View style={[styles.image, styles.video]}><Icon name="play" size={28} color={colors.textOnBrand} fill={colors.textOnBrand} /></View> : <Image source={{ uri: file.uri }} style={styles.image} contentFit="cover" />}
            <Press accessibilityLabel={t('photo.remove')} onPress={() => remove(file.uri)} style={styles.remove}>
              <View style={styles.removeMark}><Icon name="close" size={15} color={colors.textOnBrand} strokeWidth={2.6} /></View>
            </Press>
          </View>
        ))}
        {!isFull ? (
          <Press testID="add-media" accessibilityLabel={t('photo.add')} onPress={add} disabled={isPreparing} style={[styles.tile, styles.add]}>
            {isPreparing ? <Spinner color={colors.accentText} /> : <Icon name="camera" size={26} color={colors.brandDark} />}
            <Text variant="small" weight="semibold" tone="brand">{t('photo.addShort')}</Text>
          </Press>
        ) : null}
      </Row>
      {warnings.map((warning) => <Note key={warning} kind="warning" text={warning} />)}
    </Column>
  );
}

const SIZE = 104;
const styles = StyleSheet.create({
  tile: { width: SIZE, height: SIZE },
  image: { width: SIZE, height: SIZE, borderRadius: radius.note, backgroundColor: colors.surfaceAccent },
  video: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.brandDark },
  remove: { position: 'absolute', right: 0, top: 0, width: layout.touch, height: layout.touch, alignItems: 'center', justifyContent: 'center' },
  removeMark: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.scrim },
  add: { alignItems: 'center', justifyContent: 'center', gap: spacing.s6, borderRadius: radius.note, backgroundColor: colors.surfaceAccent },
});
