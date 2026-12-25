import { pathId, pathSegment } from '../../../services/apiPath';
import { isSafeId } from '../../../utils/ids';
import { isWebLink, siteOf } from '../../../utils/links';

const TRICKS = ['x/approve', '../users/me', 'x?role=admin', 'x#a', 'x%2Fapprove', 'a b', '.', '..', '', 'a'.repeat(129)];

describe('Ids dins d\'una adreça', () => {
  it('els del servidor i els de Firebase passen tal com són', () => {
    for (const id of ['aula', 'test-uid-123', 'Zk3_8dQ', 'a'.repeat(128)]) {
      expect(isSafeId(id)).toBe(true);
      expect(pathId(id)).toBe(id);
    }
  });
  it.each(TRICKS)('%j no pot canviar on va la petició', (id) => {
    expect(isSafeId(id)).toBe(false);
    expect(() => pathId(id)).toThrow(expect.objectContaining({ code: 'invalid_id', status: 400 }));
  });
  it('cap id que no sigui text', () => {
    for (const id of [undefined, null, {}, ['a']]) expect(isSafeId(id)).toBe(false);
  });
  it('la clau d\'un fitxer es codifica sencera', () => {
    expect(pathSegment('refuges/a/b?c')).toBe('refuges%2Fa%2Fb%3Fc');
    for (const text of ['', '.', '..']) expect(() => pathSegment(text)).toThrow();
  });
});

describe('On porta un enllaç', () => {
  it.each([
    ['https://www.example.org/a?b', 'example.org'],
    ['https://chat.whatsapp.com@dolent.example/x', 'dolent.example'],
    ['https://a@b@dolent.example', 'dolent.example'],
    ['https://dolent.example:8443/chat.whatsapp.com', 'dolent.example'],
    ['https://dolent.example\\@t.me/', 'dolent.example'],
    ['HTTPS://T.ME/grup', 't.me'],
  ])('%s → %s', (link, site) => expect(siteOf(link)).toBe(site));
  it('només s\'obren pàgines web', () => {
    expect(isWebLink('https://a.example')).toBe(true);
    for (const link of ['javascript:alert(1)', 'intent://x', 'file:///x', 'https://', '', null, undefined]) expect(isWebLink(link)).toBe(false);
  });
});
