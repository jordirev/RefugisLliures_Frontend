/** Les targetes dels filtres es col·loquen soles per ocupar poc lloc. */
import { packRows } from '../../../design-system';

const width = (row: number[], widths: number[], gap: number) => row.reduce((sum, index) => sum + widths[index], 0) + gap * (row.length - 1);

it('ajunta les que caben juntes en lloc de deixar-ne una de sola pel mig', () => {
  // En l'ordre original caldrien quatre línies: 0 · 1 · 2 3 · 4
  const widths = [200, 170, 150, 190, 140];
  const rows = packRows(widths, 350, 8);
  expect(rows).toHaveLength(3);
  rows.forEach((row) => expect(width(row, widths, 8)).toBeLessThanOrEqual(350));
  expect(rows.flat().sort()).toEqual([0, 1, 2, 3, 4]);
});

it('la línia amb més buit queda al final', () => {
  const widths = [100, 300, 192];
  const rows = packRows(widths, 300, 8);
  expect(rows).toEqual([[0, 2], [1]]);
  expect(packRows([300, 40, 200], 300, 8)).toEqual([[0], [1, 2]]);
});

it('si tot hi cap, no canvia l\'ordre', () => {
  expect(packRows([50, 60, 70], 300, 8)).toEqual([[0, 1, 2]]);
});

it('un nom més llarg que la pantalla ocupa una línia sencera', () => {
  expect(packRows([500, 100], 300, 8)).toHaveLength(2);
  expect(packRows([], 300, 8)).toEqual([]);
});
