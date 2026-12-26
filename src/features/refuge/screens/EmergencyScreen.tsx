import React, { useCallback, useEffect, useState } from 'react';
import { Linking, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { useRoute, type RouteProp } from '@react-navigation/native';
import type { RootStackParamList } from '../../../shell/navigation/types';
import { Body, Button, Card, Column, Header, Note, Row, Screen, Text, radius, spacing } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import { locationRepository, type ExactPosition } from '../../../repositories';
import { formatAltitude, formatCoordinate } from '../../../utils/numbers';
import { placeOf } from '../../shared/refugeView';
import { useKnownRefuge } from '../../shared/useKnownRefuge';

function Coordinate({ label, value }: { label: string; value: number }) {
  return (
    <Column gap={spacing.s2} accessible accessibilityLabel={`${label}: ${formatCoordinate(value)}`}>
      <Text variant="small" tone="soft">{label}</Text>
      <Text variant="display" accessibilityRole="text" numeric selectable>{formatCoordinate(value)}</Text>
    </Column>
  );
}

/** A partir d'aquí, la persona es pot haver mogut prou perquè calgui dir-ho. */
const OLD_MINUTES = 2;

/** Fins a quin punt es pot refiar qui llegeix les coordenades. */
function Trust({ position }: { position: ExactPosition }) {
  const { t } = useTranslation();
  const { accuracy, minutesOld } = position;
  if (minutesOld >= OLD_MINUTES) {
    return <Note kind="warning" text={minutesOld < 60 ? t('emergency.oldMinutes', { minutes: minutesOld }) : t('emergency.oldHours', { hours: Math.round(minutesOld / 60) })} />;
  }
  return accuracy === null ? null : <Text variant="small" tone="soft">{t('emergency.accuracy', { meters: Math.max(1, Math.round(accuracy)) })}</Text>;
}

/**
 * Tot el que cal dir al 112, amb números grossos. No demana res a la xarxa.
 * Des d'un refugi comença amb les coordenades del refugi; des del mapa, busca les de la persona.
 */
export function EmergencyScreen() {
  const { t, i18n } = useTranslation();
  const { params } = useRoute<RouteProp<RootStackParamList, 'Emergency'>>();
  const refugeId = params?.refugeId;
  const { refuge } = useKnownRefuge(refugeId);
  const [mine, setMine] = useState<ExactPosition | null>(null);
  const [locating, setLocating] = useState(!refugeId);
  const [failed, setFailed] = useState(false);
  const find = useCallback(async () => {
    const position = await locationRepository.getExact().catch(() => null);
    setLocating(false);
    setMine((current) => position ?? current);
    setFailed(!position);
  }, []);
  const locate = () => {
    setLocating(true);
    setFailed(false);
    void find();
  };
  useEffect(() => {
    if (!refugeId) void find();
  }, [refugeId, find]);
  const latitude = mine?.latitude ?? refuge?.coord.lat;
  const longitude = mine?.longitude ?? refuge?.coord.long;
  const place = refuge ? [refuge.name, placeOf(refuge), typeof refuge.altitude === 'number' ? formatAltitude(refuge.altitude, i18n.language) : null].filter(Boolean).join(', ') : '';
  return (
    <Screen testID="emergency-screen">
      <Header title={t('emergency.title')} subtitle={refuge?.name} />
      <Body gap={spacing.s16} padding={styles.body}>
        <Button testID="call-112" kind="danger" icon="phone" large label={t('emergency.call')} onPress={() => Linking.openURL('tel:112').catch(() => undefined)} />
        {latitude !== undefined && longitude !== undefined ? (
          <Card padded>
            <Column gap={spacing.s12}>
              <Text>{t(mine ? 'emergency.sayMine' : 'emergency.say')}</Text>
              <Coordinate label={t('emergency.latitude')} value={latitude} />
              <Coordinate label={t('emergency.longitude')} value={longitude} />
              {mine ? <Trust position={mine} /> : <Text weight="semibold">{place}</Text>}
            </Column>
          </Card>
        ) : locating && !refugeId ? <Text testID="emergency-locating" align="center" accessibilityLiveRegion="polite">{t('emergency.locating')}</Text> : null}
        {failed ? <Note kind="warning" text={t(refugeId ? 'emergency.noLocation' : 'emergency.noLocationAlone')} /> : null}
        <Button testID="emergency-location" kind="secondary" icon="locate" busy={locating} label={t(!refugeId ? 'emergency.searchAgain' : mine ? 'emergency.useRefuge' : 'emergency.useMine')} onPress={mine && refugeId ? () => setMine(null) : locate} />
        {refuge?.emergency_radio ? (
          <Card>
            <Row gap={spacing.s14} style={styles.radio}>
              <Image source={require('../../../assets/images/emergency-radio.jpg')} style={styles.radioImage} contentFit="cover" />
              <Column flex={1} gap={3}>
                <Text variant="card">{t('emergency.radioTitle')}</Text>
                <Text variant="small" tone="soft">{t('emergency.radioText')}</Text>
              </Column>
            </Row>
          </Card>
        ) : null}
        <Text variant="small" tone="soft" align="center">{t('emergency.offline')}</Text>
      </Body>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { paddingTop: spacing.s14, paddingBottom: spacing.s24 },
  radio: { paddingVertical: spacing.s10, paddingLeft: spacing.s10, paddingRight: spacing.s16 },
  radioImage: { width: 88, height: 88, borderRadius: radius.thumb },
});
