import React from 'react';
import { Card, Column, Row, Tag, Text, TextAction, spacing, useColors } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import type { QueuedRefuge } from '../../shared/outbox';

interface QueuedRefugeCardProps { item: QueuedRefuge; onReview: () => void; onDiscard: () => void }

/** Un refugi que només és al telèfon: espera la connexió o no s'ha pogut enviar. */
export function QueuedRefugeCard({ item, onReview, onDiscard }: QueuedRefugeCardProps) {
  const colors = useColors();
  const { t } = useTranslation();
  const { id, failed, form } = item;
  return (
    <Card padded>
      <Column gap={spacing.s8}>
        <Text variant="card" numberOfLines={1}>{form.draft.name.trim()}</Text>
        <Row><Tag label={t(failed ? 'propose.queue.failed' : 'propose.queue.waiting')} background={failed ? colors.dangerSoft : colors.warningSoft} color={failed ? colors.danger : colors.warning} /></Row>
        <Text variant="small" tone="soft">{t(failed ? 'propose.queue.failedText' : 'propose.queue.waitingText')}</Text>
        <Row gap={spacing.s20}>
          {failed ? <TextAction testID={`queued-review-${id}`} label={t('propose.queue.review')} onPress={onReview} /> : null}
          <TextAction testID={`queued-discard-${id}`} tone="danger" label={t('propose.queue.discard')} onPress={onDiscard} />
        </Row>
      </Column>
    </Card>
  );
}
