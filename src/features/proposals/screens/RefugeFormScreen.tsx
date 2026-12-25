import React, { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { usePreventRemove, useRoute, type RouteProp } from '@react-navigation/native';
import type { RootStackParamList } from '../../../shell/navigation/types';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import { Body, Button, Card, Column, ConditionPicker, Field, Footer, Header, Note, Press, Row, Rows, Screen, Steps, SubmitButton, SubmitError, Text, spacing, useGoBack, useSnackbar } from '../../../design-system';
import { useCreateRefugeProposal } from '../../../hooks/useProposalsQuery';
import { useTranslation } from '../../../hooks/useTranslation';
import { LINK_ALREADY_USED_CODE, POSSIBLE_DUPLICATES_CODE, refugeRepository, type PossibleDuplicate } from '../../../repositories';
import { getContentErrorMessage } from '../../../utils/apiErrorMessage';
import { formatAltitude } from '../../../utils/numbers';
import { useExplorer } from '../../map';
import { discard, queuedRefuge } from '../../shared/outbox';
import { distanceKm } from '../../shared/refugeView';
import { sendOrQueue } from '../../shared/sendOrQueue';
import { AmenityPicker } from '../components/AmenityPicker';
import { KindPicker } from '../components/KindPicker';
import { PlacesStepper } from '../components/PlacesStepper';
import { PlaceStep } from '../components/PlaceStep';
import { draftErrors, EMPTY_DRAFT, hasErrors, LIMITS, parseCoordinates, refugeOfDraft, type DraftErrors, type DraftField, type RefugeDraft, type RefugeForm } from '../refugeDraft';

const STEPS = ['where', 'data', 'kind', 'inside', 'review'] as const;
const FIELDS_BY_STEP: readonly (readonly DraftField[])[] = [['latitude', 'longitude'], ['name', 'altitude', 'places'], [], [], ['links']];
/** Més lluny d'això el municipi del refugi veí ja no diu res d'aquest. */
const NEIGHBOUR_KM = 5;

const NOTHING: RefugeForm = { draft: EMPTY_DRAFT, comment: '', approximate: false, approximateAltitude: false, dismissedIds: [] };
// Sortir a mig fer no ha de costar tornar a escriure-ho: es guarda fins que s'envia o es tanca l'app
let saved: RefugeForm = NOTHING;

function SummaryRow({ label, value, onPress, testID }: { label: string; value: string; onPress: () => void; testID: string }) {
  const { t } = useTranslation();
  return (
    <Press testID={testID} feedback="fade" accessibilityLabel={`${label}: ${value}. ${t('newRefuge.change')}`} onPress={onPress} style={styles.summary}>
      <Column flex={1} gap={1}><Text variant="small" tone="soft">{label}</Text><Text weight="medium">{value}</Text></Column>
      <Text variant="small" weight="semibold" tone="accent">{t('newRefuge.change')}</Text>
    </Press>
  );
}

/** Proposar un refugi en cinc passos. El botó d'enrere del telèfon torna un pas, no surt. */
export function RefugeFormScreen() {
  const { t, i18n } = useTranslation();
  const navigation = useAppNavigation();
  const goBack = useGoBack();
  const { params } = useRoute<RouteProp<RootStackParamList, 'RefugeForm'>>();
  const { show } = useSnackbar();
  const { all } = useExplorer();
  const { mutateAsync: propose } = useCreateRefugeProposal();
  // Un refugi que no s'havia pogut enviar es revisa a part: no toca l'esborrany que hi hagi a mitges
  const [queued] = useState(() => queuedRefuge(params?.queued));
  const [form, setForm] = useState(queued?.form ?? saved);
  const [step, setStep] = useState(() => (parseCoordinates(form.draft) ? Math.min(STEPS.length, Math.max(1, Number(params?.step) || 1)) - 1 : 0));
  const [previous, setPrevious] = useState<number>();
  const [errors, setErrors] = useState<DraftErrors>({});
  const [duplicates, setDuplicates] = useState<PossibleDuplicate[]>([]);
  const leaving = useRef(false);
  const sending = useRef(false);
  const { draft, comment, approximate, approximateAltitude, dismissedIds } = form;

  const keep = (next: RefugeForm) => {
    if (!queued) saved = next;
    return next;
  };
  const update = (next: Partial<RefugeForm>) => setForm((current) => keep({ ...current, ...next }));
  const set = (change: Partial<RefugeDraft>) => setForm((current) => keep({ ...current, draft: { ...current.draft, ...change } }));
  const text = (field: DraftField) => ({ value: draft[field] as string, onChangeText: (value: string) => set({ [field]: value }), error: errors[field], testID: `refuge-${field}` });
  const goTo = (next: number) => {
    setErrors({});
    setPrevious(step);
    setStep(next);
    navigation.setParams({ step: String(next + 1) } as never);
  };
  usePreventRemove(step > 0, ({ data }) => {
    if (leaving.current) navigation.dispatch(data.action);
    else if (!sending.current) goTo(step - 1);
  });
  const leave = () => {
    leaving.current = true;
    goBack();
  };
  const goNext = () => {
    const found = draftErrors(draft, t);
    if (hasErrors(found, FIELDS_BY_STEP[step])) setErrors(found);
    else goTo(step + 1);
  };
  const placed = () => {
    const point = parseCoordinates(draft)!;
    const from = { latitude: point.lat, longitude: point.long };
    const [neighbour] = all.map((refuge) => ({ refuge, km: distanceKm(from, refuge.coord) })).filter(({ km, refuge }) => km < NEIGHBOUR_KM && (refuge.region || refuge.departement)).sort((a, b) => a.km - b.km);
    // Només s'omple el que ningú no ha escrit
    const fill = approximate || (!draft.region && !draft.departement);
    update({
      approximate: fill && !!neighbour,
      draft: fill ? { ...draft, region: neighbour?.refuge.region ?? '', departement: neighbour?.refuge.departement ?? '' } : draft,
    });
    goTo(1);
    void fillAltitude(point);
  };
  // El servidor la calcula del punt. Si no respon, el camp queda buit i s'omple a mà
  const fillAltitude = async (point: { lat: number; long: number }) => {
    if (draft.altitude.trim() && !approximateAltitude) return;
    const metres = await refugeRepository.getElevation(point.lat, point.long).catch(() => null);
    if (metres === null) return;
    setForm((current) => {
      const untouched = current.draft.altitude === draft.altitude && current.draft.latitude === draft.latitude && current.draft.longitude === draft.longitude;
      return untouched ? keep({ ...current, approximateAltitude: true, draft: { ...current.draft, altitude: String(Math.round(metres)) } }) : current;
    });
  };
  const validate = () => {
    const found = draftErrors(draft, t);
    setErrors(found);
    if (!hasErrors(found)) return true;
    const wrong = FIELDS_BY_STEP.findIndex((fields) => hasErrors(found, fields));
    if (wrong >= 0 && wrong !== step) { goTo(wrong); setErrors(found); }
    return false;
  };
  const send = async () => {
    sending.current = true;
    setDuplicates([]);
    try {
      const proposal = { payload: refugeOfDraft(draft), comment: comment.trim() || undefined };
      const state = await sendOrQueue({ kind: 'refuge', ...proposal, form }, () => propose(proposal));
      if (queued) await discard(queued.id);
      return state;
    } finally {
      sending.current = false;
    }
  };
  const errorText = (error: any) => {
    if (error?.code === POSSIBLE_DUPLICATES_CODE && error.duplicates?.length) {
      setDuplicates(error.duplicates);
      return null;
    }
    return error?.code === LINK_ALREADY_USED_CODE ? t('newRefuge.linkUsed') : getContentErrorMessage(error, t, 'ds.submitFailed').message;
  };
  const steps = STEPS.map((key, index) => ({ label: t(`newRefuge.steps.${key}`), onPress: () => goTo(index) }));

  if (step === 0) {
    return (
      <Screen testID="refuge-form">
        <PlaceStep draft={draft} onChange={set} steps={steps} previousStep={previous} dismissedIds={dismissedIds} onOther={(id) => update({ dismissedIds: [...dismissedIds, id] })} onNext={placed} onOpen={(id) => navigation.navigate('Refuge', { id })} onSame={(refuge) => { leaving.current = true; navigation.replace('EditRefuge', { id: refuge.id }); }} />
      </Screen>
    );
  }

  const back = <View style={styles.back}><Button testID="refuge-back" kind="secondary" label={t('newRefuge.back')} onPress={() => goTo(step - 1)} /></View>;
  const inside = draft.amenities.map((key, index) => (index ? t(`amenities.${key}`).toLowerCase() : t(`amenities.${key}`)));
  const data = [draft.name.trim(), draft.region.trim() || draft.departement.trim(), draft.altitude.trim() ? formatAltitude(Number(draft.altitude), i18n.language) : null, draft.places.trim() ? t('newRefuge.placesShort', { count: Number(draft.places) }) : null].filter(Boolean).join(', ');
  return (
    <Screen testID="refuge-form">
      <Header title={t('newRefuge.title')} subtitle={t('newRefuge.step', { step: step + 1, total: STEPS.length })} backIcon="close" backLabel={t('newRefuge.close')} onBack={leave} />
      <Steps steps={steps} current={step} from={previous} />
      <Body aboveFooter key={step} gap={step === 3 ? spacing.s16 : step === 2 ? spacing.s24 : spacing.s20} padding={styles.body}>
        {step === 1 ? (
          <>
            {approximate || approximateAltitude ? <Note kind="warning" text={t(approximate && approximateAltitude ? 'newRefuge.autofillAll' : approximate ? 'newRefuge.autofill' : 'newRefuge.autofillAltitude')} /> : null}
            <Field label={t('newRefuge.name')} maxLength={LIMITS.name} {...text('name')} />
            <Row gap={spacing.s12} align="flex-start">
              <View style={styles.half}><Field label={t('newRefuge.town')} approximate={approximate} maxLength={LIMITS.place} {...text('region')} /></View>
              <View style={styles.half}><Field label={t('newRefuge.region')} approximate={approximate} maxLength={LIMITS.place} {...text('departement')} /></View>
            </Row>
            <Field label={t('newRefuge.altitude')} approximate={approximateAltitude} inputMode="numeric" maxLength={4} {...text('altitude')} />
            <PlacesStepper value={draft.places} onChange={(places) => set({ places })} />
          </>
        ) : null}
        {step === 2 ? (
          <>
            <Column gap={spacing.s10}><Text variant="card">{t('newRefuge.kind')}</Text><KindPicker value={draft.kind} onChange={(kind) => set({ kind })} /></Column>
            <Column gap={spacing.s10}><Text variant="card">{t('newRefuge.condition')}<Text variant="small" tone="soft">{` ${t('ds.optional')}`}</Text></Text><ConditionPicker value={draft.condition} onChange={(condition) => set({ condition })} /></Column>
          </>
        ) : null}
        {step === 3 ? (
          <>
            <Column gap={spacing.s4}><Text variant="section">{t('newRefuge.inside')}</Text><Text variant="small" tone="soft">{t('newRefuge.insideText')}</Text></Column>
            <AmenityPicker value={draft} onChange={set} />
          </>
        ) : null}
        {step === 4 ? (
          <>
            <Card>
              <Rows>
                <SummaryRow testID="summary-where" label={t('newRefuge.steps.where')} value={`${draft.latitude}, ${draft.longitude}`} onPress={() => goTo(0)} />
                <SummaryRow testID="summary-data" label={t('newRefuge.steps.data')} value={data} onPress={() => goTo(1)} />
                <SummaryRow testID="summary-kind" label={t('newRefuge.kindAndCondition')} value={[t(`kinds.${draft.kind}`), draft.condition === null ? null : t(`conditions.${draft.condition}`).toLowerCase()].filter(Boolean).join(', ')} onPress={() => goTo(2)} />
                <SummaryRow testID="summary-inside" label={t('newRefuge.steps.inside')} value={inside.length > 1 ? t('propose.and', { first: inside.slice(0, -1).join(', '), last: inside.at(-1) }) : inside[0] ?? t('newRefuge.insideNone')} onPress={() => goTo(3)} />
              </Rows>
            </Card>
            <Field label={t('newRefuge.description')} optional area={70} maxLength={LIMITS.description} hint={t('newRefuge.characters', { count: draft.description.length })} {...text('description')} />
            <Field label={t('newRefuge.links')} optional multiline hint={t('newRefuge.linksHint')} placeholder="https://" keyboardType="url" autoCapitalize="none" autoCorrect={false} {...text('links')} />
            <Field testID="refuge-comment" label={t('newRefuge.comment')} optional area={48} maxLength={LIMITS.comment} placeholder={t('newRefuge.commentPlaceholder')} value={comment} onChangeText={(value) => update({ comment: value })} />
            {duplicates.map(({ id, name, distance_m }) => (
              <Column key={id} gap={spacing.s8}>
                <Note kind="error" text={t('newRefuge.duplicate', { name, distance: Math.round(distance_m) })} />
                <Button testID={`duplicate-${id}`} kind="secondary" label={t('newRefuge.openDuplicate', { name })} onPress={() => navigation.navigate('Refuge', { id })} />
              </Column>
            ))}
            <SubmitError />
          </>
        ) : null}
      </Body>
      <Footer note={step === 4 ? t('newRefuge.note') : undefined}>
        {back}
        <View style={styles.flex}>
          {step < 4 ? <Button testID="refuge-next" label={t('newRefuge.next')} onPress={goNext} /> : (
            <SubmitButton testID="refuge-submit" label={t('newRefuge.submit')} validate={validate} action={send} errorText={errorText} onDone={(state) => { keep(NOTHING); leaving.current = true; show(t(state === 'queued' ? 'state.queued' : 'propose.sent')); navigation.popTo('MyProposals'); }} />
          )}
        </View>
      </Footer>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  half: { flex: 1, minWidth: 0 },
  back: { width: 118 },
  body: { paddingTop: spacing.s16, paddingBottom: spacing.s8 },
  summary: { flexDirection: 'row', alignItems: 'center', gap: spacing.s12, minHeight: 60, paddingVertical: spacing.s10, paddingLeft: spacing.s16, paddingRight: spacing.s14 },
});
