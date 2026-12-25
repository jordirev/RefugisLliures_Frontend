import React, { useState } from 'react';
import { useRoute, type RouteProp } from '@react-navigation/native';
import type { RootStackParamList } from '../../../shell/navigation/types';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import { Button, Screen, useGoBack } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import { kindOf } from '../../shared/refugeView';
import { useKnownRefuge } from '../../shared/useKnownRefuge';
import { pointAt, PointPicker, usePointPicker, type Point } from '../components/PointPicker';
import { parseCoordinates } from '../refugeDraft';

/** El mapa necessita tots els decimals per obrir-se al lloc. */
const startAt = ({ latitude, longitude }: Point): Point => (parseCoordinates({ latitude, longitude }) ? { latitude, longitude } : pointAt(Number(latitude), Number(longitude)));

/** Triar al mapa on és un refugi que ja existeix. El punt torna a la correcció, que és qui l'envia. */
export function RefugePointScreen() {
  const { t } = useTranslation();
  const navigation = useAppNavigation();
  const goBack = useGoBack();
  const { params } = useRoute<RouteProp<RootStackParamList, 'RefugePoint'>>();
  const { refuge } = useKnownRefuge(params.id);
  const [start] = useState(() => startAt(params));
  const [point, setPoint] = useState(start);
  const picker = usePointPicker(point, (change) => setPoint((current) => ({ ...current, ...change })), false);
  const confirm = () => {
    if (!picker.check()) return;
    if (point.latitude === start.latitude && point.longitude === start.longitude) goBack();
    else navigation.popTo('EditRefuge', { id: params.id, ...point });
  };
  return (
    <Screen testID="refuge-point">
      <PointPicker picker={picker} kind={kindOf(refuge?.type)} title={t('editRefugePage.pointTitle')} subtitle={refuge?.name ?? ''} closeIcon="arrowLeft" closeLabel={t('ds.back')}>
        <Button testID="point-here" label={t('newRefuge.here')} onPress={confirm} />
      </PointPicker>
    </Screen>
  );
}
