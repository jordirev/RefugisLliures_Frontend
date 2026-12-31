import React from 'react';
import { Button, Column, Skeleton, Text, radius, spacing } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import type { Renovation } from '../../../models';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import { ErrorState } from '../../shared/ErrorState';
import { PhotoRows } from '../../shared/PhotoRows';
import { UnsentCards } from '../../shared/UnsentCards';
import { useRefugePhotos } from '../../shared/useRefugePhotos';
import { useUnsent } from '../../shared/useUnsent';

export function RenovationPhotos({ renovation: { id, refuge_id: refugeId }, canAdd }: { renovation: Renovation; canAdd: boolean }) {
  const { t } = useTranslation();
  const navigation = useAppNavigation();
  const { photos, data, isLoading, isError, refetch } = useRefugePhotos(refugeId, id);
  const pending = useUnsent((job) => job.kind === 'media' && job.renovationId === id);
  const failed = isError && !data;
  if (!canAdd && !failed && !isLoading && !photos.length) return null;
  return (
    <Column gap={spacing.s10}>
      <Text variant="section">{t('reform.photos')}</Text>
      {isLoading ? <Skeleton width="100%" height={200} rounded={radius.note} /> : null}
      {failed ? <ErrorState title={t('state.errorGeneric')} onRetry={refetch} /> : null}
      <UnsentCards atRefuge items={pending} />
      {photos.length ? <Column gap={spacing.s6}><PhotoRows photos={photos} refugeId={refugeId} renovationId={id} /></Column> : null}
      {canAdd && data && !photos.length && !pending.length ? <Text tone="soft">{t('reform.photosAsk')}</Text> : null}
      {canAdd ? <Button testID="add-renovation-photos" icon="camera" kind={photos.length ? 'secondary' : 'primary'} label={t('photo.add')} onPress={() => navigation.navigate('UploadPhotos', { refugeId, renovationId: id })} /> : null}
    </Column>
  );
}
