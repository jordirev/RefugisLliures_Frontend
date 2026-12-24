import React from 'react';
import { useRoute, type RouteProp } from '@react-navigation/native';
import type { RootStackParamList } from '../../../shell/navigation/types';
import { Card, Column, Text, spacing } from '../../../design-system';
import { useResolveTextReport } from '../../../hooks/useMediaModerationQuery';
import { useTranslation } from '../../../hooks/useTranslation';
import { useAuthor } from '../../shared/useAuthor';
import { DecisionForm, MissingReport, useLastSeen } from '../components/DecisionForm';
import { reasonKey } from '../reportReasons';
import { useReportQueue } from '../useReportQueue';

/** Revisar una experiència, un dubte o una resposta denunciats. */
export function ReviewTextScreen() {
  const { t } = useTranslation();
  const { params } = useRoute<RouteProp<RootStackParamList, 'ReviewText'>>();
  const { items, isLoading } = useReportQueue();
  const item = useLastSeen(items.find((entry) => entry.kind === 'text' && entry.id === params.id));
  const report = item?.kind === 'text' ? item.report : undefined;
  const { name } = useAuthor(report?.content_creator_uid);
  const { mutateAsync: resolve } = useResolveTextReport();
  if (!item || !report) return <MissingReport about="text" isLoading={isLoading} />;
  const gone = report.current_text === null;
  const edited = !gone && report.current_text !== report.text;
  return (
    <DecisionForm
      about="text"
      subtitle={report.refuge_name ?? undefined}
      consequence={gone ? undefined : t(`moderate.text.consequence.${report.content_type}`)}
      onResolve={(action, statement) => resolve({ reportId: report.id, action, statement, contentType: report.content_type, refugeId: report.refuge_id ?? undefined, creatorUid: report.content_creator_uid })}
    >
      <Card padded>
        <Column gap={spacing.s8}>
          <Text variant="small" tone="soft">{t(`report.subject.${report.content_type}`, { name })}</Text>
          <Text testID="reported-text">{report.text || t('moderate.text.unavailable')}</Text>
        </Column>
      </Card>
      {gone ? <Text variant="small" tone="soft">{t('moderate.text.deleted')}</Text> : null}
      {edited ? (
        <Card padded>
          <Column gap={spacing.s8}>
            <Text variant="small" tone="soft">{t('moderate.text.edited')}</Text>
            <Text testID="current-text">{report.current_text}</Text>
          </Column>
        </Card>
      ) : null}
      <Column gap={spacing.s2}>
        <Text variant="card">{`«${t(reasonKey(report.reason, 'text'))}»`}</Text>
        {report.details ? <Text>{report.details}</Text> : null}
        <Text variant="small" tone="soft">{`${t('moderate.count', { count: item.count })}.`}</Text>
      </Column>
    </DecisionForm>
  );
}
