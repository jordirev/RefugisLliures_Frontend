import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Row } from '../primitives';

/**
 * Reparteix els elements en el mínim de línies i, amb les mateixes línies, deixa els buits junts en una de sola
 * i no una mica a cadascuna. Torna els índexs línia per línia; dins de cada línia es conserva l'ordre original.
 */
export function packRows(widths: readonly number[], available: number, gap: number): number[][] {
  const sets = 2 ** widths.length;
  const fits = new Array<number>(sets).fill(-1);
  for (let set = 1; set < sets; set += 1) {
    const members = widths.filter((_, index) => (set >> index) & 1);
    const used = members.reduce((sum, width) => sum + width, 0) + gap * (members.length - 1);
    // El que no hi cap ni sol ocupa una línia sencera
    if (used <= available) fits[set] = available - used;
    else if (members.length === 1) fits[set] = 0;
  }
  // El millor repartiment de cada conjunt: es tria la línia que porta el primer element que queda
  const best: { rows: number; score: number; row: number }[] = [{ rows: 0, score: 0, row: 0 }];
  for (let set = 1; set < sets; set += 1) {
    const first = set & -set;
    let choice = { rows: Infinity, score: 0, row: 0 };
    for (let row = set; row > 0; row = (row - 1) & set) {
      if (!(row & first) || fits[row] < 0) continue;
      const rest = best[set ^ row];
      const rows = rest.rows + 1;
      const score = rest.score + fits[row] ** 2;
      if (rows < choice.rows || (rows === choice.rows && score > choice.score)) choice = { rows, score, row };
    }
    best[set] = choice;
  }
  const lines: number[][] = [];
  for (let set = sets - 1; set > 0; set ^= best[set].row) lines.push(widths.map((_, index) => index).filter((index) => (best[set].row >> index) & 1));
  const free = (line: number[]) => available - line.reduce((sum, index) => sum + widths[index], 0) - gap * (line.length - 1);
  // La línia amb més buit, l'última
  return lines.sort((a, b) => free(a) - free(b) || a[0] - b[0]);
}

const MAX_ITEMS = 12;

/** Fila que salta de línia i es reordena sola perquè no quedin buits, amb qualsevol idioma, lletra o pantalla. */
export function PackedRow({ children, gap }: { children: readonly React.ReactElement[]; gap: number }) {
  const [available, setAvailable] = useState(0);
  const [widths, setWidths] = useState<Record<string, number>>({});
  const keys = children.map((child) => String(child.key));
  const measured = available > 0 && keys.length <= MAX_ITEMS && keys.every((key) => widths[key]);
  const order = measured ? packRows(keys.map((key) => Math.ceil(widths[key])), Math.floor(available), gap).flat() : keys.map((_, index) => index);
  return (
    <Row gap={gap} wrap onLayout={({ nativeEvent }) => setAvailable(nativeEvent.layout.width)}>
      {order.map((index) => {
        const key = keys[index];
        return (
          <View key={key} style={styles.item} onLayout={({ nativeEvent: { layout } }) => setWidths((current) => (current[key] === layout.width ? current : { ...current, [key]: layout.width }))}>
            {children[index]}
          </View>
        );
      })}
    </Row>
  );
}

const styles = StyleSheet.create({ item: { maxWidth: '100%' } });
