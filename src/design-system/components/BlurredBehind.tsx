import React from 'react';
import { Platform, StyleSheet, View } from 'react-native';

/** `filter: blur` demana Android 12: https://reactnative.dev/docs/view-style-props#filter */
export const canBlur = () => Platform.OS === 'web' || (Platform.OS === 'android' && Number(Platform.Version) >= 31);

export function BlurredBehind({ active, children, testID }: { active: boolean; children: React.ReactNode; testID?: string }) {
  return <View testID={testID} collapsable={false} style={[styles.fill, active && canBlur() ? styles.blurred : null]}>{children}</View>;
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  blurred: { filter: 'blur(14px)' },
});
