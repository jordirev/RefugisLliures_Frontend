/** Enllaços que escriuen altres persones: només es diu on porten si se sap del cert. */
const WEB = /^https?:\/\/([^/?#\\\s]+)/i;

export const isWebLink = (link: unknown): link is string => typeof link === 'string' && WEB.test(link);

/** El lloc on porta de debò, sense `www.`. El que hi ha davant d'una `@` no és cap lloc. */
export function siteOf(link: string): string {
  const [, address = ''] = WEB.exec(link) ?? [];
  return address.slice(address.lastIndexOf('@') + 1).replace(/:\d*$/, '').toLowerCase().replace(/^www\./, '');
}
