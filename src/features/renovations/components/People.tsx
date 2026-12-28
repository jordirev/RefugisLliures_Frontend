import React, { useState } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';
import { Avatar, AvatarStack, Card, Caret, Column, Fold, Press, Row, Rows, Text, spacing, useRevealOnOpen } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import { useAuthor } from '../../shared/useAuthor';
import type { useTwoTaps } from '../../shared/useTwoTaps';
import { KickButton } from './KickButton';

const FACES = 5;
interface Kick { taps: ReturnType<typeof useTwoTaps>; remove: (uid: string, name: string) => void }

function Face({ uid }: { uid: string }) {
  const { avatar } = useAuthor(uid);
  return <Avatar {...avatar} size={40} />;
}

function Person({ uid, isOrganiser, kick }: { uid: string; isOrganiser: boolean; kick: Kick }) {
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
      {isMe ? null : <KickButton uid={uid} name={name} armed={kick.taps.armed === uid} onPress={(prompt) => { if (kick.taps.tap(uid, prompt)) kick.remove(uid, name); }} />}
    </Row>
  );
}

interface PeopleProps {
  people: readonly string[];
  creatorUid: string;
  me?: string;
  title?: string;
  kick?: Kick;
}

export function People({ people, creatorUid, me, title, kick }: PeopleProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const row = useRevealOnOpen(open);
  const rank = (uid: string) => (uid === creatorUid ? 0 : uid === me ? 1 : 2);
  const sorted = [...people].sort((a, b) => rank(a) - rank(b));
  const shown = sorted.length > FACES ? FACES - 1 : sorted.length;
  const count = t('reform.people', { count: sorted.length });
  const faces = (
    <>
      <AvatarStack more={sorted.length - shown}>{sorted.slice(0, shown).map((uid) => <Face key={uid} uid={uid} />)}</AvatarStack>
      <Text variant="small" weight="medium" tone="soft" numeric style={styles.count}>{count}</Text>
    </>
  );
  return (
    <Column gap={spacing.s10}>
      <Text variant="section">{title ?? t('reform.who')}</Text>
      <View ref={row} collapsable={false}><Card>
        {kick ? (
          <>
            <Press testID="see-people" feedback="fade" accessibilityLabel={`${count}. ${t('reform.seePeople')}`} accessibilityState={{ expanded: open }} onPress={() => { Keyboard.dismiss(); kick.taps.disarm(); setOpen(!open); }} style={styles.faces}>{faces}<Caret open={open} /></Press>
            <Fold open={open}><Rows>{sorted.map((uid) => <Person key={uid} uid={uid} isOrganiser={uid === creatorUid} kick={kick} />)}</Rows></Fold>
          </>
        ) : <Row accessible accessibilityLabel={count} testID="people-faces" style={styles.faces}>{faces}</Row>}
      </Card></View>
    </Column>
  );
}

const styles = StyleSheet.create({
  faces: { minHeight: 72, flexDirection: 'row', alignItems: 'center', gap: spacing.s12, paddingVertical: spacing.s12, paddingHorizontal: spacing.s16 },
  count: { flex: 1 },
  person: { minHeight: 64, paddingVertical: spacing.s8, paddingLeft: spacing.s16, paddingRight: spacing.s20 },
});
