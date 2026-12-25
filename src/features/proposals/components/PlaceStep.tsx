import React, { useMemo } from 'react';
import { StyleSheet } from 'react-native';
import { Button, Column, Icon, Row, Steps, Text, spacing, useColors, type StepItem } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import type { Location } from '../../../models';
import { useExplorer } from '../../map';
import { RefugeListItem } from '../../shared/RefugeListItem';
import { distanceKm } from '../../shared/refugeView';
import type { RefugeDraft } from '../refugeDraft';
import { PointPicker, usePointPicker } from './PointPicker';

const NEAR_KM = 0.5;

interface PlaceStepProps {
  draft: RefugeDraft;
  onChange: (change: Partial<RefugeDraft>) => void;
  steps: readonly StepItem[];
  /** Refugi proper que ja s'ha dit que no és el mateix. */
  dismissedId: string | null;
  onNext: (nearId: string | null) => void;
  onSame: (refuge: Location) => void;
  /** Obre la fitxa del refugi proper per acabar de comprovar si és el mateix. */
  onOpen: (id: string) => void;
}

/** Pas 1: on és. Si ja hi ha un refugi a prop, es pregunta si és el mateix. */
export function PlaceStep({ draft, onChange, steps, dismissedId, onNext, onSame, onOpen }: PlaceStepProps) {
  const colors = useColors();
  const { t } = useTranslation();
  const { all } = useExplorer();
  const picker = usePointPicker(draft, onChange, !!draft.latitude);
  const { coordinates, touched, check } = picker;
  const near = useMemo(() => {
    if (!coordinates || !touched) return null;
    const from = { latitude: coordinates.lat, longitude: coordinates.long };
    const [closest] = all.map((refuge) => ({ refuge, km: distanceKm(from, refuge.coord) })).filter(({ km }) => km < NEAR_KM).sort((a, b) => a.km - b.km);
    return closest && closest.refuge.id !== dismissedId ? closest : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, coordinates?.lat, coordinates?.long, dismissedId, touched]);
  const next = () => { if (check()) onNext(near?.refuge.id ?? null); };

  return (
    <PointPicker
      picker={picker}
      kind={draft.kind}
      title={t('newRefuge.title')}
      subtitle={t('newRefuge.step', { step: 1, total: steps.length })}
      closeIcon="close"
      closeLabel={t('newRefuge.close')}
      progress={<Steps steps={steps} current={0} style={styles.steps} />}
      notice={near ? (
        <Column gap={spacing.s10}>
          <Row gap={spacing.s10}><Icon name="warning" size={22} color={colors.warning} /><Text variant="card" style={styles.flex}>{t('newRefuge.nearTitle', { distance: Math.max(10, Math.round(near.km * 100) * 10) })}</Text></Row>
          <RefugeListItem refuge={near.refuge} onPress={onOpen} right={<Icon name="chevronRight" size={20} color={colors.textSoft} />} />
        </Column>
      ) : null}
    >
      {near ? (
        <Column gap={spacing.s10}>
          <Button testID="near-same" label={t('newRefuge.nearYes')} onPress={() => onSame(near.refuge)} />
          <Button testID="near-other" kind="secondary" label={t('newRefuge.nearNo')} onPress={next} />
        </Column>
      ) : <Button testID="place-here" label={t('newRefuge.here')} onPress={next} />}
    </PointPicker>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  steps: { paddingTop: spacing.s4, paddingHorizontal: spacing.s12, paddingBottom: spacing.s2 },
});
