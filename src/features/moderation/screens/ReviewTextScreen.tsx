import React from 'react';
import { useRoute, type RouteProp } from '@react-navigation/native';
import type { RootStackParamList } from '../../../shell/navigation/types';
import { Card, Column, Text, spacing } from '../../../design-system';
import { useResolveTextReport } from '../../../hooks/useMediaModerationQuery';
import { useTranslation } from '../../../hooks/useTranslation';
import { useAuthor } from '../../shared/useAuthor';
import { useLastSeen } from '../../shared/useLastSeen';
import { DecisionForm, MissingReport } from '../components/DecisionForm';
import { complaintsOf, versionsOf } from '../reportQueue';
import { reasonKey } from '../reportReasons';
import { useReportQueue } from '../useReportQueue';

/** Revisar una experiència, un dubte o una resposta denunciats. */
export function ReviewTextScreen() {
  const { t } = useTranslation();
  const { params } = useRoute<RouteProp<RootStackParamList, 'ReviewText'>>();
  const { items, isLoading } = useReportQueue();
  const item = useLastSeen(items.find((entry) => entry.kind === 'text' && entry.reports.some(({ id }) => id === params.id)));
  const report = item?.kind === 'text' ? item.report : undefined;
  const { name } = useAuthor(report?.content_creator_uid);
  const { mutateAsync: resolve } = useResolveTextReport();
  if (item?.kind !== 'text' || !report) return <MissingReport about="text" isLoading={isLoading} />;
  const gone = report.current_text === null;
  const [latest, ...older] = versionsOf(item.reports);
  // N'hi ha prou que una denúncia parli d'un text que ja no és el d'ara
  const edited = !gone && item.reports.some(({ text }) => text && text !== report.current_text);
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
          <Text testID="reported-text">{latest ?? t('moderate.text.unavailable')}</Text>
        </Column>
      </Card>
      {older.map((text, index) => (
        <Card key={text} padded>
          <Column gap={spacing.s8}>
            <Text variant="small" tone="soft">{t('moderate.text.older')}</Text>
            <Text testID={`older-text-${index}`}>{text}</Text>
          </Column>
        </Card>
      ))}
      {gone ? <Text variant="small" tone="soft">{t('moderate.text.deleted')}</Text> : null}
      {edited ? (
        <Card padded>
          <Column gap={spacing.s8}>
            <Text variant="small" tone="soft">{t('moderate.text.edited')}</Text>
            <Text testID="current-text">{report.current_text}</Text>
          </Column>
        </Card>
      ) : null}
      <Column gap={spacing.s10}>
        {complaintsOf(item.reports).map(({ reason, details }) => (
          <Column key={`${reason}|${details ?? ''}`} gap={spacing.s2}>
            <Text variant="card">{`«${t(reasonKey(reason, 'text'))}»`}</Text>
            {details ? <Text>{details}</Text> : null}
          </Column>
        ))}
        <Text variant="small" tone="soft">{`${t('moderate.count', { count: item.count })}.`}</Text>
      </Column>
    </DecisionForm>
  );
}
