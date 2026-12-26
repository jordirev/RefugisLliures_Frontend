import React from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import { Button, Card, Column, DisclosureRow, FeatureGrid, IconButton, ListRow, Note, Row, Rows, Text, TextAction, WeekStrip, spacing, useSnackbar, themed, useThemed, type WeekDay } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import type { Location } from '../../../models';
import { downloadRepository } from '../../../repositories';
import { capitalize, formatDay, formatLongDate, formatWeekday, localDay } from '../../../utils/dates';
import { isWebLink, siteOf } from '../../../utils/links';
import { formatCoordinate } from '../../../utils/numbers';
import { useExplorer } from '../../map';
import { exportPoint, type PointFormat } from '../../shared/exportPoint';
import { useRefugePdf } from '../pdf/useRefugePdf';
import { useIsOffline } from '../../shared/useConnectivity';
import { AMENITIES, kindOf } from '../../shared/refugeView';
import { useDownload } from '../../shared/useDownloads';
import { AvalancheCard } from './AvalancheCard';
import { StaticMap } from './StaticMap';

function WeekSection({ refuge, week, today }: { refuge: Location; week: readonly WeekDay[]; today: string }) {
  const styles = useThemed(sheet);
  const { t, i18n } = useTranslation();
  const navigation = useAppNavigation();
  const open = () => navigation.navigate('RefugeVisits', { id: refuge.id });
  const { places } = refuge;
  const crowded = places ? week.find((day) => day.date >= today && day.people >= places) : undefined;
  const anyone = week.some((day) => day.people > 0);
  const lead = crowded ? t(crowded.people > places! ? 'refugePage.week.over' : 'refugePage.week.full', { day: capitalize(formatWeekday(crowded.date, i18n.language)) }) : anyone ? '' : t('refugePage.week.none');
  return (
    <Column gap={spacing.s14}>
      <Row gap={spacing.s8} style={styles.tight}>
        <Text variant="section" style={styles.flex}>{t('refugePage.week.title')}</Text>
        <IconButton testID="open-calendar" icon="calendar" look="soft" label={t('refugePage.week.open')} onPress={open} />
      </Row>
      <WeekStrip days={week} places={places} onPress={open} accessibilityLabel={t('refugePage.week.label')} />
      <Text variant="small" tone="soft" style={styles.weekNote}>{[lead, t('refugePage.week.note')].filter(Boolean).join(' ')}</Text>
    </Column>
  );
}

function InsideSection({ refuge }: { refuge: Location }) {
  const { t } = useTranslation();
  const navigation = useAppNavigation();
  const items = AMENITIES.filter(({ key }) => refuge.info_comp?.[key]).map(({ key, icon }) => ({ icon, label: t(`amenities.${key}`) }));
  return (
    <Column gap={spacing.s12}>
      <Text variant="section">{t('refugePage.inside')}</Text>
      {items.length ? <FeatureGrid items={items} /> : (
        <>
          <Text tone="soft">{t('refugePage.insideNone')}</Text>
          <Button testID="propose-inside" kind="secondary" icon="edit" label={t('refugePage.insidePropose')} onPress={() => navigation.navigate('EditRefuge', { id: refuge.id, section: 'amenities' })} />
        </>
      )}
      {refuge.info_comp?.manque_un_mur ? <Note kind="warning" text={t('refugePage.brokenWall')} /> : null}
    </Column>
  );
}

/** Baixar el refugi sencer, per veure'l sense connexió. Un cop baixat, la mateixa fila el treu. */
function OfflineRow({ refuge }: { refuge: Location }) {
  const { t, i18n } = useTranslation();
  const navigation = useAppNavigation();
  const { copy, isDownloading, download, remove, isFull, limit } = useDownload(refuge, { keepFresh: true });
  if (copy) {
    const saved = <ListRow testID="remove-offline" icon="check" title={t('downloads.saved')} subtitle={isDownloading ? t('downloads.updating') : t('downloads.savedText', { date: formatDay(localDay(copy.savedAt), i18n.language) })} right="trash" onPress={remove} />;
    if (!copy.zoneId || isDownloading || isFull) return saved;
    return <Rows>{saved}<ListRow testID="save-whole" icon="download" title={t('downloads.whole')} subtitle={t('downloads.wholeText')} right={null} onPress={download} /></Rows>;
  }
  if (isFull && !isDownloading) {
    return <ListRow testID="downloads-full" icon="download" title={t('downloads.full', { max: limit })} subtitle={t('downloads.fullText')} onPress={() => navigation.navigate('Tabs', { screen: 'Saved', params: { list: 'downloaded' } })} />;
  }
  return <ListRow testID="save-offline" icon="download" title={t('downloads.save')} subtitle={t(isDownloading ? 'downloads.saving' : 'downloads.saveText')} right={null} onPress={isDownloading ? undefined : download} />;
}

/** El full del refugi per imprimir-lo o enviar-lo a qui no té l'app. */
function PdfRow({ refuge }: { refuge: Location }) {
  const { t } = useTranslation();
  const { isMaking, make } = useRefugePdf(refuge);
  return <ListRow testID="save-pdf" icon="list" title={t('pdf.save')} subtitle={t(isMaking ? 'pdf.making' : 'pdf.saveText')} right={null} onPress={isMaking ? undefined : make} />;
}

/** Sense connexió es veu la còpia: cal dir de quin dia és, perquè pot haver canviat. */
function CopyNote({ refuge }: { refuge: Location }) {
  const { t, i18n } = useTranslation();
  const { copy, offline } = useDownload(refuge);
  if (!offline) return null;
  if (!copy) return <Note kind="info" text={t('downloads.noteMap')} />;
  return <Note kind="info" text={t('downloads.note', { date: formatLongDate(localDay(copy.savedAt), i18n.language) })} />;
}

function ArriveSection({ refuge }: { refuge: Location }) {
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  const navigation = useAppNavigation();
  const { show } = useSnackbar();
  const { showOnMap } = useExplorer();
  const { lat, long } = refuge.coord;
  const coordinates = `${formatCoordinate(lat)}, ${formatCoordinate(long)}`;
  const openLink = (url: string) => Linking.openURL(url).catch(() => show(t('refugePage.linkFailed'), undefined, 'warning'));
  const copy = async () => {
    await Clipboard.setStringAsync(coordinates);
    show(t('refugePage.copied'));
  };
  const save = (format: PointFormat) =>
    exportPoint(refuge, format)
      .then((saved) => saved && show(t('refugePage.fileSaved')))
      .catch(() => show(t('refugePage.fileFailed'), undefined, 'warning'));
  const openMap = () => {
    showOnMap(refuge);
    navigation.popTo('Tabs', { screen: 'Map', params: { mode: 'map' } });
  };
  return (
    <Column gap={spacing.s12}>
      <Text variant="section">{t('refugePage.arrive')}</Text>
      <Card>
        <Rows>
          <Column>
            <StaticMap lat={lat} lng={long} kind={kindOf(refuge.type)} label={t('refugePage.openMap')} onPress={openMap} />
            <ListRow testID="copy-coordinates" icon="pin" title={coordinates} subtitle={t('refugePage.coordinates')} right="copy" onPress={copy} />
          </Column>
          <ListRow testID="open-wikiloc" icon="route" title={t('refugePage.routes')} subtitle={t('refugePage.opensAt', { site: 'wikiloc.com' })} right="external" onPress={() => openLink(`https://ca.wikiloc.com/wikiloc/map.do?q=${encodeURIComponent(refuge.name)}&fitMapToTrails=1&page=1`)} />
          <ListRow testID="open-windy" icon="weather" title={t('refugePage.weather')} subtitle={t('refugePage.opensAt', { site: 'windy.com' })} right="external" onPress={() => openLink(`https://www.windy.com/${lat}/${long}/mblue?${lat},${long},13,p:cities`)} />
          <DisclosureRow testID="refuge-more" icon="download" title={t('refugePage.more')} subtitle={t(downloadRepository.isAvailable ? 'downloads.formats' : 'refugePage.moreText')}>
            <View style={styles.foldLine} />
            <Rows>
              {downloadRepository.isAvailable ? <OfflineRow refuge={refuge} /> : null}
              <PdfRow refuge={refuge} />
              <ListRow testID="save-gpx" icon="download" title={t('refugePage.gpx')} subtitle={t('refugePage.gpxText')} right={null} onPress={() => save('gpx')} />
              <ListRow testID="save-kml" icon="download" title={t('refugePage.kml')} subtitle={t('refugePage.kmlText')} right={null} onPress={() => save('kml')} />
            </Rows>
          </DisclosureRow>
        </Rows>
      </Card>
      <Card><ListRow testID="open-emergency" icon="phone" tone="danger" title={t('refugePage.emergency')} subtitle={t('refugePage.emergencyText')} onPress={() => navigation.navigate('Emergency', { refugeId: refuge.id })} /></Card>
    </Column>
  );
}

export function InfoSection({ refuge, week, today }: { refuge: Location; week: readonly WeekDay[]; today: string }) {
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  const navigation = useAppNavigation();
  const offline = useIsOffline();
  const paragraphs = (refuge.description ?? '').split(/\n+/).map((text) => text.trim()).filter(Boolean);
  const links = (refuge.links ?? []).filter(isWebLink);
  return (
    <Column gap={34} style={styles.section}>
      <CopyNote refuge={refuge} />
      <AvalancheCard refuge={refuge} />
      {/* Qui hi va canvia cada dia: sense connexió no se sap, i dir que no hi va ningú seria mentida */}
      {offline ? null : <WeekSection refuge={refuge} week={week} today={today} />}
      <InsideSection refuge={refuge} />
      {paragraphs.length ? (
        <Column gap={spacing.s8}>
          <Text variant="section">{t('refugePage.description')}</Text>
          {paragraphs.map((text, index) => <Text key={index} style={styles.paragraph}>{text}</Text>)}
        </Column>
      ) : null}
      <ArriveSection refuge={refuge} />
      <Column gap={spacing.s12}>
        <Column gap={spacing.s2}>
          <Text variant="section">{t('refugePage.wrong')}</Text>
          <Text variant="small" tone="soft">{t('refugePage.wrongText')}</Text>
        </Column>
        <Card>
          <Rows>
            <ListRow testID="edit-refuge" icon="edit" title={t('refugePage.correct')} onPress={() => navigation.navigate('EditRefuge', { id: refuge.id })} />
            <ListRow testID="delete-refuge" icon="trash" tone="danger" title={t('refugePage.remove')} onPress={() => navigation.navigate('DeleteRefuge', { id: refuge.id })} />
          </Rows>
        </Card>
      </Column>
      <Column style={styles.disclaimer}>
        <Text variant="small" tone="soft">{t('refugePage.disclaimer')}</Text>
        {links.length ? (
          <Column style={styles.sources}>
            <Text variant="small" tone="soft">{t('refugePage.source', { count: links.length })}</Text>
            <Row gap={spacing.s16} wrap style={styles.sourceLinks}>
              {links.map((url) => <View key={url} style={styles.sourceLink}><TextAction label={siteOf(url)} icon="external" onPress={() => Linking.openURL(url).catch(() => undefined)} /></View>)}
            </Row>
          </Column>
        ) : null}
      </Column>
    </Column>
  );
}

const sheet = themed((colors) => StyleSheet.create({
  flex: { flex: 1 },
  section: { paddingTop: 26, paddingHorizontal: spacing.s16, paddingBottom: spacing.s12, width: '100%', maxWidth: 600, alignSelf: 'center' },
  tight: { marginVertical: -6 },
  weekNote: { marginTop: -4 },
  paragraph: { lineHeight: 24 },
  foldLine: { height: 1, backgroundColor: colors.line },
  disclaimer: { marginTop: -14 },
  sources: { marginTop: spacing.s12 },
  // Cada enllaç fa 44 punts d'alt perquè es pugui tocar bé: sense això quedaria lluny del seu títol
  sourceLinks: { marginTop: -spacing.s2, rowGap: 0 },
  // I per això les línies es trepitgen una mica: la zona de sota comença just on acaba el text de sobre
  sourceLink: { marginVertical: -spacing.s6 },
}));
