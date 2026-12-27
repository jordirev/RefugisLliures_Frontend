import { themes } from '../../../design-system';
import { linesOf } from '../../../utils/lines';

export type PdfFonts = Readonly<Record<400 | 500 | 600 | 700, string>>;

const colors = themes.light;
const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (text: string) => text.replace(/[&<>"']/g, (char) => ENTITIES[char]);
const cssText = (text: string) => `"${text.replace(/[^\p{L}\p{N} .,·’()/-]/gu, (char) => `\\${char.codePointAt(0)!.toString(16)} `)}"`;
export const paragraphs = (text: string, className = '') => linesOf(text).map((line) => `<p class="${className}">${esc(line)}</p>`).join('');

export const pageStyles = (fonts: PdfFonts, footer: readonly [string, string]) => `
${([400, 500, 600, 700] as const).map((weight) => `@font-face{font-family:HG;font-weight:${weight};src:url(${fonts[weight]})}`).join('')}
@page{size:A4;margin:50px 0 62px;background:${colors.background};
@bottom-left{content:${cssText(footer[0])};padding-left:50px;font:400 11px HG,sans-serif;color:${colors.textSoft}}
@bottom-center{content:${cssText(footer[1])};font:400 11px HG,sans-serif;color:${colors.textSoft}}
@bottom-right{content:counter(page) " / " counter(pages);padding-right:50px;font:400 11px HG,sans-serif;color:${colors.textSoft}}}
*{box-sizing:border-box}html{background:${colors.background}}body{margin:0;font:400 14.5px/1.55 HG,sans-serif;color:${colors.text};-webkit-print-color-adjust:exact;print-color-adjust:exact;overflow-wrap:anywhere}
p{margin:0;text-wrap:pretty;orphans:3;widows:3}
section{margin:30px 50px 0}h2{font:700 21px/1.25 HG,sans-serif;margin:0 0 12px;break-after:avoid}.p{margin:0 0 9px}
.card{background:${colors.surface};border-radius:18px;overflow:hidden}.whole{break-inside:avoid}
.exp{padding:14px 18px;background:${colors.surface};border-top:1px solid ${colors.line};break-inside:avoid}.exp:first-child{border:0;border-radius:18px 18px 0 0}.exp:last-child{border-radius:0 0 18px 18px}.exp:only-child{border-radius:18px}
.top{display:flex;align-items:center;gap:10px;margin-bottom:3px}.top b{font:600 14.5px HG,sans-serif}.top i{font-style:normal;color:${colors.textSoft};font-size:13px}.top em{margin-left:auto;font:600 13px HG,sans-serif;display:inline-flex;gap:6px;align-items:center}
.small{margin:10px 2px 0;color:${colors.textSoft};font-size:13px}`;
