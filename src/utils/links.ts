const WEB = /^https?:\/\/([^/?#\\\s]+)/i;

export const isWebLink = (link: unknown): link is string => typeof link === 'string' && WEB.test(link);

export function siteOf(link: string): string {
  const [, address = ''] = WEB.exec(link) ?? [];
  return address.slice(address.lastIndexOf('@') + 1).replace(/:\d*$/, '').toLowerCase().replace(/^www\./, '');
}
