import type { TFunction } from 'i18next';
import { palette, themes } from '../../../design-system';
import { LANGUAGES, type LanguageCode } from '../../../i18n';
import { NOTIFICATION_KINDS, type DataExport, type RefugeProposal } from '../../../models';
import { formatLongDate, localDay } from '../../../utils/dates';
import { reasonKey } from '../../moderation/reportReasons';
import { changesOf } from '../../proposals/proposalView';
import { esc, pageStyles, paragraphs, type PdfFonts } from '../../shared/pdf/page';
import { conditionOf } from '../../shared/refugeView';

export interface MyDataSheet { data: DataExport; logo: string; fonts: PdfFonts; today: string }

const colors = themes.light;
const styles = `
@page:first{margin-top:0}
.head{background:${colors.brandDark};color:${palette.white};padding:34px 50px 30px}.head img{height:44px;display:block;margin-bottom:26px}
h1{font:700 34px/1.15 HG,sans-serif;margin:0 0 6px}.head p{color:${colors.textOnBrandSoft}}
.row{display:flex;gap:18px;padding:10px 18px;border-top:1px solid ${colors.line};break-inside:avoid}.row:first-child{border:0}.row span{flex:0 0 220px;color:${colors.textSoft}}.row b{flex:1;font-weight:600}
.count{color:${colors.textSoft};font-weight:400;font-size:15px}`;

type Moment = string | null | undefined;
type Lines = readonly (string | null | undefined | false)[];

export function myDataHtml({ data, logo, fonts, today }: MyDataSheet, t: TFunction, locale: string): string {
  const { account, sign_in: signIn, activity, avatar, media, moderation, notifications } = data;
  const day = (date: Moment) => (date ? formatLongDate(date, locale) : '');
  const at = (moment: Moment) => (moment ? day(localDay(moment)) : '');
  const days = (from: Moment, to: Moment) => [...new Set([day(from), day(to)])].filter(Boolean).join(' – ');

  const rows = (title: string, items: readonly (readonly [string, string | null | undefined])[]) => {
    const known = items.filter(([, value]) => value);
    return known.length ? `<section><h2>${esc(title)}</h2><div class="card">${known.map(([label, value]) => `<div class="row"><span>${esc(label)}</span><b>${esc(value!)}</b></div>`).join('')}</div></section>` : '';
  };
  const card = (title: string | null | undefined, date: string, lines: Lines = [], badge = '') =>
    `<div class="exp"><div class="top">${title ? `<b>${esc(title)}</b>` : ''}${date ? `<i>${esc(date)}</i>` : ''}${badge ? `<em>${esc(badge)}</em>` : ''}</div>${lines.map((line) => (line ? paragraphs(line) : '')).join('')}</div>`;
  const list = <T,>(title: string, items: readonly T[], toCard: (item: T) => string) =>
    (items.length ? `<section><h2>${esc(title)} <span class="count">${items.length}</span></h2><div>${items.map(toCard).join('')}</div></section>` : '');

  const proposed = ({ action, payload }: DataExport['activity']['proposals'][number]) => {
    const inverted = Object.fromEntries(Object.entries(payload?.info_comp ?? {}).map(([key, value]) => [key, !value]));
    return changesOf({ action, payload, refuge_snapshot: { info_comp: inverted } } as unknown as RefugeProposal, locale, t).map(({ label, after }) => `${label}: ${after}`);
  };
  const conditionText = (value: number | null | undefined) => {
    const level = typeof value === 'number' ? conditionOf({ condition: value }) : null;
    return level === null ? '' : t(`conditions.${level}`);
  };
  const contentName = (type: string | null | undefined) => (type === 'experience' || type === 'doubt' || type === 'answer' ? type : 'media');
  const muted = NOTIFICATION_KINDS.filter((kind) => notifications.muted.includes(kind));

  const content = [
    rows(t('prefs.account'), [
      [t('entry.signUp.username'), account.username],
      [t('prefs.language'), LANGUAGES[account.language as LanguageCode]?.nativeName ?? account.language],
      [t('myData.created'), at(account.created_at)],
      [t('myData.age'), account.age_confirmed_at && account.age_threshold ? t('myData.ageConfirmed', { age: account.age_threshold, date: at(account.age_confirmed_at) }) : null],
      [t('myData.avatar'), avatar.map(({ uploaded_at }) => at(uploaded_at)).join(', ')],
      [t('myData.strikes'), String(account.moderation_strikes ?? 0)],
      [t('notice.blocked'), account.is_blocked ? t('myData.blocked') : null],
    ]),
    rows(t('myData.signIn'), [
      [t('entry.email'), signIn.email],
      [t('myData.method'), signIn.providers.map(({ provider }) => (provider === 'password' ? t('myData.password') : provider === 'google.com' ? 'Google' : provider)).join(', ')],
      [t('myData.signInName'), signIn.display_name ?? signIn.providers.find((item) => item.display_name)?.display_name],
      [t('myData.phone'), signIn.phone_number],
      [t('myData.lastSignIn'), at(signIn.last_sign_in_at)],
    ]),
    list(t('saved.favourites'), activity.favourite_refuges, (item) => card(item.refuge_name, at(item.created_at))),
    list(t('saved.visited'), activity.visited_refuges, (item) => card(item.refuge_name, day(item.visited_on) || t('saved.undated'))),
    list(t('myData.planned'), activity.planned_visits, (item) => card(item.refuge_name, day(item.visit_date), [], t('myData.people', { count: item.num_visitors }))),
    list(t('refugePage.sections.experiences'), activity.experiences, (item) => card(item.refuge_name, day(item.visited_on) || at(item.created_at), [item.comment], conditionText(item.condition))),
    list(t('refugePage.sections.doubts'), activity.doubts, (item) => card(item.refuge_name, at(item.created_at), [item.message])),
    list(t('myData.answers'), activity.answers, (item) => card(item.refuge_name, at(item.created_at), [item.message])),
    list(t('myData.organised'), activity.renovations_created, (item) => card(item.refuge_name, days(item.ini_date, item.fin_date), [
      item.description, item.materials_needed && t('myData.materials', { text: item.materials_needed }), item.group_link && t('myData.group', { text: item.group_link }),
    ])),
    list(t('myData.joined'), activity.renovations_joined, (item) => card(item.refuge_name, days(item.ini_date, item.fin_date) || at(item.created_at))),
    list(t('myData.expelled'), activity.renovations_expelled, (item) => card(item.refuge_name, days(item.ini_date, item.fin_date) || at(item.expelled_at))),
    list(t('myData.proposals'), activity.proposals, (item) => card(
      [t(`propose.action.${item.action}`), item.refuge_name].filter(Boolean).join(' · '), at(item.created_at), [...proposed(item), item.comment, item.rejection_reason && t('notice.reason', { text: item.rejection_reason })], t(`proposal.status.${item.status}`),
    )),
    list(t('myData.media'), media, (item) => card(item.refuge_name, at(item.uploaded_at), [], t(item.media_type === 'video' ? 'myData.video' : 'myData.photo'))),
    list(t('myData.reports'), moderation.reports_sent, (item) => card(
      [t(item.content_type === 'media' ? 'myData.photo' : `moderate.text.kind.${contentName(item.content_type)}`), item.refuge_name].filter(Boolean).join(' · '), at(item.created_at),
      [t(reasonKey(item.reason, item.content_type === 'media' ? 'photo' : 'text')), item.details],
    )),
    list(t('profilePage.notices'), moderation.notices, (item) => card(
      item.action?.startsWith('remove') ? t(`notice.removed.${contentName(item.content_type)}`) : t('notice.other'), at(item.created_at), [item.refuge_name, item.statement],
    )),
    rows(t('notifications.title'), [
      [t('myData.devices'), notifications.devices.length ? String(notifications.devices.length) : null],
      [t('myData.muted'), muted.map((kind) => t(`notifications.kinds.${kind}.title`)).join(', ')],
    ]),
  ].join('\n');

  const title = t('myData.footer');
  return `<!DOCTYPE html><html lang="${esc(locale)}"><head><meta charset="utf-8"><title>${esc(title)}</title><style>${pageStyles(fonts, [title, `Refugis Lliures · ${day(today)}`])}${styles}</style></head><body>
<div class="head">${logo ? `<img src="${esc(logo)}">` : ''}<h1>${esc(title)}</h1><p>${esc([account.username, t('pdf.asOf', { date: day(today) })].filter(Boolean).join(' · '))}</p></div>
${content}
<section class="whole"><p class="small">${esc(t('myData.more'))}</p></section>
</body></html>`;
}
