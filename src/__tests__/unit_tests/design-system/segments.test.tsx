import React from 'react';
import { StyleSheet } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { SegmentedControl } from '../../../design-system';

const options = [{ value: 'a', label: 'Preferits' }, { value: 'b', label: 'Visitats' }, { value: 'c', label: 'Baixats' }] as const;
const layout = (width: number) => ({ nativeEvent: { layout: { x: 0, y: 0, width, height: 44 } } });

const open = async (visible: number, widest: number) => {
  const view = await render(<SegmentedControl testID="tabs" value="a" onChange={jest.fn()} options={options} />);
  const styles = () => options.map(({ value }) => StyleSheet.flatten(view.getByTestId(`tabs-${value}`).props.style));
  const before = styles();
  await fireEvent(view.getByTestId('tabs'), 'layout', layout(visible));
  await fireEvent(view.getByTestId('tabs-measure', { includeHiddenElements: true }), 'layout', layout(widest));
  return { before, after: styles() };
};

describe('SegmentedControl', () => {
  it('reparteix l\'espai a parts iguals fins que sap les mides', async () => {
    const { before } = await open(360, 60);
    before.forEach((style) => expect(style).toMatchObject({ flex: 1 }));
  });

  // Amb `flex` i `width` alhora, al mòbil guanya `flex` i els noms s'amuntegaven a l'esquerra
  it.each([[360, 60, (360 - 6 - 4) / 3], [300, 120, 120 + 24]])('en %i punts, amb un nom de %i, cada opció fa %d d\'ample i prou', async (visible, widest, width) => {
    const { after } = await open(visible, widest);
    after.forEach((style) => {
      expect(style.width).toBeCloseTo(width);
      ['flex', 'flexGrow', 'flexShrink', 'flexBasis'].forEach((name) => expect(style).not.toHaveProperty(name));
    });
  });
});
