import React, { useMemo, useState } from 'react';
import { Keyboard, StyleSheet } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import type { RootStackParamList } from '../../../shell/navigation/types';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import { Body, Calendar, Card, Column, Field, Footer, Header, ListRow, Note, Row, Rows, Screen, SubmitButton, SubmitError, Text, spacing } from '../../../design-system';
import { useCreateRenovation, useRenovation, useUpdateRenovation } from '../../../hooks/useRenovationsQuery';
import { useTranslation } from '../../../hooks/useTranslation';
import type { Location, Renovation } from '../../../models';
import { getContentErrorMessage } from '../../../utils/apiErrorMessage';
import { formatAltitude, formatNumber } from '../../../utils/numbers';
import { getTodayMadridDateString } from '../../../utils/visitLimits';
import { useExplorer } from '../../map';
import { searchRefuges } from '../../map/search';
import { RefugeListItem } from '../../shared/RefugeListItem';
import { placeOf } from '../../shared/refugeView';
import { useKnownRefuge } from '../../shared/useKnownRefuge';
import { checkGroupLink, formatRange, lengthOf } from '../renovationView';

const DESCRIPTION_MAX = 1000;
const MATERIALS_MAX = 500;
const SUGGESTIONS = 4;
type Errors = Partial<Record<'refuge' | 'days' | 'description' | 'link', string | null>>;

/** El refugi triat. Obre la fitxa per sobre del formulari: en tornar enrere, tot el que hi havia escrit hi és. */
function PickedRefuge({ refuge }: { refuge: Location }) {
  const navigation = useAppNavigation();
  return <RefugeListItem refuge={refuge} onPress={(id) => navigation.push('Refuge', { id })} withArrow />;
}

/** Tria del refugi: s'escriu el nom i les propostes surten a sota. */
function RefugePicker({ refuge, onPick, error }: { refuge: Location | null; onPick: (refuge: Location | null) => void; error?: string | null }) {
  const { t, i18n } = useTranslation();
  const { all } = useExplorer();
  const [text, setText] = useState('');
  const results = useMemo(() => (refuge ? [] : searchRefuges(all, text, SUGGESTIONS).refuges), [all, refuge, text]);
  // El teclat taparia el refugi triat i el calendari, que és el que ve després
  const pick = (item: Location) => {
    Keyboard.dismiss();
    onPick(item);
  };
  const detail = (item: Location) => [placeOf(item), typeof item.altitude === 'number' ? formatAltitude(item.altitude, i18n.language) : null].filter(Boolean).join(', ');
  return (
    <Column gap={spacing.s8}>
      <Field
        testID="renovation-refuge"
        label={t('reform.form.where')}
        value={refuge?.name ?? text}
        onChangeText={(next) => { setText(next); if (refuge) onPick(null); }}
        placeholder={t('reform.form.wherePlaceholder')}
        error={error}
        hint={!refuge && text.trim().length > 1 && !results.length ? t('reform.form.whereNone') : undefined}
        autoCorrect={false}
      />
      {results.length ? <Card><Rows>{results.map((item) => <ListRow key={item.id} testID={`pick-${item.id}`} icon="pin" title={item.name} subtitle={detail(item)} right={null} onPress={() => pick(item)} />)}</Rows></Card> : null}
      {refuge ? <PickedRefuge refuge={refuge} /> : null}
    </Column>
  );
}

function RenovationForm({ renovation, initialRefuge }: { renovation?: Renovation; initialRefuge: Location | null }) {
  const { t, i18n } = useTranslation();
  const navigation = useAppNavigation();
  const { mutateAsync: create } = useCreateRenovation();
  const { mutateAsync: update } = useUpdateRenovation();
  const today = getTodayMadridDateString();
  const [refuge, setRefuge] = useState<Location | null>(initialRefuge);
  const [days, setDays] = useState<string[]>(renovation ? [...new Set([renovation.ini_date, renovation.fin_date])] : []);
  const [description, setDescription] = useState(renovation?.description ?? '');
  const [materials, setMaterials] = useState(renovation?.materials_needed ?? '');
  const [groupLink, setGroupLink] = useState(renovation?.group_link ?? '');
  const [errors, setErrors] = useState<Errors>({});
  const [overlapId, setOverlapId] = useState<string | null>(null);
  const from = days[0];
  const to = days.at(-1);

  // Primer toc: el dia d'inici. Segon toc, més tard: l'últim dia. Qualsevol altre torna a començar.
  const pickDay = (day: string) => {
    setDays((current) => (current.length === 1 && day > current[0] ? [current[0], day] : [day]));
    setErrors((current) => ({ ...current, days: null }));
  };
  const link = checkGroupLink(groupLink);
  const linkError = 'problem' in link ? t(`reform.form.group${link.problem[0].toUpperCase()}${link.problem.slice(1)}`) : null;
  const validate = () => {
    const next: Errors = {
      refuge: refuge ? null : t('reform.form.whereRequired'),
      days: from ? null : t('reform.form.daysRequired'),
      description: description.trim() ? null : t('reform.form.whatRequired'),
      link: linkError,
    };
    setErrors(next);
    setOverlapId(null);
    return !Object.values(next).some(Boolean);
  };
  const submit = async () => {
    const input = { ini_date: from, fin_date: to!, description: description.trim(), materials_needed: materials.trim(), group_link: (link as { link: string }).link };
    return renovation ? update({ id: renovation.id, updates: input }) : create({ refuge_id: refuge!.id, ...input });
  };
  const errorText = (error: any) => {
    if (error?.overlappingRenovation) {
      setOverlapId(error.overlappingRenovation.id);
      return t('reform.form.overlap');
    }
    return getContentErrorMessage(error, t, 'ds.submitFailed').message;
  };

  return (
    <Screen testID="renovation-form">
      <Header title={t(renovation ? 'reform.form.edit' : 'reform.form.new')} />
      <Body aboveFooter gap={spacing.s20} padding={styles.body}>
        <Note kind="warning" text={t('reform.form.rules')} />
        {renovation ? <Column gap={spacing.s8}><Field label={t('reform.form.where')} value={refuge?.name ?? ''} readOnly />{refuge ? <PickedRefuge refuge={refuge} /> : null}</Column> : <RefugePicker refuge={refuge} onPick={(next) => { setRefuge(next); setErrors((current) => ({ ...current, refuge: null })); }} error={errors.refuge} />}
        <Column gap={spacing.s8}>
          <Row gap={spacing.s8}>
            <Text variant="small" weight="semibold" style={styles.flex}>{t('reform.form.days')}</Text>
            {from ? <Text variant="small" weight="semibold" tone="accent" testID="renovation-days">{`${formatRange(from, to!, i18n.language, t, { weekdays: false })}, ${t('reform.days', { count: lengthOf({ ini_date: from, fin_date: to! }) })}`}</Text> : <Text variant="small" tone="soft">{t('reform.form.daysHint')}</Text>}
          </Row>
          <Calendar selected={days} onSelect={pickDay} minDate={renovation && renovation.ini_date < today ? renovation.ini_date : today} />
          {errors.days ? <Text variant="small" tone="danger" accessibilityRole="alert">{errors.days}</Text> : null}
        </Column>
        <Field testID="renovation-what" label={t('reform.form.what')} area={70} value={description} onChangeText={(next) => { setDescription(next); setErrors((current) => ({ ...current, description: null })); }} maxLength={DESCRIPTION_MAX} error={errors.description} hint={t('experience.form.counter', { count: description.length, max: formatNumber(DESCRIPTION_MAX, i18n.language) })} />
        <Field testID="renovation-bring" label={t('reform.form.bring')} optional area={72} value={materials} onChangeText={setMaterials} maxLength={MATERIALS_MAX} hint={t('reform.form.bringHint')} />
        <Field testID="renovation-link" label={t('reform.form.group')} value={groupLink} onChangeText={(next) => { setGroupLink(next); setErrors((current) => ({ ...current, link: null })); }} onBlur={() => groupLink.trim() && setErrors((current) => ({ ...current, link: linkError }))} error={errors.link} hint={t('reform.form.groupHint')} placeholder="https://" keyboardType="url" autoCapitalize="none" autoCorrect={false} />
        <SubmitError />
        {overlapId ? <Card><ListRow icon="tools" title={t('reform.form.seeOverlap')} onPress={() => navigation.push('Renovation', { id: overlapId })} /></Card> : null}
      </Body>
      <Footer vertical>
        <SubmitButton testID="renovation-submit" label={t(renovation ? 'reform.form.save' : 'reform.form.publish')} validate={validate} action={submit} errorText={errorText} onDone={(result: any) => (renovation ? navigation.popTo('Renovation', { id: renovation.id }) : navigation.replace('Renovation', { id: result.id }))} />
      </Footer>
    </Screen>
  );
}

export function RenovationFormScreen() {
  const { t } = useTranslation();
  const { params } = useRoute<RouteProp<RootStackParamList, 'RenovationForm'>>();
  const { data: renovation } = useRenovation(params?.id);
  const refugeId = params?.refugeId ?? renovation?.refuge_id;
  const { refuge } = useKnownRefuge(refugeId, { summary: true });
  const isReady = (!params?.id || !!renovation) && (!refugeId || !!refuge);
  if (!isReady) return <Screen><Header title={t(params?.id ? 'reform.form.edit' : 'reform.form.new')} /></Screen>;
  return <RenovationForm renovation={renovation} initialRefuge={refuge} />;
}

const styles = StyleSheet.create({ flex: { flex: 1 }, body: { paddingTop: spacing.s10, paddingBottom: spacing.s8 } });
