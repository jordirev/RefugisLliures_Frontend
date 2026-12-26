import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import { Body, Column, EmptyState, Icon, Press, Row, Skeleton, Text, Photo, radius, spacing, themed, useColors, useThemed } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import type { ImageMetadata } from '../../../models';
import { formatMonthOf } from '../../../utils/dates';
import { useReload } from '../../shared/useReload';
import { ErrorState } from '../../shared/ErrorState';
import { isVideo, mediaSource } from '../../shared/refugeView';
import { useAuthor } from '../../shared/useAuthor';
import { UnsentCards } from '../../shared/UnsentCards';
import { useUndoableRemoval } from '../../shared/useUndoableRemoval';
import { useUnsent } from '../../shared/useUnsent';
import { groupPhotos, photoRows, type PhotoGroup } from '../photoGroups';
import { useRefugePhotos } from '../useRefugeSheet';
import { SourceTag } from './SourceTag';

function PhotoTile({ photo, height, refugeId }: { photo: ImageMetadata; height: number; refugeId: string }) {
  const colors = useColors();
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  const navigation = useAppNavigation();
  const { name } = useAuthor(photo.creator_uid);
  const video = isVideo(photo);
  return (
    <View style={styles.photo}>
      <Press testID={`photo-${photo.key}`} accessibilityLabel={t(video ? 'photo.altVideo' : 'photo.alt', { name })} onPress={() => navigation.navigate('PhotoViewer', { refugeId, photoKey: photo.key })}>
        {/* Un vídeo antic sense miniatura no té res per ensenyar: queda la marca de reproduir */}
        <Photo source={video && !photo.thumb_url ? undefined : mediaSource(photo)} style={[styles.image, { height }]} transition={150} />
        {video ? <View style={styles.play}><Icon name="play" size={13} color={colors.textOnBrand} fill={colors.textOnBrand} /></View> : null}
      </Press>
      <SourceTag url={photo.external_source_url} style={styles.source} />
    </View>
  );
}

export function PhotosSection({ refugeId }: { refugeId: string }) {
  const styles = useThemed(sheet);
  const { t, i18n } = useTranslation();
  const { photos: all, isLoading, isError, data, refetch } = useRefugePhotos(refugeId);
  const { hidden } = useUndoableRemoval();
  const pending = useUnsent((job) => job.kind === 'media' && job.refugeId === refugeId && !job.experienceId);
  const reload = useReload(['refugeMedia', refugeId]);
  const photos = all.filter((photo) => !hidden.has(photo.key));
  const titleOf = (group: PhotoGroup) => (group.kind === 'month' ? formatMonthOf(group.month, i18n.language) : t(`photo.season.${group.season}`, { year: group.year }));
  if (isError && !data && !pending.length) return <ErrorState title={t('state.errorGeneric')} onRetry={refetch} />;
  return (
    <Body reload={reload} aboveFooter gap={20} padding={styles.body}>
      {isLoading ? <Column gap={spacing.s6}><Skeleton width="100%" height={200} rounded={radius.note} /><Row gap={spacing.s6}><View style={styles.photo}><Skeleton width="100%" height={140} rounded={radius.note} /></View><View style={styles.photo}><Skeleton width="100%" height={140} rounded={radius.note} /></View></Row></Column> : null}
      <UnsentCards atRefuge items={pending} />
      {!isLoading && !photos.length && !pending.length ? <EmptyState icon={{ name: 'camera', tone: 'accent' }} title={t('photo.emptyTitle')} text={t('photo.emptyText')} /> : null}
      {groupPhotos(photos).map((group) => {
        const rows = photoRows(group.photos);
        return (
          <Column key={group.id} gap={spacing.s6}>
            <Row gap={spacing.s8}>
              <Text variant="card" style={styles.flex}>{titleOf(group)}</Text>
              <Text variant="small" tone="soft" numeric>{group.photos.length}</Text>
            </Row>
            {rows.map((row) => (
              <Row key={row[0].key} gap={spacing.s6}>
                {row.map((photo) => <PhotoTile key={photo.key} photo={photo} refugeId={refugeId} height={row.length === 2 && rows.length > 1 ? 140 : 200} />)}
              </Row>
            ))}
          </Column>
        );
      })}
    </Body>
  );
}

const sheet = themed((colors) => StyleSheet.create({
  flex: { flex: 1 },
  body: { paddingTop: spacing.s16, paddingBottom: spacing.s8 },
  photo: { flex: 1, minWidth: 0 },
  image: { width: '100%', borderRadius: radius.note, backgroundColor: colors.surfaceAccent },
  source: { position: 'absolute', right: spacing.s8, top: spacing.s8, maxWidth: '88%' },
  play: { position: 'absolute', left: spacing.s8, bottom: spacing.s8, width: 34, height: 26, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill, backgroundColor: colors.scrim },
}));
