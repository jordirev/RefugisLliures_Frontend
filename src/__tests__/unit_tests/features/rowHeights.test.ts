import { RowHeights } from '../../../features/map/rowHeights';

const rows = Array.from({ length: 100 }, (_, index) => ({ key: `r${index}`, like: index % 10 === 0 ? 'títol' : 'targeta' }));

describe('On comença cada fila', () => {
  it('mesura les que es veuen i estima la resta amb les que s\'hi assemblen', () => {
    const heights = new RowHeights(rows, 8);
    heights.measure('r0', 30);
    heights.measure('r1', 100);
    heights.measure('r2', 120);
    heights.estimate();
    expect(heights.at(2)).toEqual({ index: 2, offset: 38 + 108, length: 128 });
    // 5 títols de 38 i 45 targetes de 118 de mitjana
    expect(heights.at(50).offset).toBe(5 * 38 + 45 * 118);
  });

  it('una fila nova no mou l\'estimació de les altres fins que es torna a saltar', () => {
    const heights = new RowHeights(rows, 0);
    heights.measure('r1', 100);
    heights.estimate();
    const before = heights.at(60).offset;
    heights.measure('r61', 200);
    expect(heights.at(60).offset).toBe(before);
    expect(heights.at(61).length).toBe(200);
    heights.estimate();
    expect(heights.at(60).offset).toBeGreaterThan(before);
  });

  it('amb una altra llista recorda les alçades que ja sap', () => {
    const heights = new RowHeights(rows, 0);
    heights.measure('r5', 77);
    heights.setRows([rows[5], rows[6]]);
    expect(heights.at(1).offset).toBe(77);
    expect(heights.at(9)).toEqual({ index: 9, offset: 0, length: 0 });
  });

  it('diu quina fila hi ha a cada part de la llista, del principi al final', () => {
    const heights = new RowHeights(rows.slice(0, 4), 0);
    [100, 300, 100, 100].forEach((height, index) => heights.measure(`r${index}`, height));
    expect([0, 0.16, 0.17, 0.66, 0.67, 1].map((part) => heights.rowAt(part))).toEqual([0, 0, 1, 1, 2, 3]);
    heights.setRows([]);
    expect(heights.rowAt(0.5)).toBe(0);
  });
});
