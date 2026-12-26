import React, { memo } from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { iconPaths, type IconName } from '../icons/iconPaths';
import { useColors } from '../theme';

const ELEMENTS = { path: Path, circle: Circle, rect: Rect } as const;

export interface IconProps {
  name: IconName;
  size?: number;
  color?: string;
  strokeWidth?: number;
  fill?: string;
}

/** Icona decorativa: qui la fa servir posa el nom accessible al botó. */
export const Icon = memo(function Icon({ name, size = 22, color, strokeWidth = 1.75, fill = 'none' }: IconProps) {
  const colors = useColors();
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={fill}
      stroke={color ?? colors.text}
      strokeWidth={name === 'more' ? 3.2 : strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {iconPaths[name].map(([tag, attributes], index) => {
        const Element = ELEMENTS[tag as keyof typeof ELEMENTS] as React.ComponentType<any>;
        return <Element key={index} {...attributes} />;
      })}
    </Svg>
  );
});
export type { IconName };
