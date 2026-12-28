import React, { useEffect } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import Animated, { Easing, FadeIn, FadeInDown, FadeOut, FadeOutDown, useReducedMotion } from 'react-native-reanimated';
import { EASE_OUT_POINTS, Icon, Press, ProgressBar, Row, Text, duration, layout, radius, shadows, spacing, themed, useColors, useThemed } from '../../design-system';
import { useTranslation } from '../../hooks/useTranslation';
import { kindKey } from './unsentJobs';
import type { UploadCardState } from './useUploadCard';

const glide = Easing.bezier(...EASE_OUT_POINTS);
const MAX_FONT = 1.3;

export function UploadCard({ state, onPress }: { state: UploadCardState; onPress: () => void }) {
  const colors = useColors();
  const styles = useThemed(sheet);
  const reduced = useReducedMotion();
  const { t } = useTranslation();
  const isDone = state === 'done';
  const progress = isDone ? 1 : state.progress;
  const several = !isDone && state.total > 1;
  const title = isDone ? t('unsent.allSent') : several ? t('unsent.progress', { current: state.current, total: state.total }) : t('unsent.uploading');
  const said = t(isDone ? 'unsent.allSent' : 'unsent.uploading');
  useEffect(() => AccessibilityInfo.announceForAccessibility?.(said), [said]);
  return (
    <Animated.View
      entering={reduced ? FadeIn.duration(duration.snack) : FadeInDown.duration(duration.snack).easing(glide)}
      exiting={reduced ? FadeOut.duration(duration.snackOut) : FadeOutDown.duration(duration.snackOut)}
      style={styles.outer}
    >
      <Press testID="upload-card" onPress={onPress} accessibilityLabel={title} accessibilityValue={{ min: 0, max: 100, now: Math.round(progress * 100) }} style={styles.card}>
        <Row gap={spacing.s10} style={styles.line}>
          <Icon name={isDone ? 'check' : 'upload'} size={20} color={colors.accentText} strokeWidth={2.2} />
          <Text variant="small" weight="semibold" numeric numberOfLines={1} maxFontSizeMultiplier={MAX_FONT} style={styles.title}>{title}</Text>
          {isDone ? null : <Text variant="small" tone="soft" numberOfLines={1} maxFontSizeMultiplier={MAX_FONT} style={styles.kind}>{t(`unsent.kind.${kindKey(state.job)}`)}</Text>}
          <View style={styles.flex} />
          <Icon name="chevronRight" size={17} color={colors.textSoft} strokeWidth={2.2} />
        </Row>
        <ProgressBar progress={progress} />
      </Press>
    </Animated.View>
  );
}

const sheet = themed((colors) => StyleSheet.create({
  outer: { width: '100%', maxWidth: 480, borderRadius: radius.note, boxShadow: shadows.high },
  card: { height: layout.uploadCardHeight, justifyContent: 'center', gap: spacing.s8, paddingHorizontal: spacing.s16, borderRadius: radius.note, backgroundColor: colors.surface },
  line: { alignItems: 'center' },
  title: { flexShrink: 0 },
  kind: { flexShrink: 1 },
  flex: { flex: 1 },
}));
