import React from 'react';
import { StyleSheet } from 'react-native';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import { Body, Card, Column, EmptyState, Header, Icon, Note, Press, Screen, Skeleton, Text, TextAction, Photo, radius, spacing, themed, useColors, useThemed } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import { formatRelative } from '../../../utils/dates';
import { useReload } from '../../shared/useReload';
import { ErrorState } from '../../shared/ErrorState';
import { mediaSource } from '../../shared/refugeView';
import { useKnownRefuge } from '../../shared/useKnownRefuge';
import { reasonKey } from '../reportReasons';
import type { ReportQueueItem } from '../reportQueue';
import { useReportQueue } from '../useReportQueue';

function ReportCard({ item, onPress }: { item: ReportQueueItem; onPress: () => void }) {
  const colors = useColors();
  const styles = useThemed(sheet);
  const { t, i18n } = useTranslation();
  const { report } = item;
  const reasons = item.kind === 'media' ? t(reasonKey(item.report.reason, 'photo')) : [...new Set(item.reports.map(({ reason }) => t(reasonKey(reason, 'text'))))].join(' · ');
  const { refuge } = useKnownRefuge(report.refuge_id ?? undefined, { summary: true });
  const details = [t('moderate.count', { count: item.count }), report.created_at ? formatRelative(report.created_at, i18n.language, t) : null].filter(Boolean).join(', ');
  return (
    <Card>
      <Press testID={`review-${report.id}`} feedback="fade" onPress={onPress} style={styles.card}>
        {item.kind === 'media' ? <Photo source={item.report.media ? mediaSource(item.report.media) : null} style={styles.photo} /> : null}
        <Column flex={1} gap={3} style={item.kind === 'text' ? styles.text : undefined}>
          <Text variant="card">{reasons}</Text>
          {item.kind === 'text' ? <Text numberOfLines={2}>{`«${item.report.text}»`}</Text> : null}
          <Text variant="small" tone="soft">{item.kind === 'text' ? [t(`moderate.text.kind.${item.report.content_type}`), item.report.refuge_name].filter(Boolean).join(', ') : refuge?.name ?? t('moderate.avatar')}</Text>
          <Text variant="small" tone="soft">{details}</Text>
        </Column>
        <Icon name="chevronRight" size={17} color={colors.border} strokeWidth={2.2} />
      </Press>
    </Card>
  );
}

export function ReportsScreen() {
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  const navigation = useAppNavigation();
  const { items, isLoading, failed, refetch } = useReportQueue();
  const reload = useReload(['mediaReports'], ['textReports']);
  return (
    <Screen testID="reports-screen">
      <Header title={t('moderate.title')} subtitle={t('propose.admin')} />
      {failed === 'all' ? <ErrorState title={t('state.errorReports')} onRetry={refetch} /> : (
        <Body reload={reload} gap={spacing.s8} padding={styles.body}>
          {isLoading ? <><Skeleton width="100%" height={108} rounded={radius.card} /><Skeleton width="100%" height={108} rounded={radius.card} /></> : null}
          {failed ? <Note kind="warning" text={t(`moderate.failed.${failed}`)} /> : null}
          {failed ? <TextAction testID="reports-retry" label={t('ds.retry')} onPress={refetch} /> : null}
          {!isLoading && !failed && !items.length ? <EmptyState icon={{ name: 'flag', tone: 'accent' }} title={t('moderate.emptyTitle')} text={t('moderate.emptyText')} /> : null}
          {items.map((item) => <ReportCard key={`${item.kind}-${item.id}`} item={item} onPress={() => navigation.navigate(item.kind === 'media' ? 'ReviewReport' : 'ReviewText', { id: item.id })} />)}
        </Body>
      )}
    </Screen>
  );
}

const sheet = themed((colors) => StyleSheet.create({
  body: { paddingTop: spacing.s14, paddingBottom: 28 },
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.s14, paddingVertical: spacing.s10, paddingLeft: spacing.s10, paddingRight: spacing.s14 },
  text: { paddingLeft: spacing.s6, paddingVertical: spacing.s4 },
  photo: { width: 88, height: 88, borderRadius: radius.thumb, backgroundColor: colors.track },
}));
