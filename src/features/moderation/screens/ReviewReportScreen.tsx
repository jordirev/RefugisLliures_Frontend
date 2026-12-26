import React from 'react';
import { StyleSheet } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import type { RootStackParamList } from '../../../shell/navigation/types';
import { Column, Text, Photo, radius, spacing, themed, useThemed } from '../../../design-system';
import { useAdminState } from '../../../hooks/useIsAdmin';
import { useMediaReports, useResolveMediaReport } from '../../../hooks/useMediaModerationQuery';
import { useTranslation } from '../../../hooks/useTranslation';
import { isVideo, mediaSource } from '../../shared/refugeView';
import { useAuthor } from '../../shared/useAuthor';
import { useKnownRefuge } from '../../shared/useKnownRefuge';
import { useLastSeen } from '../../shared/useLastSeen';
import { VideoPlayer } from '../../shared/VideoPlayer';
import { DecisionForm, MissingReport } from '../components/DecisionForm';

/** Revisar una foto o un vídeo denunciats. Es veuen sencers: el motiu pot ser a la part que es retallaria. */
export function ReviewReportScreen() {
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  const { params } = useRoute<RouteProp<RootStackParamList, 'ReviewReport'>>();
  const admin = useAdminState();
  const isAdmin = admin === true;
  const { data: reports, isLoading } = useMediaReports('pending', isAdmin);
  const report = useLastSeen(isAdmin ? reports?.find((item) => item.id === params.id) : undefined);
  const { refuge } = useKnownRefuge(report?.refuge_id ?? undefined, { summary: true });
  const { name } = useAuthor(report?.media_creator_uid);
  const { mutateAsync: resolve } = useResolveMediaReport();
  if (!report) return <MissingReport about="photo" isLoading={admin === undefined || isLoading} />;
  return (
    <DecisionForm about="photo" subtitle={refuge?.name} onResolve={(action, statement) => resolve({ reportId: report.id, action, statement, refugeId: report.refuge_id ?? undefined, creatorUid: report.media_creator_uid })}>
      {report.media && isVideo(report.media)
        ? <VideoPlayer testID="reported-video" uri={report.media.url} style={styles.photo} />
        : <Photo testID="reported-photo" fit="contain" source={report.media ? mediaSource(report.media) : null} style={styles.photo} />}
      <Column gap={spacing.s2}>
        <Text variant="card">{`«${t(`report.reasons.${report.reason}`)}»`}</Text>
        {report.details ? <Text>{report.details}</Text> : null}
        <Text variant="small" tone="soft">{`${t('moderate.count', { count: report.reports_count ?? 1 })}. ${t('moderate.uploadedBy', { name })}.`}</Text>
      </Column>
    </DecisionForm>
  );
}

const sheet = themed((colors) => StyleSheet.create({ photo: { width: '100%', height: 320, borderRadius: radius.card, backgroundColor: colors.track } }));
