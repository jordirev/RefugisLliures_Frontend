/** Cap text pot faltar: ni als vuit idiomes ni entre els que demana el codi. */
import { readdirSync, readFileSync, statSync } from 'fs';
import { join } from 'path';
import ca from '../../../i18n/locales/ca.json';
import en from '../../../i18n/locales/en.json';
import es from '../../../i18n/locales/es.json';
import eu from '../../../i18n/locales/eu.json';
import fr from '../../../i18n/locales/fr.json';
import gl from '../../../i18n/locales/gl.json';
import oc from '../../../i18n/locales/oc.json';
import pt from '../../../i18n/locales/pt.json';

const flatten = (node: object, prefix = ''): string[] =>
  Object.entries(node).flatMap(([key, value]) => (value && typeof value === 'object' && !Array.isArray(value) ? flatten(value, `${prefix}${key}.`) : [`${prefix}${key}`]));
const base = (key: string) => key.replace(/_(zero|one|two|few|many|other)$/, '');
const keysOf = (locale: object) => new Set(flatten(locale).map(base));
const known = keysOf(ca);
// Seccions de la interfície anterior: les pantalles noves no les fan servir
const isCurrent = (key: string) => !/^(visited|refuge|createRefuge|profile\.stats)\./.test(key);

const files = (dir: string): string[] => readdirSync(dir).flatMap((name) => {
  const path = join(dir, name);
  return statSync(path).isDirectory() ? files(path) : /\.tsx?$/.test(name) ? [path] : [];
});
const SRC = join(__dirname, '../../..');

describe('Textos', () => {
  it.each([['es', es], ['en', en], ['fr', fr], ['eu', eu], ['gl', gl], ['oc', oc], ['pt', pt]])('%s té les mateixes claus que el català', (_name, locale) => {
    const other = keysOf(locale);
    expect([...known].filter((key) => isCurrent(key) && !other.has(key))).toEqual([]);
    expect([...other].filter((key) => isCurrent(key) && !known.has(key))).toEqual([]);
  });

  // Un text amb una variable de menys amaga una dada, i amb una de més ensenya «{{nom}}»
  it.each([['es', es], ['en', en], ['fr', fr], ['eu', eu], ['gl', gl], ['oc', oc], ['pt', pt]])('%s demana les mateixes variables que el català', (_name, locale) => {
    const variables = (text: string) => [...String(text).matchAll(/\{\{\s*(\w+)/g)].map((match) => match[1]).sort().join();
    const read = (source: object, key: string) => key.split('.').reduce<any>((node, part) => node?.[part], source);
    // El singular pot dir «un» en lletres o amb la xifra
    const wrong = flatten(ca).filter((key) => !key.endsWith('_one') && isCurrent(key) && read(locale, key) !== undefined && variables(read(ca, key)) !== variables(read(locale, key)));
    expect(wrong).toEqual([]);
  });

  it('totes les claus que demana el codi existeixen', () => {
    const missing = ['features', 'design-system', 'shell'].flatMap((folder) => files(join(SRC, folder))).flatMap((path) =>
      [...readFileSync(path, 'utf8').matchAll(/['"]([a-z][A-Za-z0-9]*(?:\.[A-Za-z0-9]+)+)['"]/g)]
        .map((match) => match[1])
        .filter((key) => key.split('.')[0] in ca && !known.has(key))
        .map((key) => `${path.slice(SRC.length + 1)}: ${key}`));
    expect(missing).toEqual([]);
  });
});
