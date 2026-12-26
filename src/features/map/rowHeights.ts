/** Alçada d'una fila mentre no se n'ha pintat cap de semblant. */
const FALLBACK = 110;

interface Row { key: string; /** Files que solen fer la mateixa alçada. */ like: string }

/**
 * On comença cada fila d'una llista amb targetes d'alçades diferents. Les pintades es mesuren i les altres
 * s'estimen amb la mitjana de les que s'hi assemblen. L'estimació queda fixa fins a `estimate()`: si anés
 * canviant, el que hi ha per sobre es mouria mentre algú llegeix.
 */
export class RowHeights {
  private readonly measured = new Map<string, number>();
  private guesses = new Map<string, number>();
  private offsets: number[] | null = null;

  constructor(private rows: readonly Row[], private readonly gap: number) {}

  setRows(rows: readonly Row[]) {
    if (rows === this.rows) return;
    this.rows = rows;
    this.offsets = null;
  }

  measure(key: string, height: number) {
    if (this.measured.get(key) === height) return;
    this.measured.set(key, height);
    this.offsets = null;
  }

  /** Torna a estimar les que no s'han vist, amb tot el que ja s'ha mesurat. */
  estimate() {
    const totals = new Map<string, { sum: number; count: number }>();
    for (const { key, like } of this.rows) {
      const height = this.measured.get(key);
      if (height === undefined) continue;
      const total = totals.get(like) ?? { sum: 0, count: 0 };
      totals.set(like, { sum: total.sum + height, count: total.count + 1 });
    }
    this.guesses = new Map([...totals].map(([like, { sum, count }]) => [like, sum / count]));
    this.offsets = null;
  }

  at(index: number) {
    const starts = this.starts();
    const offset = starts[index] ?? 0;
    return { index, offset, length: (starts[index + 1] ?? offset) - offset };
  }

  /** La fila que hi ha a una part de la llista: 0 és la primera i 1 l'última. */
  rowAt(fraction: number) {
    const starts = this.starts();
    const at = fraction * starts[starts.length - 1];
    let [first, last] = [0, Math.max(0, this.rows.length - 1)];
    while (first < last) {
      const middle = Math.ceil((first + last) / 2);
      if (starts[middle] <= at) first = middle;
      else last = middle - 1;
    }
    return first;
  }

  private starts() {
    this.offsets ??= this.rows.reduce<number[]>((offsets, { key, like }) => {
      const height = this.measured.get(key) ?? this.guesses.get(like) ?? FALLBACK;
      offsets.push(offsets[offsets.length - 1] + height + this.gap);
      return offsets;
    }, [0]);
    return this.offsets;
  }
}
