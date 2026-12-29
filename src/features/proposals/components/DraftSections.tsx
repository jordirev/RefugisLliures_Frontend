import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Card, ConditionPicker, Field, Row, Rows, spacing } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import { formatAltitude } from '../../../utils/numbers';
import { isChanged, LIMITS, type DraftErrors, type DraftField, type RefugeDraft } from '../refugeDraft';
import { AmenityPicker } from './AmenityPicker';
import { CorrectionRow } from './CorrectionRow';
import { KindPicker } from './KindPicker';
import { PlacesStepper } from './PlacesStepper';

export type Section = 'name' | 'place' | 'coord' | 'type' | 'condition' | 'altitude' | 'places' | 'amenities' | 'description' | 'links';
export const FIELDS: Record<Section, readonly DraftField[]> = {
  name: ['name'], place: ['region', 'departement'], coord: ['latitude', 'longitude'], type: ['kind'], condition: ['condition'], altitude: ['altitude'], places: ['places'], amenities: ['amenities', 'brokenWall'], description: ['description'], links: ['links'],
};

interface DraftSectionsProps {
  sections: readonly Section[];
  original: RefugeDraft;
  draft: RefugeDraft;
  onChange: (change: Partial<RefugeDraft>) => void;
  errors: DraftErrors;
  open: Section | null;
  onOpen: (section: Section | null) => void;
  onPickPoint: () => void;
}

export function DraftSections({ sections, original, draft, onChange, errors, open, onOpen, onPickPoint }: DraftSectionsProps) {
  const { t, i18n } = useTranslation();
  const text = (field: DraftField) => ({ value: draft[field] as string, onChangeText: (value: string) => onChange({ [field]: value }), error: errors[field], testID: `correct-${field}-input` });
  const describe = (section: Section, source: RefugeDraft): string => {
    const or = (value: string) => value.trim() || t('propose.empty');
    if (section === 'place') return or([source.region.trim(), source.departement.trim()].filter(Boolean).join(', '));
    if (section === 'coord') return `${source.latitude}, ${source.longitude}`;
    if (section === 'type') return t(`kinds.${source.kind}`);
    if (section === 'condition') return source.condition === null ? t('propose.empty') : t(`conditions.${source.condition}`);
    if (section === 'altitude') return /^\d+$/.test(source.altitude.trim()) ? formatAltitude(Number(source.altitude), i18n.language) : or(source.altitude);
    if (section === 'amenities') {
      const things = t('editRefugePage.things', { count: source.amenities.length });
      const different = [...original.amenities, ...draft.amenities].filter((key) => original.amenities.includes(key) !== draft.amenities.includes(key));
      return different.length === 1 ? t(source.amenities.includes(different[0]) ? 'editRefugePage.with' : 'editRefugePage.without', { things, name: t(`amenities.${different[0]}`).toLowerCase() }) : things;
    }
    return or(source[FIELDS[section][0]] as string);
  };
  const editors: Record<Section, React.ReactNode> = {
    name: <Field label={t('propose.field.name')} maxLength={LIMITS.name} {...text('name')} />,
    place: <><Field label={t('propose.field.region')} maxLength={LIMITS.place} {...text('region')} /><Field label={t('propose.field.departement')} maxLength={LIMITS.place} {...text('departement')} /></>,
    coord: (
      <>
        <Button testID="correct-coord-map" kind="secondary" icon="map" label={t('editRefugePage.pickOnMap')} onPress={onPickPoint} />
        <Row gap={spacing.s12} align="flex-start">
          <View style={styles.half}><Field label={t('newRefuge.latitude')} keyboardType="numbers-and-punctuation" {...text('latitude')} /></View>
          <View style={styles.half}><Field label={t('newRefuge.longitude')} keyboardType="numbers-and-punctuation" {...text('longitude')} /></View>
        </Row>
      </>
    ),
    type: <KindPicker value={draft.kind} onChange={(kind) => onChange({ kind })} />,
    condition: <ConditionPicker value={draft.condition} onChange={(condition) => onChange({ condition })} />,
    altitude: <Field label={t('newRefuge.altitude')} inputMode="numeric" maxLength={4} {...text('altitude')} />,
    places: <PlacesStepper value={draft.places} onChange={(places) => onChange({ places })} />,
    amenities: <AmenityPicker compact value={draft} onChange={onChange} />,
    description: <Field label={t('propose.field.description')} area={110} maxLength={LIMITS.description} {...text('description')} />,
    links: <Field label={t('propose.field.links')} area={70} hint={t('newRefuge.linksHint')} keyboardType="url" autoCapitalize="none" autoCorrect={false} {...text('links')} />,
  };
  return (
    <Card>
      <Rows inset={0}>
        {sections.map((section) => (
          <CorrectionRow
            key={section}
            testID={`correct-${section}`}
            label={t(section === 'place' ? 'editRefugePage.place' : section === 'amenities' ? 'editRefugePage.amenities' : `propose.field.${section}`)}
            value={describe(section, draft)}
            before={isChanged(original, draft, FIELDS[section]) ? describe(section, original) : null}
            open={open === section}
            onToggle={() => onOpen(open === section ? null : section)}
            onRestore={() => { onChange(Object.fromEntries(FIELDS[section].map((field) => [field, original[field]]))); onOpen(null); }}
          >
            {editors[section]}
          </CorrectionRow>
        ))}
      </Rows>
    </Card>
  );
}

const styles = StyleSheet.create({ half: { flex: 1, minWidth: 0 } });
