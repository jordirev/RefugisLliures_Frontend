import React, { useState } from 'react';
import { Linking, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { useRoute, type RouteProp } from '@react-navigation/native';
import type { RootStackParamList } from '../../../shell/navigation/types';
import { Body, Button, Card, Column, Header, Note, Row, Screen, Text, radius, spacing } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import { locationRepository, type UserCoordinates } from '../../../repositories';
import { formatAltitude, formatCoordinate } from '../../../utils/numbers';
import { useKnownRefuge } from '../../shared/useKnownRefuge';

function Coordinate({ label, value }: { label: string; value: number }) {
  return (
    <Column gap={spacing.s2} accessible accessibilityLabel={`${label}: ${formatCoordinate(value)}`}>
      <Text variant="small" tone="soft">{label}</Text>
      <Text variant="display" accessibilityRole="text" numeric selectable>{formatCoordinate(value)}</Text>
    </Column>
  );
}

/** Tot el que cal dir al 112, amb números grossos. No demana res a la xarxa. */
export function EmergencyScreen() {
  const { t, i18n } = useTranslation();
  const { params } = useRoute<RouteProp<RootStackParamList, 'Emergency'>>();
  const { refuge } = useKnownRefuge(params.refugeId);
  const [mine, setMine] = useState<UserCoordinates | null>(null);
  const [locating, setLocating] = useState(false);
  const [failed, setFailed] = useState(false);
  const locate = async () => {
    setLocating(true);
    setFailed(false);
    const position = await locationRepository.getCurrent().catch(() => null);
    setLocating(false);
    setMine(position);
    setFailed(!position);
  };
  const latitude = mine?.latitude ?? refuge?.coord.lat;
  const longitude = mine?.longitude ?? refuge?.coord.long;
  const place = refuge ? [refuge.name, refuge.departement, typeof refuge.altitude === 'number' ? formatAltitude(refuge.altitude, i18n.language) : null].filter(Boolean).join(', ') : '';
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
              {!mine ? <Text weight="semibold">{place}</Text> : null}
            </Column>
          </Card>
        ) : null}
        {failed ? <Note kind="warning" text={t('emergency.noLocation')} /> : null}
        <Button testID="emergency-location" kind="secondary" icon="locate" busy={locating} label={t(mine ? 'emergency.useRefuge' : 'emergency.useMine')} onPress={mine ? () => setMine(null) : locate} />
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
