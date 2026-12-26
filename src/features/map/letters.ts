/** Una lletra de la llista i a quina línia comença. */
export interface LetterStart { letter: string; line: number }

const letterOf = (name: string) => {
  const [first = ''] = name.trim().normalize('NFD');
  return /\p{L}/u.test(first) ? first.toUpperCase() : '#';
};

/** On comença cada lletra. `names` porta el nom de cada línia, o `null` si la línia no en comença cap. */
export function letterStarts(names: readonly (string | null)[]): LetterStart[] {
  const starts = new Map<string, number>();
  names.forEach((name, line) => {
    if (name === null) return;
    const letter = letterOf(name);
    if (!starts.has(letter)) starts.set(letter, line);
  });
  return [...starts].map(([letter, line]) => ({ letter, line }));
}

/** De quina lletra és una línia: la de l'última que ha començat. */
export function letterOfLine(starts: readonly LetterStart[], line: number) {
  let letter = starts[0]?.letter ?? '';
  for (const start of starts) {
    if (start.line > line) break;
    letter = start.letter;
  }
  return letter;
}
