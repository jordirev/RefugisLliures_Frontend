import React, { useCallback, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import type { TabParamList } from '../../../shell/navigation/types';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import { Body, Column, EmptyState, IconButton, LargeHeader, Screen, SegmentedControl, Skeleton, SwipePages, Text, layout, radius, spacing } from '../../../design-system';
import { useAuth } from '../../../contexts/AuthContext';
import { useRenovations } from '../../../hooks/useRenovationsQuery';
import { useTranslation } from '../../../hooks/useTranslation';
import type { Renovation } from '../../../models';
import { formatMonthOf } from '../../../utils/dates';
import { useReload } from '../../shared/useReload';
import { ErrorState } from '../../shared/ErrorState';
import { RenovationCard } from '../components/RenovationCard';
import { peopleOf } from '../renovationView';

const LISTS = ['all', 'mine'] as const;
type List = (typeof LISTS)[number];
interface Group { title: string; items: Renovation[] }

export function RenovationsScreen() {
  const { t, i18n } = useTranslation();
  const navigation = useAppNavigation();
  const { params } = useRoute<RouteProp<TabParamList, 'Renovations'>>();
  const list: List = params?.list ?? 'all';
  const choose = (next: List) => navigation.navigate('Tabs', { screen: 'Renovations', params: { list: next } });
  const { firebaseUser } = useAuth();
  const uid = firebaseUser?.uid;
  const { data, isLoading, isError, refetch } = useRenovations();
  const reload = useReload(['renovations']);
  const open = useCallback((id: string) => navigation.navigate('Renovation', { id }), [navigation]);

  const groups = useMemo<Record<List, Group[]>>(() => {
    const sorted = [...(data ?? [])].sort((a, b) => a.ini_date.localeCompare(b.ini_date));
    const mine = [
      { title: t('reform.sectionJoined'), items: sorted.filter((item) => item.creator_uid !== uid && !!uid && peopleOf(item).includes(uid)) },
      { title: t('reform.sectionOrganising'), items: sorted.filter((item) => item.creator_uid === uid) },
    ].filter((group) => group.items.length);
    const months = new Map<string, Renovation[]>();
    for (const item of sorted) months.set(item.ini_date.slice(0, 7), [...(months.get(item.ini_date.slice(0, 7)) ?? []), item]);
    return { all: [...months].map(([month, items]) => ({ title: formatMonthOf(month, i18n.language), items })), mine };
  }, [data, i18n.language, t, uid]);

  const content = (kind: List) => {
    if (isLoading) return <Column gap={spacing.s8}><Skeleton width={120} height={20} /><Skeleton width="100%" height={136} rounded={radius.card} /><Skeleton width="100%" height={136} rounded={radius.card} /></Column>;
    if (!groups[kind].length) return <EmptyState icon={{ name: 'tools', tone: 'accent' }} title={t(kind === 'all' ? 'reform.emptyTitle' : 'reform.mineEmptyTitle')} text={t(kind === 'all' ? 'reform.emptyText' : 'reform.mineEmptyText')} />;
    return (
      <>
        {groups[kind].map((group, index) => (
          <React.Fragment key={group.title}>
            <Text variant="card" style={index ? styles.title : styles.firstTitle}>{group.title}</Text>
            {group.items.map((item) => <RenovationCard key={item.id} renovation={item} uid={uid} onPress={open} />)}
          </React.Fragment>
        ))}
        {kind === 'mine' ? <Text variant="small" tone="soft" style={styles.note}>{t('reform.mineNote')}</Text> : null}
      </>
    );
  };

  return (
    <Screen testID="renovations-screen">
      <LargeHeader title={t('reform.title')} right={<IconButton testID="create-renovation" icon="plus" look="solid" label={t('reform.create')} onPress={() => navigation.navigate('RenovationForm')} />} />
      {isError && !data ? <ErrorState title={t('state.errorRenovations')} onRetry={refetch} /> : (
        <>
          <View style={styles.segments}>
            <SegmentedControl testID="renovation-list" value={list} onChange={choose} options={LISTS.map((value) => ({ value, label: t(`reform.${value}`) }))} />
          </View>
          <SwipePages testID="renovation-pages" index={LISTS.indexOf(list)} onChange={(index) => choose(LISTS[index])}>
            {LISTS.map((kind) => <Body key={kind} reload={reload} gap={spacing.s8} padding={styles.body} tabBar>{content(kind)}</Body>)}
          </SwipePages>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  segments: { width: '100%', maxWidth: layout.maxContentWidth, alignSelf: 'center', paddingHorizontal: layout.gutter, paddingBottom: spacing.s12 },
  body: { paddingTop: spacing.s4 },
  firstTitle: { marginBottom: spacing.s2 },
  title: { marginTop: spacing.s14, marginBottom: spacing.s2 },
  note: { paddingVertical: spacing.s8 },
});
