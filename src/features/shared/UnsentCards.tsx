import React from 'react';
import { Card, Column, Icon, Row, Tag, Text, TextAction, spacing, useColors, useSnackbar } from '../../design-system';
import { useTranslation } from '../../hooks/useTranslation';
import { useAppNavigation } from '../../shell/navigation/useAppNavigation';
import { getContentErrorMessage } from '../../utils/apiErrorMessage';
import { formatLongDate } from '../../utils/dates';
import { discard, retry, type OutboxJob, type Unsent } from './outbox';
import { useIsOffline } from './useConnectivity';
import { useKnownRefuge } from './useKnownRefuge';

const kindKey = (job: OutboxJob) => (job.kind === 'favourite' && !job.on ? 'unfavourite' : job.kind);

function UnsentCard({ item: { id, job, failed, error }, atRefuge }: { item: Unsent; atRefuge: boolean }) {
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
  const reason = error?.code || error?.message ? getContentErrorMessage(error, t, 'ds.submitFailed').message : null;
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
        <Row><Tag label={t(failed ? 'unsent.failed' : 'unsent.waiting')} background={failed ? colors.dangerSoft : colors.warningSoft} color={tone} leading={<Icon name={failed ? 'warning' : 'clock'} size={15} color={tone} strokeWidth={2.2} />} /></Row>
        {failed && reason ? <Text variant="small" tone="danger">{reason}</Text> : null}
        <Text variant="small" tone="soft">{t(failed ? 'unsent.failedText' : 'unsent.waitingText')}</Text>
        <Row gap={spacing.s20}>
          {failed || !offline ? <TextAction testID={`unsent-retry-${id}`} icon="refresh" label={t(failed ? 'unsent.retry' : 'unsent.sendNow')} onPress={() => void retry(id)} /> : null}
          {failed && job.kind === 'refuge' ? <TextAction testID={`unsent-review-${id}`} label={t('unsent.review')} onPress={() => navigation.navigate('RefugeForm', { step: '5', queued: id })} /> : null}
          <TextAction testID={`unsent-discard-${id}`} tone="danger" label={t('unsent.discard')} onPress={() => void remove()} />
        </Row>
      </Column>
    </Card>
  );
}

/** El que només és al telèfon: espera la connexió o no s'ha pogut enviar. `atRefuge`: ja som a la fitxa, el nom no cal. */
export function UnsentCards({ items, atRefuge = false }: { items: readonly Unsent[]; atRefuge?: boolean }) {
  return <>{items.map((item) => <UnsentCard key={item.id} item={item} atRefuge={atRefuge} />)}</>;
}
