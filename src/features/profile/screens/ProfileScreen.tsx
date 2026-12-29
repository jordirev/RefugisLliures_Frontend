import React, { useCallback } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import { Avatar, Card, Column, ContourBackground, IconButton, LightStatusBar, ListRow, Press, Row, Rows, Screen, SectionHeader, SkeletonCards, Text, layout, spacing, useScreenInsets, themed, useThemed } from '../../../design-system';
import { useAuth } from '../../../contexts/AuthContext';
import { useTranslation } from '../../../hooks/useTranslation';
import { formatMonthYear } from '../../../utils/dates';
import { formatNumber } from '../../../utils/numbers';
import { ErrorState } from '../../shared/ErrorState';
import { RefugeListItem } from '../../shared/RefugeListItem';
import type { OutboxJob } from '../../shared/outbox';
import { usePatience } from '../../shared/usePatience';
import { useUnsent } from '../../shared/useUnsent';
import { FirstSteps } from '../components/FirstSteps';
import { useMyPhoto } from '../useMyPhoto';
import { useNotices } from '../useNotices';
import { useProfileSummary } from '../useProfileSummary';

const STATS = ['visited', 'reforms', 'experiences', 'photos'] as const;
const CONTRIBUTIONS: readonly OutboxJob['kind'][] = ['experience', 'visited', 'correction', 'refuge'];

export function ProfileScreen() {
  const styles = useThemed(sheet);
  const { t, i18n } = useTranslation();
  const navigation = useAppNavigation();
  const { top, systemBar, tabScrollEnd } = useScreenInsets();
  const { uid, user, stats, proposals, lastRefuges, isNew } = useProfileSummary();
  const { refreshUserData } = useAuth();
  const { photo } = useMyPhoto();
  const waiting = !!uid && !user;
  const { failed: noProfile, again } = usePatience(waiting, () => void refreshUserData());
  const { notices, unseen, isKnown } = useNotices();
  const pending = useUnsent();
  const isStarting = isNew && isKnown && !notices.length && !pending.some(({ job }) => CONTRIBUTIONS.includes(job.kind));
  const failed = pending.filter((item) => item.failed).length;
  const openRefuge = useCallback((id: string) => navigation.navigate('Refuge', { id }), [navigation]);
  const since = user?.created_at ? formatMonthYear(user.created_at, i18n.language) : null;
  const proposalText = [proposals?.toCheck ? t('profilePage.proposalsToCheck', { count: proposals.toCheck }) : null, proposals?.pending ? t('profilePage.proposalsPending', { count: proposals.pending }) : null, proposals?.rejected ? t('profilePage.proposalsRejected', { count: proposals.rejected }) : null].filter(Boolean).join(', ');
  const noticeText = unseen ? t('profilePage.noticesNew', { count: unseen }) : t('profilePage.noticesOld', { count: notices.length });
  return (
    <Screen testID="profile-screen">
      <LightStatusBar />
      <ScrollView showsVerticalScrollIndicator={false} style={{ marginBottom: systemBar }} contentContainerStyle={[styles.scroll, { paddingBottom: layout.tabBarSpace + spacing.s12 + tabScrollEnd }]}>
        <View style={[styles.hero, { paddingTop: top + 8 }]}>
          <ContourBackground strength={0.28} fade={false} />
          <Row gap={spacing.s16} style={styles.identity}>
            <Press testID="open-profile-photo" accessibilityLabel={t('profilePage.openPhoto')} onPress={() => navigation.navigate('ProfilePhoto')}>
              <Avatar name={user?.username} uri={photo?.url} cacheKey={photo?.key} size={72} />
            </Press>
            <Column flex={1} gap={spacing.s2}>
              <Text variant="title" tone="onBrand" testID="profile-name">{user?.username ?? ''}</Text>
              {since ? <Text variant="small" tone="onBrandSoft">{t(/^[aeiou]/i.test(since) ? 'profilePage.sinceVowel' : 'profilePage.since', { date: since })}</Text> : null}
            </Column>
            <IconButton testID="open-settings" icon="settings" look="onDark" label={t('profilePage.settings')} onPress={() => navigation.navigate('Settings')} style={styles.settings} />
          </Row>
        </View>
        <Column gap={spacing.s16} style={styles.body}>
          {waiting ? (noProfile ? <Card raised><View style={styles.failed}><ErrorState title={t('state.errorProfile')} onRetry={again} /></View></Card> : <SkeletonCards count={2} />) : <Card raised>
            {[0, 2].map((start) => (
              <Row key={start} align="stretch" style={start ? styles.lineTop : null}>
                {STATS.slice(start, start + 2).map((key, index) => (
                  <Column key={key} flex={1} gap={1} style={[styles.stat, index ? styles.lineLeft : null]}>
                    <Text variant="figure" numeric>{formatNumber(stats[key], i18n.language)}</Text>
                    <Text variant="small" tone="soft">{t(`profilePage.stats.${key}`, { count: stats[key] })}</Text>
                  </Column>
                ))}
              </Row>
            ))}
          </Card>}
          {pending.length || notices.length || !waiting ? <Card>
            <Rows>
              {pending.length ? <ListRow testID="open-unsent" icon={failed ? 'warning' : 'clock'} title={t('unsent.title')} subtitle={failed ? t('unsent.countFailed', { count: failed }) : t('unsent.countWaiting', { count: pending.length })} onPress={() => navigation.navigate('Unsent')} /> : null}
              {waiting ? null : <ListRow testID="open-my-proposals" icon="edit" title={t('profilePage.proposals')} subtitle={proposalText || t('profilePage.proposalsNone')} onPress={() => navigation.navigate('MyProposals')} />}
              {notices.length ? <ListRow testID="open-notices" icon="shield" title={t('profilePage.notices')} subtitle={noticeText} onPress={() => navigation.navigate('Notices')} /> : null}
            </Rows>
          </Card> : null}
          {isStarting ? <FirstSteps hasSaved={stats.saved > 0} hasPhoto={stats.photos > 0} /> : null}
          {lastRefuges.length ? (
            <Column gap={spacing.s10} style={styles.last}>
              <SectionHeader title={t('profilePage.lastRefuges')} action={t('profilePage.seeAll')} onAction={() => navigation.navigate('Tabs', { screen: 'Saved', params: { list: 'visited' } })} />
              {lastRefuges.map((refuge) => <RefugeListItem key={refuge.id} refuge={refuge} onPress={openRefuge} />)}
            </Column>
          ) : null}
        </Column>
      </ScrollView>
    </Screen>
  );
}

const sheet = themed((colors) => StyleSheet.create({
  failed: { paddingVertical: spacing.s16 },
  scroll: { flexGrow: 1 },
  hero: { paddingHorizontal: spacing.s20, paddingBottom: 78, backgroundColor: colors.brandDark, overflow: 'hidden' },
  identity: { width: '100%', maxWidth: layout.maxContentWidth - 8, alignSelf: 'center' },
  settings: { alignSelf: 'flex-start' },
  body: { width: '100%', maxWidth: layout.maxContentWidth, alignSelf: 'center', marginTop: -52, paddingHorizontal: layout.gutter },
  stat: { paddingVertical: spacing.s14, paddingHorizontal: spacing.s16 },
  last: { paddingTop: spacing.s8 },
  lineTop: { borderTopWidth: 1, borderTopColor: colors.line },
  lineLeft: { borderLeftWidth: 1, borderLeftColor: colors.line },
}));
