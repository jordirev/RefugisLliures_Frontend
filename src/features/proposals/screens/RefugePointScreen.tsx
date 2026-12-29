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
import { useProposal } from '../useProposal';

const startAt = ({ latitude, longitude }: Point): Point => (parseCoordinates({ latitude, longitude }) ? { latitude, longitude } : pointAt(Number(latitude), Number(longitude)));

function PickPoint({ from, name, type, onPick }: { from: Point; name?: string; type?: string; onPick: (point: Point) => void }) {
  const { t } = useTranslation();
  const goBack = useGoBack();
  const [start] = useState(() => startAt(from));
  const [point, setPoint] = useState(start);
  const picker = usePointPicker(point, (change) => setPoint((current) => ({ ...current, ...change })), false);
  const confirm = () => {
    if (!picker.check()) return;
    if (point.latitude === start.latitude && point.longitude === start.longitude) goBack();
    else onPick(point);
  };
  return (
    <Screen testID="refuge-point">
      <PointPicker picker={picker} kind={kindOf(type)} title={t('editRefugePage.pointTitle')} subtitle={name ?? ''} closeIcon="arrowLeft" closeLabel={t('ds.back')}>
        <Button testID="point-here" label={t('newRefuge.here')} onPress={confirm} />
      </PointPicker>
    </Screen>
  );
}

export function RefugePointScreen() {
  const navigation = useAppNavigation();
  const { params } = useRoute<RouteProp<RootStackParamList, 'RefugePoint'>>();
  const { refuge } = useKnownRefuge(params.id);
  return <PickPoint from={params} name={refuge?.name} type={refuge?.type} onPick={(point) => navigation.popTo('EditRefuge', { id: params.id, ...point })} />;
}

export function ProposalPointScreen() {
  const navigation = useAppNavigation();
  const { params } = useRoute<RouteProp<RootStackParamList, 'ProposalPoint'>>();
  const { name, type } = useProposal(params.id).proposal?.payload ?? {};
  return <PickPoint from={params} name={name} type={type} onPick={(point) => navigation.popTo('Proposal', { id: params.id, ...point })} />;
}
