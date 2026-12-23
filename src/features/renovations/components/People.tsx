import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Avatar, Card, Column, Press, Row, Rows, Text, TextAction, spacing } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import { useAuthor } from '../../shared/useAuthor';

const COLLAPSED = 3;

function Person({ uid, isOrganiser, onRemove }: { uid: string; isOrganiser: boolean; onRemove?: (uid: string, name: string) => void }) {
  const { t } = useTranslation();
  const { isMe, name, avatar } = useAuthor(uid);
  const role = isMe ? t(isOrganiser ? 'reform.youOrganiser' : 'reform.you') : t(isOrganiser ? 'reform.organiser' : 'reform.signedUp');
  return (
    <Row gap={spacing.s12} style={styles.person}>
      <Avatar {...avatar} size={40} />
      <Column flex={1}>
        <Text weight="semibold" numberOfLines={1}>{name}</Text>
        <Text variant="small" tone="soft" numberOfLines={1}>{role}</Text>
      </Column>
      {onRemove && !isMe ? <TextAction testID={`kick-${uid}`} tone="danger" label={t('reform.kick')} onPress={() => onRemove(uid, name)} /> : null}
    </Row>
  );
}

/** Qui hi va, primer qui l'organitza i després jo. Si són molts, s'obre a la mateixa targeta. */
export function People({ people, creatorUid, me, onRemove }: { people: readonly string[]; creatorUid: string; me?: string; onRemove?: (uid: string, name: string) => void }) {
  const { t } = useTranslation();
  const [all, setAll] = useState(false);
  const rank = (uid: string) => (uid === creatorUid ? 0 : uid === me ? 1 : 2);
  const sorted = [...people].sort((a, b) => rank(a) - rank(b));
  const collapsed = !all && !onRemove && sorted.length > COLLAPSED + 1;
  return (
    <Column gap={spacing.s10}>
      <Text variant="section">{t('reform.who')}</Text>
      <Card>
        <Rows>
          {(collapsed ? sorted.slice(0, COLLAPSED) : sorted).map((uid) => <Person key={uid} uid={uid} isOrganiser={uid === creatorUid} onRemove={onRemove} />)}
          {collapsed ? <Press testID="see-all-people" onPress={() => setAll(true)} accessibilityLabel={t('reform.seeAll', { count: sorted.length })} style={styles.all}><Text weight="semibold" tone="accent">{t('reform.seeAll', { count: sorted.length })}</Text></Press> : null}
        </Rows>
      </Card>
    </Column>
  );
}

const styles = StyleSheet.create({
  person: { minHeight: 76, paddingVertical: spacing.s8, paddingLeft: spacing.s16, paddingRight: spacing.s20 },
  all: { minHeight: 52, justifyContent: 'center', paddingHorizontal: spacing.s16 },
});
