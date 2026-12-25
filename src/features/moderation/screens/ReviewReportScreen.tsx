import React from 'react';
import { StyleSheet } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import type { RootStackParamList } from '../../../shell/navigation/types';
import { Column, Text, Photo, radius, spacing, themed, useThemed } from '../../../design-system';
import { useMediaReports, useResolveMediaReport } from '../../../hooks/useMediaModerationQuery';
import { useTranslation } from '../../../hooks/useTranslation';
import { mediaSource } from '../../shared/refugeView';
import { useAuthor } from '../../shared/useAuthor';
import { useKnownRefuge } from '../../shared/useKnownRefuge';
import { DecisionForm, MissingReport, useLastSeen } from '../components/DecisionForm';

/** Revisar una foto denunciada. */
export function ReviewReportScreen() {
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  const { params } = useRoute<RouteProp<RootStackParamList, 'ReviewReport'>>();
  const { data: reports, isLoading } = useMediaReports('pending');
  const report = useLastSeen(reports?.find((item) => item.id === params.id));
  const { refuge } = useKnownRefuge(report?.refuge_id ?? undefined, { summary: true });
  const { name } = useAuthor(report?.media_creator_uid);
  const { mutateAsync: resolve } = useResolveMediaReport();
  if (!report) return <MissingReport about="photo" isLoading={isLoading} />;
  return (
    <DecisionForm about="photo" subtitle={refuge?.name} onResolve={(action, statement) => resolve({ reportId: report.id, action, statement, refugeId: report.refuge_id ?? undefined, creatorUid: report.media_creator_uid })}>
      <Photo source={report.media ? mediaSource(report.media) : null} style={styles.photo} />
      <Column gap={spacing.s2}>
        <Text variant="card">{`«${t(`report.reasons.${report.reason}`)}»`}</Text>
        {report.details ? <Text>{report.details}</Text> : null}
        <Text variant="small" tone="soft">{`${t('moderate.count', { count: report.reports_count ?? 1 })}. ${t('moderate.uploadedBy', { name })}.`}</Text>
      </Column>
    </DecisionForm>
  );
}

const sheet = themed((colors) => StyleSheet.create({ photo: { width: '100%', height: 230, borderRadius: radius.card, backgroundColor: colors.track } }));
