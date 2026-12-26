import React from 'react';
import Svg, { Circle, Path } from 'react-native-svg';
import { Row, spacing, useColors } from '../../../design-system';

const HALF_C = 'M10.9 10.2a2.5 2.5 0 1 0 0 3.6M17.3 10.2a2.5 2.5 0 1 0 0 3.6';
/** CC, reconeixement, no comercial i compartir igual. */
const MARKS = [
  HALF_C,
  'M12 6.1v.01M9.4 9.4h5.2v4.2h-1.1v4.6h-3v-4.6H9.4z',
  'M14.9 9.2c-.5-1-1.5-1.5-2.9-1.5-1.700 0-2.900.8-2.900 2.100 0 2.900 5.900 1.500 5.900 4.400 0 1.300-1.200 2.100-3 2.100-1.500 0-2.600-.6-3.100-1.700M12 6v12M4.600 7.800l14.800 8.400',
  'M7.700 10.300a4.700 4.700 0 1 1-.1 3.200M5.900 8.700l1.800 1.900 2.100-1.600',
] as const;

/** Les quatre marques de la llicència, dibuixades amb el traç de l'app. El nom el diu el text del costat. */
export function LicenseMarks({ size = 34 }: { size?: number }) {
  const colors = useColors();
  return (
    <Row gap={spacing.s8}>
      {MARKS.map((d) => (
        <Svg key={d} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={colors.accentText} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
          <Circle cx={12} cy={12} r={10.5} />
          <Path d={d} />
        </Svg>
      ))}
    </Row>
  );
}
