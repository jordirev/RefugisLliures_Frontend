import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import { Avatar, Column, Fold, IconButton, ListRow, Row, Rows, Text, spacing, themed, useColors, useThemed, type IconName } from '../../../design-system';
import type { ReportTarget } from '../../../shell/navigation/types';
import { useIsAdmin } from '../../../hooks/useIsAdmin';
import { useTranslation } from '../../../hooks/useTranslation';
import { capabilities } from '../../../repositories';
import { useAuthor } from '../../shared/useAuthor';

export interface CardAction { icon: IconName; label: string; onPress: () => void; danger?: boolean; testID?: string }

/**
 * Què es pot fer amb el contingut d'algú: el propi es gestiona, el dels altres es denuncia.
 * Un admin pot fer les dues coses. `null` si no hi ha res a oferir.
 */
export function useContentMenu(target: ReportTarget, id: string, refugeId: string, uid: string, own: readonly CardAction[]) {
  const { t } = useTranslation();
  const navigation = useAppNavigation();
  const isAdmin = useIsAdmin();
  const { isMe } = useAuthor(uid);
  const report = { icon: 'flag' as const, label: t(`report.title.${target}`), onPress: () => navigation.navigate('Report', { target, id, refugeId }), testID: `report-${id}` };
  const canReport = !isMe && capabilities.reportText;
  if (isMe) return { rows: own, direct: null };
  if (isAdmin) return { rows: [...(canReport ? [report] : []), ...own.filter((action) => action.danger)], direct: null };
  return { rows: [], direct: canReport ? report : null };
}

/** Qui ho ha escrit i quan, amb el botó de més opcions a la dreta. */
export function AuthorLine({ uid, when, markMe, size = 42, tag, menu, open, onToggle, menuLabel }: {
  uid: string; when: string; markMe?: boolean; size?: number; tag?: React.ReactNode; menu: ReturnType<typeof useContentMenu>; open: boolean; onToggle: () => void; menuLabel: string;
}) {
  const colors = useColors();
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  const { isMe, name, avatar } = useAuthor(uid);
  return (
    <Row gap={spacing.s12}>
      <Avatar {...avatar} size={size} />
      <Column flex={1} gap={1}>
        <Text weight="semibold" numberOfLines={1}>{isMe && markMe ? t('experience.you', { name }) : name}</Text>
        <Text variant="small" tone="soft">{when}</Text>
      </Column>
      {tag ? <View>{tag}</View> : null}
      {menu.direct || menu.rows.length ? <IconButton icon="more" label={menu.direct?.label ?? menuLabel} color={colors.textSoft} onPress={menu.direct?.onPress ?? onToggle} style={styles.more} testID={`more-${uid}`} /> : null}
    </Row>
  );
}

export function MenuFold({ menu, open }: { menu: ReturnType<typeof useContentMenu>; open: boolean }) {
  const styles = useThemed(sheet);
  if (!menu.rows.length) return null;
  return (
    <Fold open={open}>
      <View style={styles.line} />
      <Rows>
        {menu.rows.map((action) => <ListRow key={action.label} testID={action.testID} icon={action.icon} title={action.label} tone={action.danger ? 'danger' : 'default'} right={null} onPress={action.onPress} />)}
      </Rows>
    </Fold>
  );
}

const sheet = themed((colors) => StyleSheet.create({
  more: { marginRight: -12, marginLeft: -6 },
  line: { height: 1, backgroundColor: colors.line },
}));
