import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Press, Text, layout, radius, spacing, themed, useColors, useThemed } from '../../../design-system';
import { useTranslation } from '../../../hooks/useTranslation';

interface KickButtonProps { uid: string; name: string; armed: boolean; onPress: (prompt: string) => void }

export function KickButton({ uid, name, armed, onPress }: KickButtonProps) {
  const colors = useColors();
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  const label = t('reform.kickLabel', { name });
  const prompt = `${t('reform.tapToConfirm')}. ${label}`;
  return (
    <Press testID={`kick-${uid}`} feedback="fade" accessibilityLabel={armed ? prompt : label} onPress={() => onPress(prompt)} style={[styles.button, armed ? styles.armed : null]}>
      <Text variant="small" weight="semibold" align="center" color={colors.textOnBrand} style={armed ? null : styles.reserved}>{t('reform.tapToConfirm')}</Text>
      {armed ? null : <View style={styles.idle}><Text variant="small" weight="semibold" color={colors.danger}>{t('reform.kick')}</Text></View>}
    </Press>
  );
}

const sheet = themed((colors) => StyleSheet.create({
  button: { width: 104, minHeight: layout.touch, justifyContent: 'center', paddingHorizontal: spacing.s12, borderRadius: radius.thumb },
  armed: { backgroundColor: colors.dangerFill },
  reserved: { opacity: 0 },
  idle: { ...StyleSheet.absoluteFill, alignItems: 'flex-end', justifyContent: 'center', paddingRight: spacing.s4 },
}));
