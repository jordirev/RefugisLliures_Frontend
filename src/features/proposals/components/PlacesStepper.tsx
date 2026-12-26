import React from 'react';
import { Column, Row, Stepper, Text, spacing } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import { LIMITS } from '../refugeDraft';

/** Un graó per sota de zero: no saber quantes places hi ha no és el mateix que dir que no n'hi ha cap. */
const UNKNOWN = -1;

/** Places per dormir, amb el mateix comptador que la gent d'una visita. Un text buit vol dir que no se sap. */
export function PlacesStepper({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const { t } = useTranslation();
  const count = value.trim() ? Number(value) : UNKNOWN;
  return (
    <Row gap={spacing.s10}>
      <Column flex={1} gap={1}>
        <Text weight="medium">{t('newRefuge.sleeps')}</Text>
        {count === UNKNOWN ? <Text variant="small" tone="soft">{t('newRefuge.sleepsUnknown')}</Text> : null}
      </Column>
      <Stepper
        value={count}
        min={UNKNOWN}
        max={LIMITS.places}
        format={(places) => (places === UNKNOWN ? '–' : String(places))}
        onChange={(places) => onChange(places === UNKNOWN ? '' : String(places))}
        decreaseLabel={t('newRefuge.sleepsLess')}
        increaseLabel={t('newRefuge.sleepsMore')}
      />
    </Row>
  );
}
