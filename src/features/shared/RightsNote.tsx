import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { Icon, Press, Text, duration, layout, radius, spacing, themed, useColors, useThemed } from '../../design-system';
import { useTranslation } from '../../hooks/useTranslation';

export function RightsNote() {
  const colors = useColors();
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const label = t('experience.form.rightsLabel');
  const text = t('experience.form.rights');
  return (
    <Press testID="rights-note" feedback="fade" onPress={() => setOpen(!open)} accessibilityLabel={open ? `${label}. ${text}` : label} accessibilityState={{ expanded: open }} style={[styles.box, open ? styles.open : null]}>
      <Icon name="info" size={20} color={colors.accentText} />
      {open ? <Animated.View entering={FadeIn.duration(duration.color)} style={styles.text}><Text variant="small">{text}</Text></Animated.View> : null}
    </Press>
  );
}

const sheet = themed((colors) => StyleSheet.create({
  box: { minWidth: layout.touch, minHeight: layout.touch, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.s10, borderRadius: radius.note, backgroundColor: colors.surfaceAccent },
  open: { alignSelf: 'stretch', justifyContent: 'flex-start', padding: spacing.s12 },
  text: { flex: 1 },
}));
