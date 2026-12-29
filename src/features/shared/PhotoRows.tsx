import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon, Photo, Press, Row, radius, spacing, themed, useColors, useThemed } from '../../design-system';
import { useTranslation } from '../../hooks/useTranslation';
import type { ImageMetadata } from '../../models';
import { useAppNavigation } from '../../shell/navigation/useAppNavigation';
import { photoRows } from './photoGroups';
import { RenovationTag, SourceTag } from './PhotoTags';
import { isVideo, mediaSource } from './refugeView';
import { useAuthor } from './useAuthor';

function PhotoTile({ photo, height, refugeId, renovationId }: { photo: ImageMetadata; height: number; refugeId: string; renovationId?: string }) {
  const colors = useColors();
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  const navigation = useAppNavigation();
  const { name } = useAuthor(photo.creator_uid);
  const video = isVideo(photo);
  return (
    <View style={styles.photo}>
      <Press testID={`photo-${photo.key}`} accessibilityLabel={t(video ? 'photo.altVideo' : 'photo.alt', { name })} onPress={() => navigation.navigate('PhotoViewer', { refugeId, photoKey: photo.key, ...(renovationId ? { renovationId } : null) })}>
        <Photo source={video && !photo.thumb_url ? undefined : mediaSource(photo)} style={[styles.image, { height }]} transition={150} />
        {video ? <View style={styles.play}><Icon name="play" size={13} color={colors.textOnBrand} fill={colors.textOnBrand} /></View> : null}
      </Press>
      <SourceTag url={photo.external_source_url} style={styles.tag} />
      {renovationId ? null : <RenovationTag short id={photo.renovation_id} style={styles.tag} />}
    </View>
  );
}

export function PhotoRows({ photos, refugeId, renovationId }: { photos: readonly ImageMetadata[]; refugeId: string; renovationId?: string }) {
  const rows = photoRows(photos);
  return (
    <>
      {rows.map((row) => (
        <Row key={row[0].key} gap={spacing.s6}>
          {row.map((photo) => <PhotoTile key={photo.key} photo={photo} refugeId={refugeId} renovationId={renovationId} height={row.length === 2 && rows.length > 1 ? 140 : 200} />)}
        </Row>
      ))}
    </>
  );
}

const sheet = themed((colors) => StyleSheet.create({
  photo: { flex: 1, minWidth: 0 },
  image: { width: '100%', borderRadius: radius.note, backgroundColor: colors.surfaceAccent },
  tag: { position: 'absolute', right: spacing.s8, top: spacing.s8, maxWidth: '88%' },
  play: { position: 'absolute', left: spacing.s8, bottom: spacing.s8, width: 34, height: 26, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.scrim },
}));
