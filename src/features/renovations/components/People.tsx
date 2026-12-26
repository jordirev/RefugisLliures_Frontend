import React, { useState } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';
import { Avatar, AvatarStack, Card, Caret, Column, Fold, Press, Row, Rows, Text, TextAction, spacing, useRevealOnOpen } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';
import { useAuthor } from '../../shared/useAuthor';

/** Fins aquí es veu tothom. Si en són més, l'última rodona diu quants en falten. */
const FACES = 5;

function Face({ uid }: { uid: string }) {
  const { avatar } = useAuthor(uid);
  return <Avatar {...avatar} size={40} />;
}

function Person({ uid, isOrganiser, onRemove }: { uid: string; isOrganiser: boolean; onRemove: (uid: string, name: string) => void }) {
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
      {isMe ? null : <TextAction testID={`kick-${uid}`} tone="danger" label={t('reform.kick')} onPress={() => onRemove(uid, name)} />}
    </Row>
  );
}

interface PeopleProps {
  people: readonly string[];
  creatorUid: string;
  me?: string;
  /** Només el té qui organitza: li obre la llista amb els noms, i en pot treure gent. */
  onRemove?: (uid: string, name: string) => void;
}

/** Qui hi va: les cares, primer la de qui organitza i després la meva. */
export function People({ people, creatorUid, me, onRemove }: PeopleProps) {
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
      <Text variant="section">{t('reform.who')}</Text>
      <View ref={row} collapsable={false}><Card>
        {onRemove ? (
          <>
            <Press testID="see-people" feedback="fade" accessibilityLabel={`${count}. ${t('reform.seePeople')}`} accessibilityState={{ expanded: open }} onPress={() => { Keyboard.dismiss(); setOpen(!open); }} style={styles.faces}>{faces}<Caret open={open} /></Press>
            <Fold open={open}><Rows>{sorted.map((uid) => <Person key={uid} uid={uid} isOrganiser={uid === creatorUid} onRemove={onRemove} />)}</Rows></Fold>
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
