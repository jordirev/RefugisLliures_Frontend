import React, { useEffect } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { Body, Button, Card, Column, EmptyState, Header, Icon, Row, Screen, Skeleton, Text, radius, spacing, useSnackbar, themed, useColors, useThemed } from '../../../design-system';
import { APPEALS_EMAIL } from '../../../config/legal';
import { useTranslation } from '../../../hooks/useTranslation';
import type { ModerationNotice } from '../../../models';
import { formatDay } from '../../../utils/dates';
import { useReload } from '../../shared/useReload';
import { useKnownRefuge } from '../../shared/useKnownRefuge';
import { useNotices } from '../useNotices';

const MAX_STRIKES = 3;

function NoticeCard({ notice }: { notice: ModerationNotice }) {
  const colors = useColors();
  const styles = useThemed(sheet);
  const { t, i18n } = useTranslation();
  const { show } = useSnackbar();
  const { refuge } = useKnownRefuge(notice.refuge_id ?? undefined, { summary: true });
  const strikes = Math.min(MAX_STRIKES, notice.strikes ?? 0);
  const title = strikes >= MAX_STRIKES ? 'blocked' : notice.action?.startsWith('remove') ? 'removed' : 'other';
  const details = [refuge?.name, notice.created_at ? formatDay(notice.created_at, i18n.language) : null].filter(Boolean).join(', ');
  const appeal = () => {
    const subject = encodeURIComponent(t('notice.disagreeSubject', { id: notice.id }));
    Linking.openURL(`mailto:${APPEALS_EMAIL}?subject=${subject}`).catch(() => show(t('helpPage.mailFailed', { email: APPEALS_EMAIL }), undefined, 'warning'));
  };
  return (
    <Card padded>
      <Column gap={spacing.s14}>
        <Row gap={spacing.s12}>
          <View style={styles.mark}><Icon name="shield" size={28} color={colors.warning} strokeWidth={1.6} /></View>
          <Column flex={1} gap={1}>
            <Text variant="card">{title === 'removed' ? t(`notice.removed.${notice.content_type ?? 'media'}`) : t(`notice.${title}`)}</Text>
            {details ? <Text variant="small" tone="soft">{details}</Text> : null}
          </Column>
        </Row>
        {notice.statement ? <Text>{t('notice.reason', { text: notice.statement.charAt(0).toLowerCase() + notice.statement.slice(1) })}</Text> : null}
        {strikes > 0 ? (
          <Column gap={spacing.s8}>
            <Row gap={spacing.s4}>{Array.from({ length: MAX_STRIKES }, (_, index) => <View key={index} style={[styles.strike, index < strikes ? styles.strikeOn : null]} />)}</Row>
            <Text variant="small" tone="soft">{t('notice.strikes', { count: strikes, max: MAX_STRIKES })}</Text>
          </Column>
        ) : null}
        <Button testID={`appeal-${notice.id}`} kind="secondary" label={t('notice.disagree')} onPress={appeal} />
      </Column>
    </Card>
  );
}

export function NoticesScreen() {
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  const { notices, isLoading, markSeen } = useNotices();
  const reload = useReload(['users']);
  useEffect(() => markSeen(), [markSeen]);
  return (
    <Screen testID="notices-screen">
      <Header title={t('profilePage.notices')} />
      <Body reload={reload} gap={spacing.s14} padding={styles.body}>
        {isLoading ? <Skeleton width="100%" height={260} rounded={radius.card} /> : null}
        {!isLoading && !notices.length ? <EmptyState icon={{ name: 'shield', tone: 'accent' }} title={t('notice.emptyTitle')} text={t('notice.emptyText')} /> : null}
        {notices.map((notice) => <NoticeCard key={notice.id} notice={notice} />)}
        {notices.length ? <Text variant="small" tone="soft" align="center">{t('notice.noMore')}</Text> : null}
      </Body>
    </Screen>
  );
}

const sheet = themed((colors) => StyleSheet.create({
  body: { paddingTop: spacing.s14 },
  mark: { width: 64, height: 64, borderRadius: radius.thumb, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.warningSoft },
  strike: { flex: 1, height: 6, borderRadius: 3, backgroundColor: colors.track },
  strikeOn: { backgroundColor: colors.strike },
}));
