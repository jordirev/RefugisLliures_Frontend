/** Les regles que fan que un canvi d'estil o de font de dades es faci en un sol lloc. */
import { readdirSync, readFileSync, statSync } from 'fs';
import { join, relative } from 'path';

const SRC = join(__dirname, '../../..');
const files = (dir: string): string[] => readdirSync(dir).flatMap((name) => {
  const path = join(dir, name);
  return statSync(path).isDirectory() ? files(path) : /\.tsx?$/.test(name) ? [path] : [];
});
const offenders = (folders: string[], pattern: RegExp, except: string[] = []) =>
  folders.flatMap((folder) => files(join(SRC, folder)))
    .map((path) => ({ path: relative(SRC, path).replaceAll('\\', '/'), text: readFileSync(path, 'utf8') }))
    .filter(({ path, text }) => !except.includes(path) && pattern.test(text))
    .map(({ path }) => path);

describe('Arquitectura', () => {
  it('cap color escrit a mà fora dels tokens', () => {
    // El mapa és un document HTML a part, i el logotip de Google té els colors de la marca
    expect(offenders(['features', 'shell', 'design-system/components', 'design-system/primitives'], /['"`](#[0-9a-fA-F]{3,8}|rgba?\([^)]*\))['"`]/, ['features/map/mapDocument.ts', 'features/entry/components/GoogleMark.tsx'])).toEqual([]);
  });
  it('les pantalles no criden cap servei del backend: passen pels repositoris', () => {
    expect(offenders(['features', 'shell', 'design-system'], /from '[./]+services\/\w*(Service|apiClient|firebase)'/)).toEqual([]);
  });
  it('les pantalles importen el sistema de disseny només per la porta d\'entrada', () => {
    expect(offenders(['features', 'shell'], /from '[./]+design-system\/(tokens|primitives|components|icons)/)).toEqual([]);
  });
  it('el sistema de disseny no coneix cap funcionalitat', () => {
    expect(offenders(['design-system'], /from '[./]+(features|repositories|shell|contexts)\b/)).toEqual([]);
  });
});
