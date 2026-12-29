import React from 'react';
import { StyleSheet, View } from 'react-native';
import { radius, spacing } from '../tokens';
import { themed, useColors, useThemed } from '../theme';
import { Column, Icon, Row, Text, type IconName } from '../primitives';
import { TextAction } from './Card';

export interface Notice {
  id: string;
  title: string;
  icon: IconName;
  mark?: React.ReactNode;
  text?: string;
  quote?: string;
  note?: string;
  action?: { testID: string; label: string; icon?: IconName; onPress: () => void };
}

export function NoticeList({ title, notices, testID }: { title: string; notices: readonly Notice[]; testID?: string }) {
  const colors = useColors();
  const styles = useThemed(sheet);
  if (!notices.length) return null;
  return (
    <Column gap={spacing.s12} testID={testID}>
      <Text variant="section">{title}</Text>
      <View style={styles.panel}>
        {notices.map(({ id, title: heading, icon, mark, text, quote, note, action }, index) => (
          <Row key={id} testID={id} align="flex-start" gap={spacing.s12} style={[styles.notice, index ? styles.next : null]}>
            <View style={styles.mark}>{mark ?? <Icon name={icon} size={24} color={colors.warning} />}</View>
            <Column flex={1} gap={spacing.s4}>
              <Text weight="semibold">{heading}</Text>
              {text ? <Text variant="small">{text}</Text> : null}
              {quote ? <Text variant="small" numberOfLines={2}>{quote}</Text> : null}
              {note ? <Text variant="small" tone="soft">{note}</Text> : null}
              {action ? <View style={styles.action}><TextAction {...action} /></View> : null}
            </Column>
          </Row>
        ))}
      </View>
    </Column>
  );
}

const sheet = themed((colors) => StyleSheet.create({
  panel: { backgroundColor: colors.warningSoft, borderRadius: radius.card, paddingHorizontal: spacing.s16 },
  notice: { paddingVertical: spacing.s14 },
  next: { borderTopWidth: 1, borderTopColor: colors.line },
  mark: { width: 34, alignItems: 'center' },
  action: { marginBottom: -spacing.s10 },
}));
