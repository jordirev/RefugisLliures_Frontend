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
    this.offsets ??= this.rows.reduce<number[]>((offsets, { key, like }) => {
      const height = this.measured.get(key) ?? this.guesses.get(like) ?? FALLBACK;
      offsets.push(offsets[offsets.length - 1] + height + this.gap);
      return offsets;
    }, [0]);
    const offset = this.offsets[index] ?? 0;
    return { index, offset, length: (this.offsets[index + 1] ?? offset) - offset };
  }
}
