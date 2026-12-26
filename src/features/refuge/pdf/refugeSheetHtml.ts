/**
 * El full del refugi, en HTML per imprimir-lo a PDF: tot el que se'n sap, sense botons ni enllaços.
 * És pur: rep les dades i les imatges ja a punt. El paper sempre és clar, encara que l'app estigui en fosc.
 */
import type { TFunction } from 'i18next';
import { alpha, conditionHut, conditionMarks, iconPaths, markerPaths, palette, themes, type ConditionLevel, type IconName } from '../../../design-system';
import type { Doubt, Experience, ImageMetadata, Location } from '../../../models';
import { capitalize, formatLongDate, formatMonthYear, localDay } from '../../../utils/dates';
import { formatAltitude, formatCoordinate } from '../../../utils/numbers';
import { AMENITIES, conditionOf, kindOf, placeOf } from '../../shared/refugeView';
import { sourceName } from '../components/SourceTag';
import { photoDate } from '../photoGroups';
import { linesOf } from '../../../utils/lines';

/** A4 en punts, que és com ho demana la impressió, i en píxels de CSS. */
export const PAGE = { width: 595, height: 842 };
export const MAP = { width: 694, height: 300 };

export interface PdfPhoto { src: string; media: ImageMetadata }
export interface RefugeSheet {
  refuge: Location;
  experiences: readonly Experience[];
  doubts: readonly Doubt[];
  /** Les més noves, ja triades. `photoCount` és quantes n'hi ha en total. */
  photos: readonly PdfPhoto[];
  photoCount: number;
  names: Readonly<Record<string, string>>;
  images: { cover: string; logo: string; tiles: readonly { src: string; left: number; top: number }[] };
  fonts: Readonly<Record<400 | 500 | 600 | 700, string>>;
  today: string;
}

const colors = themes.light;
const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
/** Tot el que ha escrit algú passa per aquí: el full no pot executar ni trencar res. */
const esc = (text: string) => text.replace(/[&<>"']/g, (char) => ENTITIES[char]);
const cssText = (text: string) => `"${text.replace(/[^\p{L}\p{N} .,·’()/-]/gu, (char) => `\\${char.codePointAt(0)!.toString(16)} `)}"`;
const paragraphs = (text: string, className = '') => linesOf(text).map((line) => `<p class="${className}">${esc(line)}</p>`).join('');

const icon = (name: IconName, size: number, width = 1.75) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${colors.accentText}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">${iconPaths[name]
    .map(([tag, attributes]) => `<${tag} ${Object.entries(attributes).map(([key, value]) => `${key}="${value}"`).join(' ')}/>`).join('')}</svg>`;

const conditionIcon = (level: ConditionLevel, size: number) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24"><path d="${conditionHut}" fill="${colors.condition[level].solid}"/><path d="${conditionMarks[level]}" fill="${level === 3 ? palette.white : 'none'}" stroke="${palette.white}" stroke-width="${level === 3 ? 0.8 : 2.2}" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

function toDegrees(value: number, [positive, negative]: readonly [string, string], decimal: string) {
  const tenths = Math.round(Math.abs(value) * 36000);
  const seconds = ((tenths % 600) / 10).toFixed(1).replace('.', decimal);
  return `${Math.floor(tenths / 36000)}° ${Math.floor((tenths % 36000) / 600)}′ ${seconds}″ ${value < 0 ? negative : positive}`;
}
/** Graus, minuts i segons. Est i oest s'escriuen E i W, com als mapes i al GPS. */
export const degreesOf = ({ lat, long }: Location['coord'], locale: string) => {
  const decimal = locale.startsWith('en') ? '.' : ',';
  return `${toDegrees(lat, ['N', 'S'], decimal)}, ${toDegrees(long, ['E', 'W'], decimal)}`;
};

/**
 * Ombra de la portada, perquè el nom es llegeixi. No és un degradat de CSS: hi ha lectors de PDF que no
 * pinten els degradats transparents. Són capes llises que arriben fins a baix i es van sumant.
 */
const SHADE: readonly (readonly [height: number, darkness: number])[] = [[0.3, 0.2], [0.62, 0.52], [0.96, 0.97]];
const SHADE_STEPS = 60;
function shade() {
  const darknessAt = (height: number) => {
    const next = SHADE.findIndex(([at]) => at >= height);
    if (next === 0) return SHADE[0][1];
    if (next < 0) return SHADE[SHADE.length - 1][1];
    const [[from, start], [to, end]] = [SHADE[next - 1], SHADE[next]];
    return start + ((end - start) * (height - from)) / (to - from);
  };
  let seen = 1;
  return Array.from({ length: SHADE_STEPS }, (_, index) => {
    const height = index / SHADE_STEPS;
    const left = 1 - darknessAt(height);
    const opacity = 1 - left / seen;
    seen = left;
    return opacity > 0 ? `<div class="shade" style="top:${(height * 100).toFixed(2)}%;background:${alpha(palette.pine, Number(opacity.toFixed(4)))}"></div>` : '';
  }).join('');
}

const styles = (sheet: RefugeSheet, footer: readonly [string, string]) => `
${([400, 500, 600, 700] as const).map((weight) => `@font-face{font-family:HG;font-weight:${weight};src:url(${sheet.fonts[weight]})}`).join('')}
@page{size:A4;margin:50px 0 62px;background:${colors.background};
@bottom-left{content:${cssText(footer[0])};padding-left:50px;font:400 11px HG,sans-serif;color:${colors.textSoft}}
@bottom-center{content:${cssText(footer[1])};font:400 11px HG,sans-serif;color:${colors.textSoft}}
@bottom-right{content:counter(page) " / " counter(pages);padding-right:50px;font:400 11px HG,sans-serif;color:${colors.textSoft}}}
@page:first{margin-top:0}
*{box-sizing:border-box}html{background:${colors.background}}body{margin:0;font:400 14.5px/1.55 HG,sans-serif;color:${colors.text};-webkit-print-color-adjust:exact;print-color-adjust:exact;overflow-wrap:anywhere}
p{margin:0;text-wrap:pretty;orphans:3;widows:3}
.hero{position:relative;height:392px;background:${colors.brandDark};color:${palette.white};overflow:hidden}
.hero .photo{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 45%}
.hero .shade{position:absolute;left:0;right:0;bottom:0}
.hero .brand{position:absolute;left:50px;top:34px;height:44px}.hero .in{position:absolute;left:50px;right:50px;bottom:60px}
h1{font:700 40px/1.1 HG,sans-serif;margin:0 0 8px;letter-spacing:-.4px}.place{font-size:16px;color:${colors.textOnBrandSoft}}
.tag{display:inline-flex;align-items:center;height:28px;padding:0 12px;border-radius:14px;font:600 13px HG,sans-serif;margin-bottom:14px}
.facts{position:relative;margin:-36px 50px 0;background:${colors.surface};border-radius:20px;display:flex;border:1px solid ${colors.line}}
.facts>div{flex:1 1 auto;padding:16px 18px;border-left:1px solid ${colors.line}}.facts>div:first-child{border:0}.facts b{display:flex;align-items:center;gap:8px;font:700 19px/1.25 HG,sans-serif;white-space:nowrap}.facts span{color:${colors.textSoft};font-size:13px}
section{margin:30px 50px 0}h2{font:700 21px/1.25 HG,sans-serif;margin:0 0 12px;break-after:avoid}.p{margin:0 0 9px}
.card{background:${colors.surface};border-radius:18px;overflow:hidden}.whole{break-inside:avoid}
.grid{display:grid;grid-template-columns:repeat(4,1fr)}.grid div{border-left:1px solid ${colors.line};border-top:1px solid ${colors.line};margin:-1px 0 0 -1px;padding:14px 10px 13px;text-align:center;font:600 13px/1.25 HG,sans-serif}.grid svg{display:block;margin:0 auto 7px}
.small{margin:10px 2px 0;color:${colors.textSoft};font-size:13px}.warn{margin-top:10px;padding:11px 16px;border-radius:14px;background:${colors.warningSoft};color:${colors.warning};font-weight:600;font-size:13.5px}
.map{position:relative;height:${MAP.height}px;overflow:hidden}.map img{position:absolute;width:256px;height:256px}.map .pin{position:absolute;left:50%;top:50%;width:46px;height:46px;margin:-23px;border-radius:50%;border:3px solid ${palette.white};background:${colors.accent};display:flex;align-items:center;justify-content:center}
.credit{position:absolute;left:10px;bottom:8px;background:${colors.attribution};border-radius:6px;padding:1px 7px;font:500 10.5px/1.5 HG,sans-serif;color:${colors.textSoft}}
.coord{display:flex}.coord div{flex:1;white-space:nowrap;padding:12px 18px;border-left:1px solid ${colors.line}}.coord div:first-child{border:0}.coord div:last-child{flex:1.7}.coord b{display:block;font:600 16px/1.35 HG,sans-serif;font-variant-numeric:tabular-nums}.coord span{font-size:12.5px;color:${colors.textSoft}}
.photos{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.photos figure{margin:0;break-inside:avoid}.photos img{width:100%;height:196px;object-fit:cover;border-radius:12px;display:block}.photos figcaption{font-size:11.5px;color:${colors.textSoft};margin:3px 2px 0}
.exp{padding:14px 18px;background:${colors.surface};border-top:1px solid ${colors.line};break-inside:avoid}.exp:first-child{border:0;border-radius:18px 18px 0 0}.exp:last-child{border-radius:0 0 18px 18px}.exp:only-child{border-radius:18px}
.top{display:flex;align-items:center;gap:10px;margin-bottom:3px}.top b{font:600 14.5px HG,sans-serif}.top i{font-style:normal;color:${colors.textSoft};font-size:13px}.top em{margin-left:auto;font:600 13px HG,sans-serif;display:inline-flex;gap:6px;align-items:center}
.a{margin-top:9px;padding-left:14px;border-left:3px solid ${colors.heatLow}}`;

export function refugeSheetHtml(sheet: RefugeSheet, t: TFunction, locale: string): string {
  const { refuge, experiences, doubts, photos, photoCount, names, images, today } = sheet;
  const day = formatLongDate(today, locale);
  const kind = kindOf(refuge.type);
  const condition = conditionOf(refuge);
  const nameOf = (uid: string) => esc(names[uid] ?? t('experience.someone'));
  const fact = (drawing: string, value: string, label: string) => `<div><b>${drawing}${esc(value)}</b><span>${esc(label)}</span></div>`;
  const section = (title: string, content: string, whole = false) => `<section${whole ? ' class="whole"' : ''}><h2>${esc(title)}</h2>${content}</section>`;
  const message = (uid: string, date: string, text: string, extra = '') =>
    `<div class="top"><b>${nameOf(uid)}</b><i>${esc(formatLongDate(localDay(date), locale))}</i>${extra}</div>${paragraphs(text)}`;

  const facts = [
    typeof refuge.altitude === 'number' ? fact(icon('mountain', 22), formatAltitude(refuge.altitude, locale), t('refugePage.altitude')) : '',
    typeof refuge.places === 'number' ? fact(icon('bed', 22), String(refuge.places), t('refugePage.places')) : '',
    condition === null ? '' : fact(conditionIcon(condition, 22), t(`conditions.${condition}`), t('refugePage.condition')),
    refuge.last_visit_on ? fact(icon('calendar', 22), formatLongDate(refuge.last_visit_on, locale), t('refugePage.lastVisit')) : '',
  ].join('');

  const has = AMENITIES.filter(({ key }) => refuge.info_comp?.[key]);
  const hasNot = AMENITIES.filter(({ key }) => refuge.info_comp && refuge.info_comp[key] !== undefined && !refuge.info_comp[key]);
  const wall = refuge.info_comp?.manque_un_mur ? `<p class="warn">${esc(t('refugePage.brokenWall'))}</p>` : '';
  const inside = has.length
    ? `<div class="card grid">${has.map(({ key, icon: name }) => `<div>${icon(name, 28, 1.6)}${esc(t(`amenities.${key}`))}</div>`).join('')}${'<div></div>'.repeat((4 - (has.length % 4)) % 4)}</div>${
      hasNot.length ? `<p class="small">${esc(t('pdf.without', { list: hasNot.map(({ key }) => t(`amenities.${key}`).toLocaleLowerCase(locale)).join(', ') }))}</p>` : ''}${wall}`
    : `<p>${esc(t('pdf.insideUnknown'))}</p>${wall}`;

  const { lat, long } = refuge.coord;
  const marker = markerPaths[kind];
  const map = images.tiles.length
    ? `<div class="map">${images.tiles.map(({ src, left, top }) => `<img src="${esc(src)}" style="left:${left}px;top:${top}px">`).join('')}<div class="pin"><svg width="31" height="31" viewBox="0 0 24 24"><path d="${marker.d}" fill="none" stroke="${palette.white}" stroke-width="${marker.width}" stroke-linecap="round" stroke-linejoin="round"/></svg></div><span class="credit">© OpenStreetMap, OpenTopoMap</span></div>`
    : '';
  const coordinates = `<div class="coord"><div><b>${formatCoordinate(lat)}</b><span>${esc(t('emergency.latitude'))}</span></div><div><b>${formatCoordinate(long)}</b><span>${esc(t('emergency.longitude'))}</span></div><div><b>${degreesOf(refuge.coord, locale)}</b><span>${esc(t('pdf.degrees'))}</span></div></div>`;

  const gallery = `<div class="photos">${photos.map(({ src, media }) => `<figure><img src="${esc(src)}"><figcaption>${sourceName(media.external_source_url) ?? nameOf(media.creator_uid)}, ${esc(formatMonthYear(localDay(photoDate(media)), locale))}</figcaption></figure>`).join('')}</div>${
    photoCount > photos.length ? `<p class="small">${esc(t('pdf.newest', { shown: photos.length, total: photoCount }))}</p>` : ''}`;
  const told = experiences.map((item) => {
    const level = typeof item.condition === 'number' ? conditionOf({ condition: item.condition }) : null;
    return `<div class="exp">${message(item.creator_uid, item.visited_on ?? item.modified_at, item.comment, level === null ? '' : `<em>${conditionIcon(level, 20)}${esc(t(`conditions.${level}`))}</em>`)}</div>`;
  }).join('');
  const asked = doubts.map((doubt) => `<div class="exp">${message(doubt.creator_uid, doubt.created_at, doubt.message)}${(doubt.answers ?? []).map((answer) => `<div class="a">${message(answer.creator_uid, answer.created_at, answer.message)}</div>`).join('')}</div>`).join('');

  return `<!DOCTYPE html><html lang="${esc(locale)}"><head><meta charset="utf-8"><title>${esc(refuge.name)}</title><style>${styles(sheet, [refuge.name.length > 42 ? `${refuge.name.slice(0, 40).trim()}…` : refuge.name, `Refugis Lliures · ${day}`])}</style></head><body>
<div class="hero">${images.cover ? `<img class="photo" src="${esc(images.cover)}">` : ''}${shade()}${images.logo ? `<img class="brand" src="${esc(images.logo)}">` : ''}<div class="in"><span class="tag" style="background:${colors.kind[kind].ground};color:${colors.kind[kind].text}">${esc(t(`kinds.${kind}`))}</span><h1>${esc(refuge.name)}</h1><div class="place">${esc(placeOf(refuge))}</div></div></div>
${facts ? `<div class="facts">${facts}</div>` : ''}
${section(t('refugePage.inside'), inside, true)}
${refuge.description?.trim() ? section(t('refugePage.description'), paragraphs(refuge.description, 'p')) : ''}
${section(t('refugePage.arrive'), `<div class="card">${map}${coordinates}</div>`, true)}
<section class="whole"><p class="small">${esc(t('refugePage.disclaimer'))} ${esc(t('pdf.asOf', { date: day }))}</p></section>
${photos.length ? section(capitalize(t('refugePage.sections.photos')), gallery) : ''}
${told ? section(t('refugePage.sections.experiences'), `<div>${told}</div>`) : ''}
${asked ? section(t('refugePage.sections.doubts'), `<div>${asked}</div>`) : ''}
</body></html>`;
}
