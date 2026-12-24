import { correctionOf, draftErrors, draftOf, EMPTY_DRAFT, hasErrors, parseCoordinates, refugeOfDraft } from '../../../features/proposals/refugeDraft';
import { changesOf, summaryOf } from '../../../features/proposals/proposalView';
import { checkGroupLink, formatRange, groupAppOf, lengthOf, materialsOf, peopleOf } from '../../../features/renovations/renovationView';
import { t } from '../../testHelpers/realCatalan';
import type { Location, RefugeProposal, Renovation } from '../../../models';

const refuge = { id: 'a', name: 'Armeña', coord: { lat: 42.51578, long: 0.35481 }, altitude: 1855, places: 20, type: 'orri', condition: 2, region: 'Osca', departement: 'Plan', description: 'Bona', links: ['https://a.cat'], info_comp: { eau: 1, bois: 0, manque_un_mur: 0 } } as unknown as Location;

describe('Proposar i corregir un refugi', () => {
  it('sense tocar res no hi ha cap correcció', () => expect(correctionOf(draftOf(refuge), draftOf(refuge))).toEqual({}));
  it('només s\'envia el que ha canviat, i un camp buidat s\'envia com a null', () => {
    const before = draftOf(refuge);
    expect(correctionOf(before, { ...before, places: '18', description: ' ' })).toEqual({ places: 18, description: null });
    expect(correctionOf(before, { ...before, amenities: ['eau', 'bois'] }).info_comp).toMatchObject({ eau: 1, bois: 1, latrines: 0, manque_un_mur: 0 });
  });
  it('demana el nom i coordenades amb prou decimals', () => {
    const errors = draftErrors({ ...EMPTY_DRAFT, latitude: '42.5', longitude: '0.35481', altitude: 'alt', links: 'a.cat' }, t as any);
    expect(Object.keys(errors).sort()).toEqual(['altitude', 'latitude', 'links', 'name']);
    expect(hasErrors(errors, ['places'])).toBe(false);
    expect(parseCoordinates({ latitude: '42.515', longitude: '-0.354' })).toEqual({ lat: 42.515, long: -0.354 });
    expect(parseCoordinates({ latitude: '95.515', longitude: '0.354' })).toBeNull();
  });
  it('els camps buits no s\'envien com a zero', () => {
    expect(refugeOfDraft({ ...EMPTY_DRAFT, name: ' Nova ', latitude: '42.515', longitude: '0.354' })).toMatchObject({ name: 'Nova', altitude: undefined, places: undefined, links: [] });
  });
});

describe('Una proposta explicada', () => {
  const proposal = (payload: object, action = 'update') => ({ id: 'p', action, status: 'pending', payload, refuge_snapshot: refuge }) as unknown as RefugeProposal;
  it('diu què canvia, abans i després', () => {
    expect(changesOf(proposal({ places: 18 }), 'ca', t as any)).toEqual([expect.objectContaining({ key: 'places', before: '20', after: '18' })]);
  });
  it('dels equipaments només ensenya els que canvien', () => {
    expect(changesOf(proposal({ info_comp: { eau: 1, bois: 1 } }), 'ca', t as any)).toEqual([expect.objectContaining({ key: 'bois', toggle: 'added' })]);
  });
  it('la resumeix en una línia', () => {
    const text = summaryOf(proposal({ places: 18, info_comp: { eau: 1, latrines: 1 } }), 'ca', t as any);
    expect(text).toContain('20');
    expect(text).toContain('18');
    expect(text.toLowerCase()).toContain('latrines');
  });
});

describe('Reformes', () => {
  const item = (extra: Partial<Renovation>) => ({ creator_uid: 'pau', ini_date: '2027-01-23', fin_date: '2027-01-24', ...extra }) as Renovation;
  it('qui organitza compta, i una sola vegada', () => {
    expect(peopleOf(item({ participants_uids: ['pau', 'marta'] }))).toEqual(['pau', 'marta']);
    expect(lengthOf(item({}))).toBe(2);
    expect(materialsOf(item({ materials_needed: 'Fusta\n\n Claus ' }))).toEqual(['Fusta', 'Claus']);
  });
  it('escriu les dates com es diuen', () => {
    expect(formatRange('2027-01-23', '2027-01-24', 'ca', t as any)).toBe('Dissabte 23 i diumenge 24 de gener');
    expect(formatRange('2027-05-01', '2027-05-03', 'ca', t as any)).toBe('Del 1 al 3 de maig');
  });
  it.each([
    ['', { problem: 'required' }], ['hola', { problem: 'invalid' }], ['https://wa.me/34600', { problem: 'noCode' }], ['https://t.me/', { problem: 'noCode' }],
    ['chat.whatsapp.com/AbCdEfGhIjKl', { link: 'https://chat.whatsapp.com/AbCdEfGhIjKl' }], ['https://signal.group/#abc', { link: 'https://signal.group/#abc' }],
  ])('enllaç del grup «%s»', (text, result) => expect(checkGroupLink(text)).toEqual(result));
  it('reconeix l\'aplicació', () => expect(['https://chat.whatsapp.com/a', 'https://t.me/a', 'https://x.cat'].map(groupAppOf)).toEqual(['WhatsApp', 'Telegram', null]));
});
