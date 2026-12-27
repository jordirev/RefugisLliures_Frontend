import React from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

/** Un missatge sol a la pantalla: una part de l'espai lliure a sobre i dues a sota. */
export function UpperThird({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.host, style]}>
      <View style={styles.above} />
      {children}
      <View style={styles.below} />
    </View>
  );
}

const styles = StyleSheet.create({
  host: { flexGrow: 1 },
  above: { flexGrow: 1 },
  below: { flexGrow: 2 },
});
