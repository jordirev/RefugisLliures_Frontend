import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import type { RootStackParamList } from '../../../shell/navigation/types';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import { Body, Button, Card, Field, Footer, Header, Row, Rows, Screen, Skeleton, SubmitButton, SubmitError, Text, radius, spacing, useSnackbar } from '../../../design-system';
import { useUpdateRefugeProposal } from '../../../hooks/useProposalsQuery';
import { useTranslation } from '../../../hooks/useTranslation';
import type { Location } from '../../../models';
import { LINK_ALREADY_USED_CODE } from '../../../repositories';
import { getContentErrorMessage } from '../../../utils/apiErrorMessage';
import { formatAltitude } from '../../../utils/numbers';
import { ErrorState } from '../../shared/ErrorState';
import { sendOrQueue } from '../../shared/sendOrQueue';
import { useQueuedText } from '../../shared/useUnsent';
import { useKnownRefuge } from '../../shared/useKnownRefuge';
import { AmenityPicker } from '../components/AmenityPicker';
import { CorrectionRow } from '../components/CorrectionRow';
import { KindPicker } from '../components/KindPicker';
import { PlacesStepper } from '../components/PlacesStepper';
import { correctionOf, draftErrors, draftOf, hasErrors, isChanged, LIMITS, parseCoordinates, type DraftErrors, type DraftField, type RefugeDraft } from '../refugeDraft';

type Section = 'name' | 'place' | 'coord' | 'type' | 'altitude' | 'places' | 'amenities' | 'description' | 'links';
const FIELDS: Record<Section, readonly DraftField[]> = {
  name: ['name'], place: ['region', 'departement'], coord: ['latitude', 'longitude'], type: ['kind'], altitude: ['altitude'], places: ['places'], amenities: ['amenities', 'brokenWall'], description: ['description'], links: ['links'],
};
const SECTIONS = Object.keys(FIELDS) as Section[];

function Correction({ refuge, picked }: { refuge: Location; picked: RootStackParamList['EditRefuge'] }) {
  const { t, i18n } = useTranslation();
  const navigation = useAppNavigation();
  const { show } = useSnackbar();
  const queuedText = useQueuedText();
  const { mutateAsync: propose } = useUpdateRefugeProposal();
  const [original] = useState(() => draftOf(refuge));
  const [draft, setDraft] = useState(original);
  const [open, setOpen] = useState<Section | null>(null);
  const [comment, setComment] = useState('');
  const [errors, setErrors] = useState<DraftErrors>({});
  const [commentError, setCommentError] = useState<string | null>(null);
  const [nothing, setNothing] = useState(false);
  const set = (change: Partial<RefugeDraft>) => { setNothing(false); setDraft((current) => ({ ...current, ...change })); };
  // Cada cop que es torna del mapa els paràmetres són un objecte nou, encara que el punt sigui el mateix
  useEffect(() => {
    if (!picked.latitude || !picked.longitude) return;
    const { latitude, longitude } = picked;
    setNothing(false);
    setDraft((current) => ({ ...current, latitude, longitude }));
    setErrors((current) => ({ ...current, latitude: undefined, longitude: undefined }));
    setOpen('coord');
  }, [picked]);
  // S'obre un cop pintada la pantalla: així es desplaça fins a l'apartat
  useEffect(() => { if (picked.section) setOpen(picked.section); }, [picked.section]);
  const pickOnMap = () => {
    const { latitude, longitude } = parseCoordinates(draft) ? draft : original;
    navigation.navigate('RefugePoint', { id: refuge.id, latitude, longitude });
  };
  const text = (field: DraftField) => ({ value: draft[field] as string, onChangeText: (value: string) => set({ [field]: value }), error: errors[field], testID: `correct-${field}-input` });
  const changed = SECTIONS.filter((section) => isChanged(original, draft, FIELDS[section]));

  const describe = (section: Section, source: RefugeDraft): string => {
    const or = (value: string) => value.trim() || t('propose.empty');
    if (section === 'place') return or([source.region.trim(), source.departement.trim()].filter(Boolean).join(', '));
    if (section === 'coord') return `${source.latitude}, ${source.longitude}`;
    if (section === 'type') return t(`kinds.${source.kind}`);
    if (section === 'altitude') return /^\d+$/.test(source.altitude.trim()) ? formatAltitude(Number(source.altitude), i18n.language) : or(source.altitude);
    if (section === 'amenities') {
      const things = t('editRefugePage.things', { count: source.amenities.length });
      // Un sol equipament de diferència es diu pel nom; amb més, el nombre ja ho explica
      const different = [...original.amenities, ...draft.amenities].filter((key) => original.amenities.includes(key) !== draft.amenities.includes(key));
      return different.length === 1 ? t(source.amenities.includes(different[0]) ? 'editRefugePage.with' : 'editRefugePage.without', { things, name: t(`amenities.${different[0]}`).toLowerCase() }) : things;
    }
    return or(source[FIELDS[section][0]] as string);
  };
  const validate = () => {
    const found = draftErrors(draft, t);
    setErrors(found);
    const wrong = SECTIONS.find((section) => hasErrors(found, FIELDS[section]));
    if (wrong) setOpen(wrong);
    setNothing(!changed.length);
    const missing = LIMITS.correctionComment - comment.trim().length;
    setCommentError(missing > 0 ? t('editRefugePage.seenShort', { count: missing }) : null);
    return !wrong && changed.length > 0 && missing <= 0;
  };
  /** La proposta, o `null` si s'ha desat per enviar-la després. */
  const send = async () => {
    const correction = { refugeId: refuge.id, payload: correctionOf(original, draft), comment: comment.trim() };
    let proposal: { id: string } | null = null;
    const state = await sendOrQueue({ kind: 'correction', ...correction }, async () => { proposal = await propose(correction); });
    return state === 'sent' ? proposal : null;
  };
  const editors: Record<Section, React.ReactNode> = {
    name: <Field label={t('propose.field.name')} maxLength={LIMITS.name} {...text('name')} />,
    place: <><Field label={t('propose.field.region')} maxLength={LIMITS.place} {...text('region')} /><Field label={t('propose.field.departement')} maxLength={LIMITS.place} {...text('departement')} /></>,
    coord: (
      <>
        <Button testID="correct-coord-map" kind="secondary" icon="map" label={t('editRefugePage.pickOnMap')} onPress={pickOnMap} />
        <Row gap={spacing.s12} align="flex-start">
          <View style={styles.half}><Field label={t('newRefuge.latitude')} keyboardType="numbers-and-punctuation" {...text('latitude')} /></View>
          <View style={styles.half}><Field label={t('newRefuge.longitude')} keyboardType="numbers-and-punctuation" {...text('longitude')} /></View>
        </Row>
      </>
    ),
    type: <KindPicker value={draft.kind} onChange={(kind) => set({ kind })} />,
    altitude: <Field label={t('newRefuge.altitude')} inputMode="numeric" maxLength={4} {...text('altitude')} />,
    places: <PlacesStepper value={draft.places} onChange={(places) => set({ places })} />,
    amenities: <AmenityPicker compact value={draft} onChange={set} />,
    description: <Field label={t('propose.field.description')} area={110} maxLength={LIMITS.description} {...text('description')} />,
    links: <Field label={t('propose.field.links')} area={70} hint={t('newRefuge.linksHint')} keyboardType="url" autoCapitalize="none" autoCorrect={false} {...text('links')} />,
  };
  return (
    <>
      <Body aboveFooter gap={18} padding={styles.body}>
        <Text tone="soft">{t('editRefugePage.intro', { count: changed.length })}</Text>
        <Card>
          <Rows inset={0}>
            {SECTIONS.map((section) => (
              <CorrectionRow
                key={section}
                testID={`correct-${section}`}
                label={t(section === 'place' ? 'editRefugePage.place' : section === 'amenities' ? 'editRefugePage.amenities' : `propose.field.${section}`)}
                value={describe(section, draft)}
                before={changed.includes(section) ? describe(section, original) : null}
                open={open === section}
                onToggle={() => setOpen(open === section ? null : section)}
                onRestore={() => { set(Object.fromEntries(FIELDS[section].map((field) => [field, original[field]]))); setOpen(null); }}
              >
                {editors[section]}
              </CorrectionRow>
            ))}
          </Rows>
        </Card>
        {nothing ? <Text variant="small" tone="danger" accessibilityRole="alert">{t('editRefugePage.nothing')}</Text> : null}
        <Field testID="correct-comment" label={t('editRefugePage.seen')} area={66} maxLength={LIMITS.comment} value={comment} onChangeText={setComment} error={commentError} hint={t('editRefugePage.seenHint')} />
        <SubmitError />
      </Body>
      <Footer vertical>
        <SubmitButton
          testID="correct-submit"
          label={t('editRefugePage.submit')}
          validate={validate}
          action={send}
          errorText={(error) => (error?.code === LINK_ALREADY_USED_CODE ? t('newRefuge.linkUsed') : getContentErrorMessage(error, t, 'ds.submitFailed').message)}
          onDone={(proposal: { id: string } | null) => {
            show(proposal ? t('propose.sent') : queuedText);
            if (proposal) navigation.replace('Proposal', { id: proposal.id });
            else navigation.replace('MyProposals');
          }}
        />
      </Footer>
    </>
  );
}

export function EditRefugeScreen() {
  const { t } = useTranslation();
  const { params } = useRoute<RouteProp<RootStackParamList, 'EditRefuge'>>();
  const { refuge, isError, retry } = useKnownRefuge(params.id);
  return (
    <Screen testID="edit-refuge">
      <Header title={t('editRefugePage.title')} subtitle={refuge?.name} />
      {refuge ? <Correction refuge={refuge} picked={params} /> : isError ? <ErrorState title={t('state.errorRefuge')} onRetry={() => retry()} /> : <Body><Skeleton width="100%" height={420} rounded={radius.card} /></Body>}
    </Screen>
  );
}

const styles = StyleSheet.create({ body: { paddingTop: spacing.s12, paddingBottom: spacing.s8 }, half: { flex: 1, minWidth: 0 } });
