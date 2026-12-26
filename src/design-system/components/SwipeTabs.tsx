import React from 'react';
import { StyleSheet, View } from 'react-native';
import { layout, spacing } from '../tokens';
import { SegmentedControl } from './Segments';
import { SwipePages } from './SwipePages';
import { usePagePosition } from './usePages';

interface SwipeTabsProps<T extends string> {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  /** Una pàgina per opció, en el mateix ordre. */
  children: React.ReactElement[];
  /** Què es veu d'una pàgina mentre no s'ha pintat. */
  placeholder?: React.ReactNode;
  /** El de les pastilles. Les pàgines porten `<testID>-pages`. */
  testID: string;
}

/** Llistes germanes en una pantalla: es canvien amb les pastilles de dalt o lliscant, i les pastilles van amb el dit. */
export function SwipeTabs<T extends string>({ options, value, onChange, children, placeholder, testID }: SwipeTabsProps<T>) {
  const index = Math.max(0, options.findIndex((option) => option.value === value));
  const position = usePagePosition(index);
  return (
    <>
      <View style={styles.bar}><SegmentedControl testID={testID} value={value} onChange={onChange} options={options} position={position} /></View>
      <SwipePages testID={`${testID}-pages`} index={index} onChange={(next) => onChange(options[next].value)} position={position} placeholder={placeholder}>{children}</SwipePages>
    </>
  );
}

const styles = StyleSheet.create({ bar: { width: '100%', maxWidth: layout.maxContentWidth, alignSelf: 'center', paddingHorizontal: layout.gutter, paddingBottom: spacing.s12 } });
