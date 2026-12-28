import React, { useCallback, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import type { TabParamList } from '../../../shell/navigation/types';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import { Body, Column, DisclosureRow, EmptyState, IconButton, LargeHeader, Screen, Skeleton, SwipeTabs, Text, radius, spacing } from '../../../design-system';
import { useAuth } from '../../../contexts/AuthContext';
import { useFinishedRenovations, useRenovations } from '../../../hooks/useRenovationsQuery';
import { useTranslation } from '../../../hooks/useTranslation';
import type { Renovation } from '../../../models';
import { formatMonthOf } from '../../../utils/dates';
import { useReload } from '../../shared/useReload';
import { ErrorState } from '../../shared/ErrorState';
import { UpperThird } from '../../shared/UpperThird';
import { RenovationCard } from '../components/RenovationCard';
import { useRenovationPeople } from '../useRenovationPeople';

const LISTS = ['all', 'mine'] as const;
type List = (typeof LISTS)[number];
interface Group { title: string; items: Renovation[] }

function byMonth(items: readonly Renovation[], locale: string): Group[] {
  const months = new Map<string, Renovation[]>();
  for (const item of items) months.set(item.ini_date.slice(0, 7), [...(months.get(item.ini_date.slice(0, 7)) ?? []), item]);
  return [...months].map(([month, group]) => ({ title: formatMonthOf(month, locale), items: group }));
}

export function RenovationsScreen() {
  const { t, i18n } = useTranslation();
  const navigation = useAppNavigation();
  const { params } = useRoute<RouteProp<TabParamList, 'Renovations'>>();
  const list: List = params?.list ?? 'all';
  const choose = (next: List) => navigation.navigate('Tabs', { screen: 'Renovations', params: { list: next } });
  const { firebaseUser } = useAuth();
  const uid = firebaseUser?.uid;
  const { data, isLoading, isError, refetch } = useRenovations();
  const peopleIn = useRenovationPeople();
  const finished = useFinishedRenovations();
  const reload = useReload(['renovations']);
  const open = useCallback((id: string) => navigation.navigate('Renovation', { id }), [navigation]);

  const groups = useMemo<Record<List, Group[]>>(() => {
    const sorted = [...(data ?? [])].sort((a, b) => a.ini_date.localeCompare(b.ini_date));
    const mine = [
      { title: t('reform.sectionJoined'), items: sorted.filter((item) => item.creator_uid !== uid && !!uid && peopleIn(item).includes(uid)) },
      { title: t('reform.sectionOrganising'), items: sorted.filter((item) => item.creator_uid === uid) },
    ].filter((group) => group.items.length);
    return { all: byMonth(sorted, i18n.language), mine };
  }, [data, i18n.language, peopleIn, t, uid]);

  const cards = (list: readonly Group[]) => list.map((group, index) => (
    <React.Fragment key={group.title}>
      <Text variant="card" style={index ? styles.title : styles.firstTitle}>{group.title}</Text>
      {group.items.map((item) => <RenovationCard key={item.id} renovation={item} uid={uid} onPress={open} />)}
    </React.Fragment>
  ));
  const past = finished.data ?? [];
  const completed = past.length || finished.isError ? (
    <View style={styles.finished}>
      <DisclosureRow testID="finished-renovations" more lazy title={t('reform.finished')} subtitle={past.length ? t('reform.finishedCount', { count: past.length }) : undefined}>
        <Column gap={spacing.s8} style={styles.finishedCards}>
          {past.length ? cards(byMonth(past, i18n.language)) : <ErrorState inList title={t('state.errorRenovations')} onRetry={finished.refetch} />}
        </Column>
      </DisclosureRow>
    </View>
  ) : null;

  const content = (kind: List) => {
    if (isLoading) return <Column gap={spacing.s8}><Skeleton width={120} height={20} /><Skeleton width="100%" height={136} rounded={radius.card} /><Skeleton width="100%" height={136} rounded={radius.card} /></Column>;
    if (isError && !data) return <UpperThird><ErrorState inList title={t('state.errorRenovations')} onRetry={refetch} /></UpperThird>;
    const ended = kind === 'mine' ? completed : null;
    if (!groups[kind].length) {
      return (
        <>
          <UpperThird><EmptyState icon={{ name: 'tools', tone: 'accent' }} title={t(kind === 'all' ? 'reform.emptyTitle' : 'reform.mineEmptyTitle')} text={t(kind === 'all' ? 'reform.emptyText' : 'reform.mineEmptyText')} /></UpperThird>
          {ended}
        </>
      );
    }
    return (
      <>
        {cards(groups[kind])}
        {ended}
        {kind === 'mine' ? <Text variant="small" tone="soft" style={styles.note}>{t('reform.mineNote')}</Text> : null}
      </>
    );
  };

  return (
    <Screen testID="renovations-screen">
      <LargeHeader title={t('reform.title')} right={<IconButton testID="create-renovation" icon="plus" look="solid" label={t('reform.create')} onPress={() => navigation.navigate('RenovationForm')} />} />
      <SwipeTabs testID="renovation-list" value={list} onChange={choose} options={LISTS.map((value) => ({ value, label: t(`reform.${value}`) }))}>
        {LISTS.map((kind) => <Body key={kind} reload={reload} gap={spacing.s8} padding={styles.body} tabBar>{content(kind)}</Body>)}
      </SwipeTabs>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { paddingTop: spacing.s4 },
  firstTitle: { marginBottom: spacing.s2 },
  title: { marginTop: spacing.s14, marginBottom: spacing.s2 },
  finished: { marginTop: spacing.s14 },
  finishedCards: { paddingTop: spacing.s4 },
  note: { paddingVertical: spacing.s8 },
});
