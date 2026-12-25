import React, { useState } from 'react';
import { Linking, Platform, Share, StyleSheet, View } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import type { RootStackParamList } from '../../../shell/navigation/types';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import { Body, Button, Card, CheckBadge, Column, Footer, Header, Icon, IconButton, Row, Rows, Screen, Skeleton, SubmitButton, SubmitError, Text, spacing, useSnackbar, themed, useColors, useThemed } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import { getContentErrorMessage } from '../../../utils/apiErrorMessage';
import { isWebLink, siteOf } from '../../../utils/links';
import { ErrorState } from '../../shared/ErrorState';
import { RefugeListItem } from '../../shared/RefugeListItem';
import { DateBlock } from '../components/DateBlock';
import { People } from '../components/People';
import { formatRange, groupAppOf, materialsOf } from '../renovationView';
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
          {items.map((item, index) => <Row key={index} gap={spacing.s14} style={styles.material}><View style={styles.bullet} /><Text style={styles.flex}>{item}</Text></Row>)}
        </Rows>
      </Card>
    </Column>
  );
}

/** Una reforma. Canvia segons si hi vas, si l'organitzes o si encara t'hi pots apuntar. */
export function RenovationScreen() {
  const colors = useColors();
  const styles = useThemed(sheet);
  const { t, i18n } = useTranslation();
  const navigation = useAppNavigation();
  const { params } = useRoute<RouteProp<RootStackParamList, 'Renovation'>>();
  const { show } = useSnackbar();
  const { renovation, refuge, people, role, uid, isError, retry, join, leave, cancel, removePerson } = useRenovationDetail(params.id);
  const [confirming, setConfirming] = useState(false);

  if (isError) return <Screen><Header title={t('reform.detail')} /><ErrorState title={t('state.errorRenovations')} onRetry={retry} /></Screen>;
  if (!renovation) return <Screen><Header title={t('reform.detail')} /><Body><Skeleton width="100%" height={80} rounded={14} /><Skeleton width="100%" height={92} rounded={20} /><Skeleton width="100%" height={160} rounded={20} /></Body></Screen>;

  const dates = formatRange(renovation.ini_date, renovation.fin_date, i18n.language, t);
  const errorText = (error: any) => getContentErrorMessage(error, t, 'ds.submitFailed').message;
  const back = () => navigation.popTo('Tabs', { screen: 'Renovations', params: { list: 'mine' } });
  const share = async () => {
    const link = Platform.OS === 'web' ? window.location.href : `refugislliures://reforma/${renovation.id}`;
    const message = t('reform.shareText', { refuge: refuge?.name ?? '', dates, description: renovation.description });
    try {
      await Share.share({ message: `${message}\n${link}` });
    } catch {
      // Tancar el full de compartir també arriba aquí: no cal dir res
    }
  };
  const group = isWebLink(renovation.group_link) ? renovation.group_link : null;
  const app = group ? groupAppOf(group) : null;
  const when = (subtitle: string) => (
    <Row gap={spacing.s14}>
      <DateBlock renovation={renovation} />
      <Column flex={1} gap={spacing.s2}><Text variant="card">{dates}</Text><Text variant="small" tone="soft" testID="renovation-people">{subtitle}</Text></Column>
    </Row>
  );
  const place = refuge ? <RefugeListItem refuge={refuge} onPress={(id) => navigation.navigate('Refuge', { id })} right={<View style={styles.chevron}><Icon name="chevronRight" size={17} color={colors.border} strokeWidth={2.2} /></View>} /> : null;
  const what = <Column gap={spacing.s8}><Text variant="section">{t('reform.what')}</Text><Text style={styles.paragraph}>{renovation.description}</Text></Column>;

  if (role === 'organiser') {
    return (
      <Screen testID="renovation-organiser">
        <Header title={t('reform.mineDetail')} right={<IconButton testID="edit-renovation" icon="edit" look="raised" label={t('reform.edit')} onPress={() => navigation.navigate('RenovationForm', { id: renovation.id })} />} />
        <Body gap={22} padding={styles.organiserBody}>
          {when(t('reform.peopleWithYou', { count: people.length }))}
          {place}
          <People people={people} creatorUid={renovation.creator_uid} me={uid} onRemove={(person, name) => removePerson(person, t('reform.kicked', { name }))} />
          {confirming ? (
            <Column gap={spacing.s8}>
              <SubmitButton testID="cancel-confirm" kind="danger" label={t('reform.cancelConfirm')} action={cancel} errorText={errorText} onDone={() => { show(t('reform.cancelled')); back(); }} />
              <Text variant="small" tone="soft" align="center">{t('reform.cancelText', { count: people.length - 1 })}</Text>
            </Column>
          ) : <Button testID="cancel-renovation" kind="dangerSoft" label={t('reform.cancel')} onPress={() => setConfirming(true)} />}
          <SubmitError />
        </Body>
      </Screen>
    );
  }

  const shareButton = <IconButton testID="share-renovation" icon="share" look="raised" label={t('reform.share')} onPress={share} />;
  if (role === 'participant') {
    return (
      <Screen testID="renovation-joined">
        <Header title={t('reform.detail')} right={shareButton} />
        <Body gap={26} padding={styles.joinedBody}>
          <Card padded>
            <Column gap={spacing.s14}>
              <Row gap={spacing.s12}>
                <CheckBadge />
                <Column flex={1} gap={1}><Text variant="card">{t('reform.joinedTitle')}</Text><Text variant="small" tone="soft">{dates}</Text></Column>
              </Row>
              {group ? (
                <Column gap={spacing.s6}>
                  <Button testID="open-group" icon="chat" label={app ? t('reform.openGroup', { app }) : t('reform.openGroupPlain')} onPress={() => Linking.openURL(group).catch(() => show(t('refugePage.linkFailed'), undefined, 'warning'))} />
                  <Text variant="small" tone="soft" align="center">{t('refugePage.opensAt', { site: siteOf(group) })}</Text>
                </Column>
              ) : null}
            </Column>
          </Card>
          {place}
          {what}
          <Materials items={materialsOf(renovation)} />
          <People people={people} creatorUid={renovation.creator_uid} me={uid} />
          <SubmitError />
          <SubmitButton testID="leave-renovation" kind="dangerSoft" label={t('reform.leave')} action={leave} errorText={errorText} onDone={() => { show(t('reform.left')); navigation.popTo('Tabs', { screen: 'Renovations', params: { list: 'all' } }); }} />
        </Body>
      </Screen>
    );
  }
  return (
    <Screen testID="renovation-visitor">
      <Header title={t('reform.detail')} right={shareButton} />
      <Body aboveFooter gap={26} padding={styles.visitorBody}>
        {when(t('reform.peopleJoined', { count: people.length }))}
        {place}
        {what}
        <Materials items={materialsOf(renovation)} />
        <People people={people} creatorUid={renovation.creator_uid} />
        <SubmitError />
      </Body>
      <Footer vertical><SubmitButton testID="join-renovation" label={t('reform.join')} action={join} errorText={errorText} /></Footer>
    </Screen>
  );
}

const sheet = themed((colors) => StyleSheet.create({
  flex: { flex: 1 },
  paragraph: { lineHeight: 24 },
  chevron: { marginRight: spacing.s14 },
  material: { minHeight: 50, paddingVertical: spacing.s10, paddingLeft: spacing.s20, paddingRight: spacing.s16 },
  bullet: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.accent },
  visitorBody: { paddingTop: spacing.s14, paddingBottom: spacing.s12 },
  joinedBody: { paddingTop: spacing.s14, paddingBottom: 28 },
  organiserBody: { paddingTop: spacing.s14, paddingBottom: 26 },
}));
