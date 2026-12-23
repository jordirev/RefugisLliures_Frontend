import React from 'react';
import { View, type ViewProps, type ViewStyle } from 'react-native';

interface StackProps extends ViewProps {
  gap?: number;
  align?: ViewStyle['alignItems'];
  justify?: ViewStyle['justifyContent'];
  flex?: number;
  wrap?: boolean;
}

function build(direction: 'row' | 'column', defaultAlign?: ViewStyle['alignItems']) {
  return function Stack({ gap, align = defaultAlign, justify, flex, wrap, style, ...rest }: StackProps) {
    return (
      <View
        {...rest}
        style={[
          { flexDirection: direction, gap, alignItems: align, justifyContent: justify },
          flex !== undefined ? { flex, minWidth: 0 } : null,
          wrap ? { flexWrap: 'wrap' } : null,
          style,
        ]}
      />
    );
  };
}

/** Fila amb els elements centrats verticalment. */
export const Row = build('row', 'center');
/** Columna. */
export const Column = build('column');
