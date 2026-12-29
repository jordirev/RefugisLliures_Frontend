import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Body, Column, EmptyState, Row, Skeleton, Text, radius, spacing } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import { formatMonthOf } from '../../../utils/dates';
import { useReload } from '../../shared/useReload';
import { ErrorState } from '../../shared/ErrorState';
import { UnsentCards } from '../../shared/UnsentCards';
import { useUndoableRemoval } from '../../shared/useUndoableRemoval';
import { useUnsent } from '../../shared/useUnsent';
import { groupPhotos, type PhotoGroup } from '../../shared/photoGroups';
import { PhotoRows } from '../../shared/PhotoRows';
import { useRefugePhotos } from '../../shared/useRefugePhotos';

export function PhotosSection({ refugeId }: { refugeId: string }) {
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
      {groupPhotos(photos).map((group) => (
        <Column key={group.id} gap={spacing.s6}>
          <Row gap={spacing.s8}>
            <Text variant="card" style={styles.flex}>{titleOf(group)}</Text>
            <Text variant="small" tone="soft" numeric>{group.photos.length}</Text>
          </Row>
          <PhotoRows photos={group.photos} refugeId={refugeId} />
        </Column>
      ))}
    </Body>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  body: { paddingTop: spacing.s16, paddingBottom: spacing.s8 },
  photo: { flex: 1, minWidth: 0 },
});
