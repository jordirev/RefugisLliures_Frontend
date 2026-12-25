import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import type { RootStackParamList } from '../../../shell/navigation/types';
import { Body, Button, Calendar, Card, CheckBadge, Column, Footer, Header, Note, Row, Screen, Stepper, SubmitButton, SubmitError, Text, spacing, useSnackbar } from '../../../design-system';
import { useCreateRefugeVisit, useDeleteRefugeVisit, useRefugeVisits, useUpdateRefugeVisit } from '../../../hooks/useRefugeVisitsQuery';
import { useTranslation } from '../../../hooks/useTranslation';
import { getContentErrorMessage } from '../../../utils/apiErrorMessage';
import { addDays, dayOfMonth, formatWeekday, isDay } from '../../../utils/dates';
import { getMaxVisitDateString, getTodayMadridDateString, MAX_NUM_VISITORS } from '../../../utils/visitLimits';
import { sendOrQueue } from '../../shared/sendOrQueue';
import { useQueuedText } from '../../shared/useUnsent';
import { useKnownRefuge } from '../../shared/useKnownRefuge';

/** Calendari de gent apuntada. Apuntar-s'hi, canviar-ho i desdir-se passa aquí mateix. */
export function RefugeVisitsScreen() {
  const { t, i18n } = useTranslation();
  const navigation = useAppNavigation();
  const { params } = useRoute<RouteProp<RootStackParamList, 'RefugeVisits'>>();
  const { id } = params;
  const { refuge: found } = useKnownRefuge(id);
  const refuge = found?.id === id ? found : null;
  const { show } = useSnackbar();
  const queuedText = useQueuedText();
  const { data: visits, isError } = useRefugeVisits(id);
  const { mutateAsync: createVisit } = useCreateRefugeVisit();
  const { mutateAsync: updateVisit } = useUpdateRefugeVisit();
  const { mutateAsync: deleteVisit } = useDeleteRefugeVisit();
  const today = getTodayMadridDateString();
  const byDate = useMemo(() => new Map((visits ?? []).map((visit) => [visit.date.slice(0, 10), visit])), [visits]);
  const occupancy = useMemo(() => Object.fromEntries([...byDate].map(([date, visit]) => [date, visit.total_visitors])), [byDate]);
  const firstMine = [...byDate.values()].filter((visit) => visit.is_visitor && visit.date.slice(0, 10) >= today).map((visit) => visit.date.slice(0, 10)).sort((a, b) => a.localeCompare(b))[0];
  const [picked, setPicked] = useState<string | null>(isDay(params.date) ? params.date : null);
  const [editing, setEditing] = useState(false);
  const [people, setPeople] = useState(2);

  const date = picked ?? firstMine ?? today;
  const visit = byDate.get(date);
  const mine = visit?.is_visitor ? visit : null;
  const total = visit?.total_visitors ?? 0;
  const places = refuge?.places || null;
  const name = refuge?.name ?? '';
  const next = addDays(date, 1);
  const nightName = (day: string) => `${formatWeekday(day, i18n.language)} ${dayOfMonth(day)}`;

  const select = (day: string) => {
    setPicked(day);
    setEditing(false);
  };
  const errorText = (error: any) => getContentErrorMessage(error, t, 'ds.submitFailed').message;
  const join = async () => {
    const result = await sendOrQueue({ kind: 'visit', refugeId: id, date, people, change: !!mine }, () => (mine ? updateVisit({ refugeId: id, visitDate: date, request: { num_visitors: people } }) : createVisit({ refugeId: id, visitDate: date, request: { num_visitors: people } })));
    if (result === 'queued') show(queuedText);
  };

  return (
    <Screen testID="visits-screen">
      <Header title={t('visits.title')} subtitle={places ? t('visits.subtitle', { name, count: places }) : name} />
      <Body aboveFooter gap={spacing.s14}>
        <Calendar key={picked ? 'picked' : date} selected={[date]} onSelect={select} occupancy={occupancy} places={places} minDate={today} maxDate={getMaxVisitDateString()} />
        {isError && !visits ? <Note kind="warning" text={t('state.errorVisits')} /> : null}
        <Card padded>
          {mine && !editing ? (
            <Column gap={spacing.s14} testID="visit-done">
              <Row gap={spacing.s12}>
                <CheckBadge />
                <Column flex={1} gap={1}>
                  <Text variant="card">{t('visits.doneTitle', { count: mine.num_visitors, from: dayOfMonth(date), to: dayOfMonth(next) })}</Text>
                  <Text variant="small" tone="soft">{t(places ? 'visits.doneTextPlaces' : 'visits.doneText', { count: mine.num_visitors, total, places })}</Text>
                </Column>
              </Row>
              <Row gap={spacing.s8}>
                <View style={styles.flex}><Button testID="visit-change" style={styles.answer} kind="secondary" label={t('visits.change')} onPress={() => { setPeople(mine.num_visitors); setEditing(true); }} /></View>
                <View style={styles.flex}><SubmitButton testID="visit-leave" style={styles.answer} kind="dangerSoft" label={t('visits.leave', { count: mine.num_visitors })} action={() => deleteVisit({ refugeId: id, visitDate: date })} errorText={errorText} /></View>
              </Row>
            </Column>
          ) : (
            <Column gap={spacing.s14}>
              <Column gap={spacing.s2}>
                <Text variant="card">{t('visits.night', { from: nightName(date), to: nightName(next) })}</Text>
                <Text variant="small" tone="soft" testID="visit-people">{t(places && total ? 'visits.peoplePlaces' : 'visits.people', { count: total, places })}</Text>
              </Column>
              <Row gap={spacing.s10}>
                <Text weight="medium" style={styles.flex}>{t('visits.howMany')}</Text>
                <Stepper value={people} max={MAX_NUM_VISITORS} onChange={setPeople} decreaseLabel={t('visits.less')} increaseLabel={t('visits.more')} />
              </Row>
            </Column>
          )}
        </Card>
        <SubmitError />
        <Text variant="small" tone="soft">{t(mine && !editing ? 'visits.doneNote' : 'visits.note')}</Text>
      </Body>
      <Footer vertical>
        {mine && !editing ? (
          <Button testID="visit-back" label={t('visits.backToRefuge')} onPress={() => navigation.popTo('Refuge', { id })} />
        ) : (
          <SubmitButton testID="visit-join" disabled={!refuge} label={mine ? t('visits.save') : t('visits.join', { count: people })} action={join} errorText={errorText} onDone={() => { setPicked(date); setEditing(false); }} />
        )}
      </Footer>
    </Screen>
  );
}

const styles = StyleSheet.create({
  answer: { minHeight: 46, paddingVertical: spacing.s8 }, flex: { flex: 1 } });
