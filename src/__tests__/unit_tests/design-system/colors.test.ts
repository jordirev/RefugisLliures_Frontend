import { themes, type Colors, type Scheme } from '../../../design-system/tokens';

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
};
const pairs = (c: Colors): [string, string, string][] => [
  ...[c.background, c.surface, c.surfaceAccent].flatMap((ground): [string, string, string][] => [['text', c.text, ground], ['text suau', c.textSoft, ground], ['verd', c.accentText, ground]]),
  ['perill', c.danger, c.surface], ['perill suau', c.danger, c.dangerSoft], ['avís', c.warning, c.warningSoft],
  ['botó', c.textOnBrand, c.accent], ['botó gris', c.text, c.segment], ['botó vermell', c.textOnBrand, c.dangerFill], ['franja ambre', c.textOnBrand, c.warningFill], ['portada', c.textOnBrand, c.brandDark], ['portada suau', c.textOnBrandSoft, c.brandDark], ['grup del mapa', c.textOnBrand, c.cluster],
  ['marca', c.brandText, c.surfaceAccent], ['pocs dies', c.brandText, c.heatLow], ['molts dies', c.brandText, c.heatHigh],
  ['segment', c.text, c.segmentActive], ['segment fluix', c.textSoft, c.segment],
  ...Object.entries(c.kind).map(([name, { text, ground }]): [string, string, string] => [name, text, ground]),
  ...c.condition.map(({ text, ground }, level): [string, string, string] => [`estat ${level}`, text, ground]),
  ...c.avatar.map((ground, at): [string, string, string] => [`avatar ${at}`, c.brandText, ground]),
];

const overWhite = (rgba: string) => {
  const [r, g, b, a] = rgba.match(/[\d.]+/g)!.map(Number);
  return `#${[r, g, b].map((v) => Math.round(v * a + 255 * (1 - a)).toString(16).padStart(2, '0')).join('')}`;
};

it.each<Scheme>(['light', 'dark'])('%s: el text es llegeix fins i tot sobre una foto blanca', (scheme) => {
  const { photoShade, photoShadeDeep, textOnBrand } = themes[scheme];
  for (const shade of [photoShade, photoShadeDeep]) expect(contrast(textOnBrand, overWhite(shade))).toBeGreaterThanOrEqual(4.5);
});

it.each<Scheme>(['light', 'dark'])('%s: tot el text té prou contrast', (scheme) => {
  const weak = pairs(themes[scheme]).map(([name, a, b]) => [name, +contrast(a, b).toFixed(2)] as const).filter(([, value]) => value < 4.5);
  expect(weak).toEqual([]);
});
