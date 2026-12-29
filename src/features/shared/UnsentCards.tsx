import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { Card, Column, Icon, Press, ProgressBar, Row, Tag, Text, TextAction, radius, spacing, themed, useColors, useSnackbar, useThemed } from '../../design-system';
import { getMediaErrorKey } from '../../hooks/useMediaUpload';
import { useTranslation } from '../../hooks/useTranslation';
import type { PreparedMediaFile } from '../../repositories';
import type { RootStackParamList } from '../../shell/navigation/types';
import { useAppNavigation } from '../../shell/navigation/useAppNavigation';
import { submitErrorText } from '../../utils/apiErrorMessage';
import { formatLongDate } from '../../utils/dates';
import { discard, filesOf, retry, type Unsent } from './outbox';
import { kindKey, placeOfUnsent } from './unsentJobs';
import { useIsCutOff } from './useConnectivity';
import { useKnownRefuge } from './useKnownRefuge';
import { useUploading } from './useUploadCard';

const THUMB = 56;
const SHOWN = 4;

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

function UnsentCard({ item: { id, job, failed, error, sending }, atRefuge, inQueue }: { item: Unsent; atRefuge: boolean; inQueue: boolean }) {
  const colors = useColors();
  const styles = useThemed(sheet);
  const { t, i18n } = useTranslation();
  const { show } = useSnackbar();
  const navigation = useAppNavigation();
  const offline = useIsCutOff();
  const { refuge } = useKnownRefuge(job.kind === 'refuge' ? undefined : job.refugeId, { summary: true });
  const title = job.kind === 'refuge' ? job.form.draft.name.trim() : atRefuge ? null : refuge?.name;
  const written = 'message' in job ? job.message : 'comment' in job ? job.comment : job.kind === 'experience' ? job.input.comment : null;
  const day = 'date' in job && job.date ? formatLongDate(job.date, i18n.language) : null;
  const text = day && job.kind === 'visit' ? t('unsent.visitText', { date: day, count: job.people }) : day ?? written;
  const files = filesOf(job);
  const reason = job.kind === 'media' && error ? t(getMediaErrorKey(error.code), { max: '', seconds: '' }) : error?.code || error?.message ? submitErrorText(error, t) : null;
  const now = useUploading();
  const file = sending && now?.id === id ? now.file : undefined;
  const status = failed ? 'failed' : sending ? 'uploading' : 'waiting';
  const tone = failed ? colors.danger : colors.warning;
  const remove = async () => {
    const restore = await discard(id);
    show(t('unsent.discarded'), () => void restore());
  };
  const open = () => {
    const { name, params } = placeOfUnsent(job);
    navigation.navigate(name as 'Refuge', params as RootStackParamList['Refuge']);
  };
  const kind = t(`unsent.kind.${kindKey(job)}`);
  const content = (
    <Column gap={spacing.s8} flex={inQueue ? 1 : undefined}>
      <Column gap={1}>
        <Text variant="small" tone="soft">{kind}</Text>
        {title ? <Text variant="card" numberOfLines={1}>{title}</Text> : null}
      </Column>
      {text ? <Text numberOfLines={4}>{text}</Text> : null}
      {files.length ? <Thumbs files={files} /> : null}
    </Column>
  );
  return (
    <Card padded>
      <Column gap={spacing.s8} testID={`unsent-${id}`}>
        {inQueue ? <Press testID={`unsent-open-${id}`} feedback="fade" onPress={open} accessibilityLabel={[kind, title, text].filter(Boolean).join(', ')} style={styles.open}>{content}<Icon name="chevronRight" size={17} color={colors.border} strokeWidth={2.2} /></Press> : content}
        {file ? (
          <Column gap={spacing.s6}>
            <ProgressBar testID="unsent-progress" progress={file.progress} label={t('unsent.uploading')} />
            <Text variant="small" tone="soft" numeric>{t('unsent.fileProgress', { current: file.current, total: file.total })}</Text>
          </Column>
        ) : null}
        {inQueue ? null : <Row><Tag label={t(`unsent.${status}`)} background={failed ? colors.dangerSoft : colors.warningSoft} color={tone} leading={<Icon name={failed ? 'warning' : 'clock'} size={15} color={tone} strokeWidth={2.2} />} /></Row>}
        {failed && reason ? <Text variant="small" tone="danger">{reason}</Text> : null}
        {inQueue ? null : <Text variant="small" tone="soft">{t(`unsent.${status}Text`)}</Text>}
        {sending ? null : <Row gap={spacing.s20}>
          {failed || !offline ? <TextAction testID={`unsent-retry-${id}`} icon="refresh" label={t(failed ? 'unsent.retry' : 'unsent.sendNow')} onPress={() => void retry(id)} /> : null}
          {failed && job.kind === 'refuge' ? <TextAction testID={`unsent-review-${id}`} label={t('unsent.review')} onPress={() => navigation.navigate('RefugeForm', { step: '5', queued: id })} /> : null}
          <TextAction testID={`unsent-discard-${id}`} tone="danger" label={t('unsent.discard')} onPress={() => void remove()} />
        </Row>}
      </Column>
    </Card>
  );
}

export function UnsentCards({ items, atRefuge = false, inQueue = false }: { items: readonly Unsent[]; atRefuge?: boolean; inQueue?: boolean }) {
  return <>{items.map((item) => <UnsentCard key={item.id} item={item} atRefuge={atRefuge} inQueue={inQueue} />)}</>;
}

const sheet = themed((colors) => StyleSheet.create({
  open: { flexDirection: 'row', alignItems: 'center', gap: spacing.s10 },
  thumbs: { flexDirection: 'row', gap: spacing.s6 },
  thumb: { width: THUMB, height: THUMB, borderRadius: radius.thumb, backgroundColor: colors.surfaceAccent, alignItems: 'center', justifyContent: 'center' },
  video: { backgroundColor: colors.brandDark },
}));
