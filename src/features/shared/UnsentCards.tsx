import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { Card, Column, Icon, Row, Tag, Text, TextAction, radius, spacing, themed, useColors, useSnackbar, useThemed } from '../../design-system';
import { getMediaErrorKey } from '../../hooks/useMediaUpload';
import { useTranslation } from '../../hooks/useTranslation';
import type { PreparedMediaFile } from '../../repositories';
import { useAppNavigation } from '../../shell/navigation/useAppNavigation';
import { getContentErrorMessage } from '../../utils/apiErrorMessage';
import { formatLongDate } from '../../utils/dates';
import { discard, filesOf, retry, type OutboxJob, type Unsent } from './outbox';
import { useIsOffline } from './useConnectivity';
import { useKnownRefuge } from './useKnownRefuge';

const kindKey = (job: OutboxJob) => (job.kind === 'favourite' && !job.on ? 'unfavourite' : job.kind);

const THUMB = 56;
const SHOWN = 4;

/** Les primeres fotos que esperen, i quantes n'hi ha més. */
function Thumbs({ files }: { files: readonly PreparedMediaFile[] }) {
  const colors = useColors();
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  const shown = files.length > SHOWN ? files.slice(0, SHOWN - 1) : files;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={t('unsent.files', { count: files.length })} style={styles.thumbs}>
      {shown.map((file) => (file.mediaType === 'video'
        ? <View key={file.uri} style={[styles.thumb, styles.video]}><Icon name="play" size={20} color={colors.textOnBrand} fill={colors.textOnBrand} /></View>
        : <Image key={file.uri} source={{ uri: file.uri }} style={styles.thumb} contentFit="cover" />))}
      {files.length > shown.length ? <View style={styles.thumb}><Text variant="card" tone="brand">+{files.length - shown.length}</Text></View> : null}
    </View>
  );
}

function UnsentCard({ item: { id, job, failed, error, sending }, atRefuge }: { item: Unsent; atRefuge: boolean }) {
  const colors = useColors();
  const { t, i18n } = useTranslation();
  const { show } = useSnackbar();
  const navigation = useAppNavigation();
  const offline = useIsOffline();
  const { refuge } = useKnownRefuge(job.kind === 'refuge' ? undefined : job.refugeId, { summary: true });
  const title = job.kind === 'refuge' ? job.form.draft.name.trim() : atRefuge ? null : refuge?.name;
  const written = 'message' in job ? job.message : 'comment' in job ? job.comment : job.kind === 'experience' ? job.input.comment : null;
  const day = 'date' in job ? formatLongDate(job.date, i18n.language) : null;
  const text = day && job.kind === 'visit' ? t('unsent.visitText', { date: day, count: job.people }) : day ?? written;
  const files = filesOf(job);
  const reason = job.kind === 'media' && error ? t(getMediaErrorKey(error.code), { max: '', seconds: '' }) : error?.code || error?.message ? getContentErrorMessage(error, t, 'ds.submitFailed').message : null;
  // Un vídeo pot trigar minuts. La resta és un moment: dir-ho només faria pampallugues
  const uploading = sending && job.kind === 'media';
  const status = failed ? 'failed' : uploading ? 'uploading' : 'waiting';
  const tone = failed ? colors.danger : colors.warning;
  const remove = async () => {
    const restore = await discard(id);
    show(t('unsent.discarded'), () => void restore());
  };
  return (
    <Card padded>
      <Column gap={spacing.s8} testID={`unsent-${id}`}>
        <Column gap={1}>
          <Text variant="small" tone="soft">{t(`unsent.kind.${kindKey(job)}`)}</Text>
          {title ? <Text variant="card" numberOfLines={1}>{title}</Text> : null}
        </Column>
        {text ? <Text numberOfLines={4}>{text}</Text> : null}
        {files.length ? <Thumbs files={files} /> : null}
        <Row><Tag label={t(`unsent.${status}`)} background={failed ? colors.dangerSoft : colors.warningSoft} color={tone} leading={<Icon name={failed ? 'warning' : 'clock'} size={15} color={tone} strokeWidth={2.2} />} /></Row>
        {failed && reason ? <Text variant="small" tone="danger">{reason}</Text> : null}
        <Text variant="small" tone="soft">{t(`unsent.${status}Text`)}</Text>
        {uploading ? null : <Row gap={spacing.s20}>
          {failed || !offline ? <TextAction testID={`unsent-retry-${id}`} icon="refresh" label={t(failed ? 'unsent.retry' : 'unsent.sendNow')} onPress={() => void retry(id)} /> : null}
          {failed && job.kind === 'refuge' ? <TextAction testID={`unsent-review-${id}`} label={t('unsent.review')} onPress={() => navigation.navigate('RefugeForm', { step: '5', queued: id })} /> : null}
          <TextAction testID={`unsent-discard-${id}`} tone="danger" label={t('unsent.discard')} onPress={() => void remove()} />
        </Row>}
      </Column>
    </Card>
  );
}

/** El que només és al telèfon: espera la connexió o no s'ha pogut enviar. `atRefuge`: ja som a la fitxa, el nom no cal. */
export function UnsentCards({ items, atRefuge = false }: { items: readonly Unsent[]; atRefuge?: boolean }) {
  return <>{items.map((item) => <UnsentCard key={item.id} item={item} atRefuge={atRefuge} />)}</>;
}

const sheet = themed((colors) => StyleSheet.create({
  thumbs: { flexDirection: 'row', gap: spacing.s6 },
  thumb: { width: THUMB, height: THUMB, borderRadius: radius.thumb, backgroundColor: colors.surfaceAccent, alignItems: 'center', justifyContent: 'center' },
  video: { backgroundColor: colors.brandDark },
}));
