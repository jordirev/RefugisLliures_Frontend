import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import type { RootStackParamList } from '../../../shell/navigation/types';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import { Body, Button, Card, CheckBadge, Column, Footer, Header, IconButton, Row, Rows, Screen, Skeleton, SubmitButton, SubmitError, Text, spacing, useRevealOnOpen, useSnackbar, themed, useThemed } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import { submitErrorText } from '../../../utils/apiErrorMessage';
import { ErrorState } from '../../shared/ErrorState';
import { RefugeListItem } from '../../shared/RefugeListItem';
import { useTwoTaps } from '../../shared/useTwoTaps';
import { DateBlock } from '../components/DateBlock';
import { GroupButton } from '../components/GroupButton';
import { People } from '../components/People';
import { formatRange, materialsOf } from '../renovationView';
import { useRenovationDetail } from '../useRenovationDetail';

function Materials({ items }: { items: readonly string[] }) {
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  if (!items.length) return null;
  return (
    <Column gap={spacing.s10}>
      <Text variant="section">{t('reform.bring')}</Text>
      <Card>
        <Rows inset={41}>
          {items.map((item, index) => <Row key={index} gap={spacing.s14} style={styles.material}><View style={styles.bullet} /><Text style={styles.item}>{item}</Text></Row>)}
        </Rows>
      </Card>
    </Column>
  );
}

interface CancelProps { joined: number; action: () => Promise<unknown>; errorText: (error: unknown) => string; onDone: () => void }

function CancelRenovation({ joined, action, errorText, onDone }: CancelProps) {
  const { t } = useTranslation();
  const [confirming, setConfirming] = useState(false);
  const warning = useRevealOnOpen(confirming);
  return (
    <View ref={warning} collapsable={false}>
      {confirming ? (
        <Column gap={spacing.s8}>
          <SubmitButton testID="cancel-confirm" kind="danger" label={t('reform.cancelConfirm')} action={action} errorText={errorText} onDone={onDone} />
          <Text variant="small" tone="soft" align="center">{t('reform.cancelText', { count: joined })}</Text>
        </Column>
      ) : <Button testID="cancel-renovation" kind="dangerSoft" label={t('reform.cancel')} onPress={() => setConfirming(true)} />}
    </View>
  );
}

export function RenovationScreen() {
  const styles = useThemed(sheet);
  const { t, i18n } = useTranslation();
  const navigation = useAppNavigation();
  const { params } = useRoute<RouteProp<RootStackParamList, 'Renovation'>>();
  const { show } = useSnackbar();
  const taps = useTwoTaps();
  const { renovation, refuge, people, role, uid, isError, retry, join, leave, cancel, removePerson } = useRenovationDetail(params.id);

  if (isError) return <Screen><Header title={t('reform.detail')} /><ErrorState title={t('state.errorRenovations')} onRetry={retry} /></Screen>;
  if (!renovation) return <Screen><Header title={t('reform.detail')} /><Body><Skeleton width="100%" height={80} rounded={14} /><Skeleton width="100%" height={92} rounded={20} /><Skeleton width="100%" height={160} rounded={20} /></Body></Screen>;

  const dates = formatRange(renovation.ini_date, renovation.fin_date, i18n.language, t);
  const errorText = (error: any) => submitErrorText(error, t);
  const back = () => navigation.popTo('Tabs', { screen: 'Renovations', params: { list: 'mine' } });
  const when = (subtitle: string) => (
    <Row gap={spacing.s14}>
      <DateBlock renovation={renovation} />
      <Column flex={1} gap={spacing.s2}><Text variant="card">{dates}</Text><Text variant="small" tone="soft" testID="renovation-people">{subtitle}</Text></Column>
    </Row>
  );
  const place = refuge ? <RefugeListItem refuge={refuge} onPress={(id) => navigation.navigate('Refuge', { id })} withArrow /> : null;
  const plan = (
    <>
      <Column gap={spacing.s8}><Text variant="section">{t('reform.what')}</Text><Text style={styles.paragraph}>{renovation.description}</Text></Column>
      <Materials items={materialsOf(renovation)} />
    </>
  );

  if (role === 'organiser') {
    return (
      <Screen testID="renovation-organiser">
        <Header title={t('reform.mineDetail')} right={<IconButton testID="edit-renovation" icon="edit" look="raised" label={t('reform.edit')} onPress={() => navigation.navigate('RenovationForm', { id: renovation.id })} />} />
        <Body gap={26} padding={styles.organiserBody} onScrollBeginDrag={taps.disarm}>
          <Column gap={spacing.s14}>
            {when(t('reform.peopleWithYou', { count: people.length }))}
            <GroupButton link={renovation.group_link} />
          </Column>
          {place}
          {plan}
          <People people={people} creatorUid={renovation.creator_uid} me={uid} kick={{ taps, remove: (person, name) => removePerson(person, t('reform.kicked', { name })) }} />
          <CancelRenovation joined={people.length - 1} action={cancel} errorText={errorText} onDone={() => { show(t('reform.cancelled')); back(); }} />
          <SubmitError />
        </Body>
      </Screen>
    );
  }

  if (role === 'participant') {
    return (
      <Screen testID="renovation-joined">
        <Header title={t('reform.detail')} />
        <Body gap={26} padding={styles.joinedBody}>
          <Card padded>
            <Column gap={spacing.s14}>
              <Row gap={spacing.s12}>
                <CheckBadge />
                <Column flex={1} gap={1}><Text variant="card">{t('reform.joinedTitle')}</Text><Text variant="small" tone="soft">{dates}</Text></Column>
              </Row>
              <GroupButton link={renovation.group_link} />
            </Column>
          </Card>
          {place}
          {plan}
          <People people={people} creatorUid={renovation.creator_uid} me={uid} />
          <Button testID="leave-renovation" kind="dangerSoft" label={t('reform.leave')} onPress={() => { leave(); navigation.popTo('Tabs', { screen: 'Renovations', params: { list: 'all' } }); }} />
        </Body>
      </Screen>
    );
  }
  return (
    <Screen testID="renovation-visitor">
      <Header title={t('reform.detail')} />
      <Body aboveFooter gap={26} padding={styles.visitorBody}>
        {when(t('reform.peopleJoined', { count: people.length }))}
        {place}
        {plan}
        <People people={people} creatorUid={renovation.creator_uid} />
        <SubmitError />
      </Body>
      <Footer vertical><SubmitButton testID="join-renovation" label={t('reform.join')} action={join} errorText={errorText} /></Footer>
    </Screen>
  );
}

const sheet = themed((colors) => StyleSheet.create({
  item: { flex: 1, minWidth: 0 },
  paragraph: { lineHeight: 24 },
  material: { minHeight: 50, paddingVertical: spacing.s10, paddingLeft: spacing.s20, paddingRight: spacing.s16 },
  bullet: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.accent },
  visitorBody: { paddingTop: spacing.s14, paddingBottom: spacing.s12 },
  joinedBody: { paddingTop: spacing.s14, paddingBottom: 28 },
  organiserBody: { paddingTop: spacing.s14, paddingBottom: 26 },
}));
