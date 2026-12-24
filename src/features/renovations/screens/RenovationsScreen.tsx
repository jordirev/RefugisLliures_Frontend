import React, { useCallback, useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import type { TabParamList } from '../../../shell/navigation/types';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import { Body, Column, EmptyState, IconButton, LargeHeader, Screen, SegmentedControl, Skeleton, Text, layout, radius, spacing } from '../../../design-system';
import { useAuth } from '../../../contexts/AuthContext';
import { useRenovations } from '../../../hooks/useRenovationsQuery';
import { useTranslation } from '../../../hooks/useTranslation';
import type { Renovation } from '../../../models';
import { formatMonthOf } from '../../../utils/dates';
import { useReload } from '../../shared/useReload';
import { ErrorState } from '../../shared/ErrorState';
import { RenovationCard } from '../components/RenovationCard';
import { peopleOf } from '../renovationView';

interface Group { title: string; items: Renovation[] }

export function RenovationsScreen() {
  const { t, i18n } = useTranslation();
  const navigation = useAppNavigation();
  const { params } = useRoute<RouteProp<TabParamList, 'Renovations'>>();
  const list = params?.list ?? 'all';
  const { firebaseUser } = useAuth();
  const uid = firebaseUser?.uid;
  const { data, isLoading, isError, refetch } = useRenovations();
  const reload = useReload(['renovations']);
  const open = useCallback((id: string) => navigation.navigate('Renovation', { id }), [navigation]);

  const groups = useMemo<Group[]>(() => {
    const sorted = [...(data ?? [])].sort((a, b) => a.ini_date.localeCompare(b.ini_date));
    if (list === 'mine') {
      return [
        { title: t('reform.sectionJoined'), items: sorted.filter((item) => item.creator_uid !== uid && !!uid && peopleOf(item).includes(uid)) },
        { title: t('reform.sectionOrganising'), items: sorted.filter((item) => item.creator_uid === uid) },
      ].filter((group) => group.items.length);
    }
    const months = new Map<string, Renovation[]>();
    for (const item of sorted) months.set(item.ini_date.slice(0, 7), [...(months.get(item.ini_date.slice(0, 7)) ?? []), item]);
    return [...months].map(([month, items]) => ({ title: formatMonthOf(month, i18n.language), items }));
  }, [data, i18n.language, list, t, uid]);

  return (
    <Screen testID="renovations-screen">
      <LargeHeader title={t('reform.title')} right={<IconButton testID="create-renovation" icon="plus" look="solid" label={t('reform.create')} onPress={() => navigation.navigate('RenovationForm')} />} />
      {isError && !data ? <ErrorState title={t('state.errorRenovations')} onRetry={refetch} /> : (
        <>
          <View style={styles.segments}>
            <SegmentedControl testID="renovation-list" value={list} onChange={(next) => navigation.navigate('Tabs', { screen: 'Renovations', params: { list: next } })} options={[{ value: 'all', label: t('reform.all') }, { value: 'mine', label: t('reform.mine') }]} />
          </View>
          <Body reload={reload} gap={spacing.s8} padding={styles.body} tabBar>
            {isLoading ? <Column gap={spacing.s8}><Skeleton width={120} height={20} /><Skeleton width="100%" height={136} rounded={radius.card} /><Skeleton width="100%" height={136} rounded={radius.card} /></Column> : null}
            {!isLoading && !groups.length ? <EmptyState icon={{ name: 'tools', tone: 'accent' }} title={t(list === 'all' ? 'reform.emptyTitle' : 'reform.mineEmptyTitle')} text={t(list === 'all' ? 'reform.emptyText' : 'reform.mineEmptyText')} /> : null}
            {groups.map((group, index) => (
              <React.Fragment key={group.title}>
                <Text variant="card" style={index ? styles.title : styles.firstTitle}>{group.title}</Text>
                {group.items.map((item) => <RenovationCard key={item.id} renovation={item} uid={uid} onPress={open} />)}
              </React.Fragment>
            ))}
            {list === 'mine' && groups.length ? <Text variant="small" tone="soft" style={styles.note}>{t('reform.mineNote')}</Text> : null}
          </Body>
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
