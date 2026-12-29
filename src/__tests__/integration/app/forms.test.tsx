import React, { useState } from 'react';
import { forgetRefugeDraft, savedRefugeDraft } from '../../../features/proposals/savedDraft';
import { mockNavigation, mockPreventRemove, renderScreen, renderWithClock } from '../../testHelpers/renderScreen';
import { t } from '../../testHelpers/realCatalan';
import { gone, isolateTests, press, seeText, type, wait, WAIT } from '../../testHelpers/actions';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { Linking } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { DeleteRefugeScreen, EditRefugeScreen, ManageProposalsScreen, MyProposalsScreen, ProposalScreen, RefugeFormScreen, RejectProposalScreen } from '../../../features/proposals';
import { ExperienceFormScreen } from '../../../features/refuge';
import { EditProfileScreen } from '../../../features/profile';
import { RenovationFormScreen, RenovationScreen, RenovationsScreen } from '../../../features/renovations';
import { Button } from '../../../design-system';
import { SUBMIT_TIMEOUT_MS } from '../../../design-system/tokens';
import { READ_MS } from '../../../features/shared/useTwoTaps';
import { UNDO_MS } from '../../../features/shared/useUndoableRemoval';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as outbox from '../../../features/shared/outbox';
import { EMPTY_DRAFT } from '../../../features/proposals/refugeDraft';
import { experienceRepository, locationRepository, proposalRepository, refugeRepository, renovationRepository, userRepository } from '../../../repositories';
import type { Renovation } from '../../../models';
import { serverStatus } from '../../../services/serverStatus';
import type { RefugeProposal } from '../../../models';

isolateTests();
const CheckOverList = () => {
  const [visit, setVisit] = useState(0);
  return <><MyProposalsScreen /><ProposalScreen key={visit} /><Button testID="reopen" label="Tornar-hi" onPress={() => setVisit(visit + 1)} /></>;
};
const SEEN = 'Hi vam ser dissabte i ho vam comprovar amb calma tots quatre junts.';

describe('Proposar un refugi', () => {
  const place = async (latitude: string, longitude: string) => {
    await type('latitude', latitude);
    await type('longitude', longitude);
    await act(async () => { fireEvent(screen.getByTestId('longitude'), 'blur'); });
  };

  it('sense coordenades bones no passa del primer pas', async () => {
    await renderScreen(RefugeFormScreen);
    await place('', '');
    await press('place-here');
    expect(await seeText(t('newRefuge.coordError'))).toBeTruthy();
  });

  it('si n\'hi ha un a tocar, pregunta si és el mateix i en deixa corregir la fitxa', async () => {
    await renderScreen(RefugeFormScreen);
    await place('42,5241', '0,3471');
    await press('near-same');
    expect(mockNavigation.replace).toHaveBeenCalledWith('EditRefuge', { id: 'armena' });
  });

  it('la targeta del refugi proper obre la seva fitxa sense deixar el formulari', async () => {
    await renderScreen(RefugeFormScreen);
    await place('42,5241', '0,3471');
    await press('refuge-armena');
    expect(mockNavigation.navigate).toHaveBeenCalledWith('Refuge', { id: 'armena' });
    expect(mockNavigation.replace).not.toHaveBeenCalled();
    expect(screen.getByTestId('latitude').props.value).toBe('42.5241');
    expect(screen.getByTestId('near-same')).toBeTruthy();
  });

  it('dir que és un altre deixa al mapa: pel mateix no torna a preguntar, per un altre sí', async () => {
    await renderScreen(RefugeFormScreen);
    await place('42.5241', '0.3471');
    await waitFor(() => expect(screen.getByTestId('refuge-armena')).toBeTruthy(), WAIT);
    expect(screen.queryByTestId('place-here')).toBeNull();
    await press('near-other');
    expect(screen.queryByTestId('refuge-region')).toBeNull();
    expect(screen.getByTestId('place-here')).toBeTruthy();
    await place('42.5245', '0.3471');
    expect(screen.queryByTestId('near-other')).toBeNull();
    await place('42.5705', '0.3109');
    expect(screen.getByTestId('refuge-neis')).toBeTruthy();
    await press('near-other');
    await press('place-here');
    await waitFor(() => expect(screen.getByTestId('refuge-region')).toBeTruthy(), WAIT);
  });

  it('si no es pot saber on soc, ho diu', async () => {
    jest.spyOn(locationRepository, 'getCurrent').mockResolvedValue(null);
    jest.spyOn(locationRepository, 'getLastKnown').mockResolvedValue(null);
    await renderScreen(RefugeFormScreen);
    await press('pick-locate');
    expect(await seeText(t('explore.locateDenied'))).toBeTruthy();
  });

  it('els cinc passos, amb el que és obligatori i el que s\'omple sol, fins a enviar-lo', async () => {
    const propose = jest.spyOn(proposalRepository, 'proposeCreate');
    await renderScreen(RefugeFormScreen);
    await place('42.51578', '0.35481');
    await press('place-here');
    await waitFor(() => expect(screen.getByTestId('refuge-region').props.value).toBe('Seira'), WAIT);
    await press('refuge-next');
    expect(screen.getByTestId('refuge-name')).toBeTruthy();
    await type('refuge-name', 'Cabana de prova');
    await press('stepper-plus'); await press('stepper-plus'); await press('stepper-plus');
    await press('refuge-next');
    const checked = (id: string) => screen.getByTestId(id).props.accessibilityState.checked;
    expect([checked('kind-open'), checked('condition-2')]).toEqual([true, false]);
    await press('condition-2');
    expect(checked('condition-2')).toBe(true);
    await press('condition-2');
    expect(checked('condition-2')).toBe(false);
    await press('kind-orri');
    await press('condition-2');
    await press('refuge-next');
    await press('amenity-eau');
    await press('amenity-bois');
    await press('amenity-bois');
    await press('broken-wall');
    const [, onBack] = mockPreventRemove.mock.calls.filter(([active]) => active).at(-1)!;
    await act(async () => { onBack({ data: { action: {} } }); });
    expect(await screen.findByTestId('kind-orri', {}, WAIT)).toBeTruthy();
    await press('refuge-next');
    await press('refuge-next');
    await press('summary-data');
    expect(await screen.findByTestId('refuge-name', {}, WAIT)).toBeTruthy();
    await press('refuge-next'); await press('refuge-next'); await press('refuge-next');
    await type('refuge-links', 'no és un enllaç');
    await press('refuge-submit');
    expect(propose).not.toHaveBeenCalled();
    await type('refuge-links', 'https://exemple.cat/cabana');
    await type('refuge-comment', 'Hi vam dormir.');
    propose.mockRejectedValueOnce(Object.assign(new Error('x'), { code: 'possible_duplicates', status: 409, duplicates: [{ id: 'neis', name: 'Refugio de los Neis', distance_m: 180.4 }] }));
    await press('refuge-submit');
    await press('duplicate-neis');
    expect(mockNavigation.navigate).toHaveBeenCalledWith('Refuge', { id: 'neis' });
    propose.mockRejectedValueOnce(Object.assign(new Error('x'), { code: 'user_blocked', status: 403 }));
    await press('refuge-submit');
    expect(await seeText(t('contentErrors.userBlocked'))).toBeTruthy();
    await press('refuge-submit');
    await waitFor(() => expect(mockNavigation.popTo).toHaveBeenCalledWith('MyProposals'), WAIT);
    expect(propose).toHaveBeenLastCalledWith(expect.objectContaining({ name: 'Cabana de prova', places: 2, condition: 2, region: 'Seira', links: ['https://exemple.cat/cabana'], info_comp: expect.objectContaining({ eau: 1, bois: 0, manque_un_mur: 1 }) }), 'Hi vam dormir.', false);
  });
});

describe('Refugi nou sense cobertura', () => {
  const form = { draft: { ...EMPTY_DRAFT, name: 'Cabana sense cobertura', latitude: '42.61012', longitude: '1.51034' }, comment: '', approximate: false, approximateAltitude: false, dismissedIds: [] };
  const queue = (name = form.draft.name, unsuggested = false) => outbox.enqueue({ kind: 'refuge', payload: { name } as any, form: { ...form, unsuggested, draft: { ...form.draft, name } } });
  beforeEach(() => AsyncStorage.removeItem('@refugis_outbox'));

  it('es desa al telèfon, no s\'envia i surt a les propostes', async () => {
    const propose = jest.spyOn(proposalRepository, 'proposeCreate');
    await queue();
    const [{ id }] = await outbox.unsent();
    jest.spyOn(serverStatus, 'isUnreachable').mockResolvedValue(true);
    await renderScreen(RefugeFormScreen, { step: '5', queued: id });
    await press('refuge-submit');
    expect(await seeText(t('state.queued'))).toBeTruthy();
    await waitFor(() => expect(mockNavigation.popTo).toHaveBeenCalledWith('MyProposals'), WAIT);
    expect(propose).not.toHaveBeenCalled();
    const left = await outbox.unsent();
    expect(left).toHaveLength(1);
    expect(left[0]).toMatchObject({ failed: false, job: { form: { draft: { name: 'Cabana sense cobertura' } } } });
  });

  it('sense connexió, demana al servidor que ompli el que falta en enviar-lo', async () => {
    const propose = jest.spyOn(proposalRepository, 'proposeCreate');
    jest.mocked(NetInfo.addEventListener).mockImplementation((listener) => { listener({ isConnected: false } as any); return () => undefined; });
    jest.mocked(NetInfo.fetch).mockResolvedValue({ isConnected: false } as any);
    await queue('Cabana incompleta');
    const [{ id }] = await outbox.unsent();
    await renderScreen(RefugeFormScreen, { step: '5', queued: id });
    await press('refuge-submit');
    expect(await seeText(t('state.queued'))).toBeTruthy();
    expect(propose).not.toHaveBeenCalled();
    jest.mocked(NetInfo.fetch).mockResolvedValue({ isConnected: true } as any);
    await outbox.flush({ invalidateQueries: jest.fn() } as any);
    expect(propose).toHaveBeenCalledWith(expect.objectContaining({ name: 'Cabana incompleta' }), undefined, true);
  });

  it('si l\'altitud no es va poder saber en marcar el punt, també ho demana', async () => {
    const propose = jest.spyOn(proposalRepository, 'proposeCreate');
    await queue('Cabana sense altitud', true);
    const [{ id }] = await outbox.unsent();
    await renderScreen(RefugeFormScreen, { step: '5', queued: id });
    await press('refuge-submit');
    await waitFor(() => expect(propose).toHaveBeenCalledWith(expect.anything(), undefined, true), WAIT);
  });

  it('a les propostes es veu el que espera, i es pot descartar i recuperar', async () => {
    await queue();
    await renderScreen(MyProposalsScreen);
    expect(await seeText('Cabana sense cobertura')).toBeTruthy();
    expect(screen.getByText(t('unsent.waiting'))).toBeTruthy();
    const [{ id }] = await outbox.unsent();
    expect(screen.queryByTestId(`unsent-review-${id}`)).toBeNull();
    await press(`unsent-discard-${id}`);
    await waitFor(() => expect(screen.queryByText('Cabana sense cobertura')).toBeNull(), WAIT);
    await act(async () => { fireEvent.press(screen.getByText(t('ds.undo'))); });
    expect(await seeText('Cabana sense cobertura')).toBeTruthy();
  });

  it('el que no s\'ha pogut enviar es revisa, i un cop enviat ja no espera', async () => {
    const propose = jest.spyOn(proposalRepository, 'proposeCreate').mockRejectedValueOnce(Object.assign(new Error('x'), { status: 409 }));
    await queue();
    await outbox.flush({ invalidateQueries: jest.fn() } as any);
    const [{ id, failed }] = await outbox.unsent();
    expect(failed).toBe(true);
    const { unmount } = await renderScreen(MyProposalsScreen);
    await screen.findByTestId(`unsent-review-${id}`, {}, WAIT);
    await press(`unsent-review-${id}`);
    expect(mockNavigation.navigate).toHaveBeenCalledWith('RefugeForm', { step: '5', queued: id });
    await unmount();
    await renderScreen(RefugeFormScreen, { step: '5', queued: id });
    await press('refuge-submit');
    await waitFor(() => expect(mockNavigation.popTo).toHaveBeenCalledWith('MyProposals'), WAIT);
    expect(propose).toHaveBeenLastCalledWith(expect.objectContaining({ name: 'Cabana sense cobertura' }), undefined, false);
    expect(await outbox.unsent()).toEqual([]);
  });
});

describe('Suggerir l\'altitud d\'un refugi nou amb mala connexió', () => {
  const place = async (latitude: string, longitude: string) => {
    await type('latitude', latitude);
    await type('longitude', longitude);
    await press('place-here');
    await screen.findByTestId('refuge-altitude', {}, WAIT);
  };
  const lookups = () => {
    const answers: ((metres: number | null) => Promise<void>)[] = [];
    jest.spyOn(refugeRepository, 'getElevation').mockImplementation(() => new Promise((resolve) => { answers.push((metres) => act(async () => { resolve(metres); })); }));
    return answers;
  };
  const submit = async () => {
    await type('refuge-name', 'Cabana amb mala connexió');
    await press('refuge-next'); await press('refuge-next'); await press('refuge-next');
    await press('refuge-submit');
    await waitFor(() => expect(mockNavigation.popTo).toHaveBeenCalledWith('MyProposals'), WAIT);
  };
  const altitude = () => screen.getByTestId('refuge-altitude').props.value;
  beforeEach(() => forgetRefugeDraft());
  afterEach(() => forgetRefugeDraft());

  it('moure el punt treu l\'altitud de l\'anterior, i si la nova no se sap, la demana al servidor', async () => {
    const propose = jest.spyOn(proposalRepository, 'proposeCreate');
    const answers = lookups();
    await renderScreen(RefugeFormScreen);
    await place('30.11111', '10.11111');
    await answers[0](2500);
    expect(altitude()).toBe('2500');
    await press('refuge-back');
    await place('30.22222', '10.22222');
    await answers[1](null);
    expect(altitude()).toBe('');
    await submit();
    expect(propose).toHaveBeenCalledWith(expect.objectContaining({ coord: { lat: 30.22222, long: 10.22222 }, altitude: undefined }), undefined, true);
  });

  it('l\'altitud escrita a mà es queda encara que es mogui el punt', async () => {
    const answers = lookups();
    await renderScreen(RefugeFormScreen);
    await place('30.11111', '10.11111');
    await answers[0](2500);
    await type('refuge-altitude', '2480');
    await press('refuge-back');
    await place('30.22222', '10.22222');
    expect(altitude()).toBe('2480');
    expect(answers).toHaveLength(1);
  });

  it('enviat abans de saber l\'altitud, la demana al servidor, i la resposta tardana no recupera l\'esborrany', async () => {
    const propose = jest.spyOn(proposalRepository, 'proposeCreate');
    const answers = lookups();
    const { unmount } = await renderScreen(RefugeFormScreen);
    await place('30.11111', '10.11111');
    await submit();
    expect(propose).toHaveBeenCalledWith(expect.anything(), undefined, true);
    await answers[0](900);
    expect(savedRefugeDraft().draft).toEqual(EMPTY_DRAFT);
    await unmount();
  });

  it('una resposta que arriba amb el formulari tancat no toca cap esborrany', async () => {
    const answers = lookups();
    const { unmount } = await renderScreen(RefugeFormScreen);
    await place('30.11111', '10.11111');
    await unmount();
    forgetRefugeDraft();
    await answers[0](900);
    expect(savedRefugeDraft().draft).toEqual(EMPTY_DRAFT);
  });

  it('la fallada tardana d\'un punt no compta si el nou sí que té altitud', async () => {
    const propose = jest.spyOn(proposalRepository, 'proposeCreate');
    const answers = lookups();
    await renderScreen(RefugeFormScreen);
    await place('30.11111', '10.11111');
    await press('refuge-back');
    await place('30.22222', '10.22222');
    await answers[1](700);
    await answers[0](null);
    expect(altitude()).toBe('700');
    await submit();
    expect(propose).toHaveBeenCalledWith(expect.objectContaining({ altitude: 700 }), undefined, false);
  });

  it('reobrir-lo des de la cua envia el mateix que la primera vegada', async () => {
    const propose = jest.spyOn(proposalRepository, 'proposeCreate');
    await AsyncStorage.removeItem('@refugis_outbox');
    const listening = jest.mocked(NetInfo.addEventListener).mockImplementation((listener) => { listener({ isConnected: false } as any); return () => undefined; });
    jest.mocked(NetInfo.fetch).mockResolvedValue({ isConnected: false } as any);
    const answers = lookups();
    const first = await renderScreen(RefugeFormScreen);
    await place('30.11111', '10.11111');
    await answers[0](900);
    await submit();
    await first.unmount();
    listening.mockImplementation(() => () => undefined);
    jest.mocked(NetInfo.fetch).mockResolvedValue({ isConnected: true } as any);
    const [{ id, job }] = await outbox.unsent();
    await renderScreen(RefugeFormScreen, { step: '5', queued: id });
    await press('refuge-submit');
    await waitFor(() => expect(propose).toHaveBeenCalled(), WAIT);
    expect(propose).toHaveBeenCalledWith((job as any).payload, undefined, (job as any).completeMissing);
    expect((job as any).completeMissing).toBe(true);
  });
});

describe('Revisar un refugi proposat sense connexió', () => {
  const failing = (code: string, status: number) => jest.spyOn(proposalRepository, 'confirm').mockRejectedValueOnce(Object.assign(new Error('x'), { code, status }));

  it('surt la primera a les meves propostes, encara que sigui la més antiga', async () => {
    const mine = await proposalRepository.listMine();
    jest.spyOn(proposalRepository, 'listMine').mockResolvedValue(mine.filter(({ id, status }) => id === 'p8' || status !== 'to_check').map((item) => (item.id === 'p8' ? { ...item, created_at: '2020-01-01T00:00:00Z' } : item)));
    await renderScreen(MyProposalsScreen);
    expect(await seeText('Cabana del Clot')).toBeTruthy();
    expect(screen.getAllByTestId(/^proposal-/)[0].props.testID).toBe('proposal-p8');
    expect(screen.getAllByText(t('proposal.status.to_check')).length).toBeGreaterThan(0);
  });

  it('un administrador que la obre per moderar encara no la troba', async () => {
    await renderScreen(ProposalScreen, { id: 'p8', review: true });
    await screen.findByTestId('missing-proposal', {}, WAIT);
    expect(screen.queryByTestId('confirm-proposal')).toBeNull();
    expect(screen.queryByTestId('approve-proposal')).toBeNull();
  });

  it('una altitud que no és un número no s\'envia', async () => {
    const confirm = jest.spyOn(proposalRepository, 'confirm');
    await renderScreen(ProposalScreen, { id: 'p8' });
    await type('refuge-altitude', '19x');
    await press('confirm-proposal');
    expect(await seeText(t('newRefuge.altitudeError'))).toBeTruthy();
    expect(confirm).not.toHaveBeenCalled();
  });

  it('si ja s\'havia acceptat des d\'un altre lloc, ho diu; si falla la xarxa, no perd el que s\'ha escrit', async () => {
    await renderScreen(ProposalScreen, { id: 'p8' });
    await type('refuge-region', 'Benasc');
    failing('network', 0);
    await press('confirm-proposal');
    await waitFor(() => expect(screen.getByTestId('confirm-proposal')).toBeEnabled(), WAIT);
    expect(screen.getByTestId('refuge-region').props.value).toBe('Benasc');
    failing('proposal_already_confirmed', 409);
    await press('confirm-proposal');
    expect(await seeText(t('propose.check.done'))).toBeTruthy();
    expect(mockNavigation.popTo).not.toHaveBeenCalled();
  });

  it('si s\'obre un altre avís, el que s\'ha escrit no passa a l\'altra proposta', async () => {
    const [clot] = (await proposalRepository.listMine()).filter(({ id }) => id === 'p8');
    jest.spyOn(proposalRepository, 'listMine').mockResolvedValue([clot, { ...clot, id: 'p9', payload: { ...clot.payload, name: 'Una altra', region: 'Boí' } as any }]);
    const params = { id: 'p8' };
    let refresh = () => {};
    const Host = () => {
      const [, count] = useState(0);
      refresh = () => count((n) => n + 1);
      return <ProposalScreen />;
    };
    await renderScreen(Host, params);
    await type('refuge-region', 'Benasc');
    params.id = 'p9';
    await act(async () => refresh());
    expect((await screen.findByTestId('refuge-region', {}, WAIT)).props.value).toBe('Boí');
  });

  it('es poden canviar tots els camps, i només s\'envia el que canvia', async () => {
    const confirm = jest.spyOn(proposalRepository, 'confirm').mockResolvedValue({ id: 'p8-ok' } as any);
    await renderScreen(ProposalScreen, { id: 'p8', latitude: '42.53000', longitude: '0.35000' });
    expect((await screen.findByTestId('correct-latitude-input', {}, WAIT)).props.value).toBe('42.53000');
    expect(await seeText(t('propose.check.moved'))).toBeTruthy();
    await press('correct-coord-map');
    expect(mockNavigation.navigate).toHaveBeenCalledWith('ProposalPoint', { id: 'p8', latitude: '42.53000', longitude: '0.35000' });
    await press('correct-name');
    await type('correct-name-input', 'Cabana Vella');
    await press('correct-type');
    await press('kind-emergency');
    await press('correct-condition');
    await press('condition-2');
    await press('correct-places');
    await press('stepper-minus');
    await press('correct-amenities');
    await press('amenity-eau');
    await press('correct-description');
    await type('correct-description-input', 'Al costat del riu');
    await press('correct-links');
    await type('correct-links-input', 'https://exemple.cat');
    await type('check-comment', '');
    await press('confirm-proposal');
    await waitFor(() => expect(mockNavigation.popTo).toHaveBeenCalledWith('MyProposals'), WAIT);
    expect(confirm).toHaveBeenCalledWith('p8', {
      comment: null,
      payload: {
        name: 'Cabana Vella', coord: { lat: 42.53, long: 0.35 }, type: expect.any(String), condition: 2, places: 3, description: 'Al costat del riu', links: ['https://exemple.cat'],
        info_comp: expect.objectContaining({ bois: 1, eau: 1, latrines: 0 }),
      },
    });
  });

  it('un error en un camp plegat l\'obre; un canvi es pot desfer', async () => {
    const confirm = jest.spyOn(proposalRepository, 'confirm').mockResolvedValue({ id: 'p8-ok' } as any);
    await renderScreen(ProposalScreen, { id: 'p8' });
    await press('correct-name');
    await type('correct-name-input', '');
    await press('correct-name');
    await press('confirm-proposal');
    expect(await seeText(t('newRefuge.nameRequired'))).toBeTruthy();
    expect(confirm).not.toHaveBeenCalled();
    await press('correct-name-restore');
    await press('confirm-proposal');
    await waitFor(() => expect(confirm).toHaveBeenCalledWith('p8', { payload: {} }), WAIT);
  });

  it('si amb el canvi coincideix amb un refugi que ja hi és, l\'ensenya i no l\'envia', async () => {
    jest.spyOn(proposalRepository, 'confirm').mockRejectedValueOnce(Object.assign(new Error('x'), { code: 'possible_duplicates', status: 409, duplicates: [{ id: 'armena', name: 'Armeña', distance_m: 40 }] }));
    await renderScreen(ProposalScreen, { id: 'p8' });
    await press('confirm-proposal');
    await press('duplicate-armena');
    expect(mockNavigation.navigate).toHaveBeenCalledWith('Refuge', { id: 'armena' });
    expect(mockNavigation.popTo).not.toHaveBeenCalled();
  });

  it('un punt amb pocs decimals no impedeix acceptar-la', async () => {
    const mine = await proposalRepository.listMine();
    jest.spyOn(proposalRepository, 'listMine').mockResolvedValue(mine.map((item) => (item.id === 'p8' ? { ...item, payload: { ...item.payload, coord: { lat: 42.5, long: 1 } } as any } : item)));
    const confirm = jest.spyOn(proposalRepository, 'confirm').mockResolvedValue({ id: 'p8-ok' } as any);
    await renderScreen(ProposalScreen, { id: 'p8' });
    await press('confirm-proposal');
    await waitFor(() => expect(confirm).toHaveBeenCalledWith('p8', { payload: {} }), WAIT);
  });

  it('els camps que faltaven surten marcats fins que es canvien, i els altres no', async () => {
    const mine = await proposalRepository.listMine();
    jest.spyOn(proposalRepository, 'listMine').mockResolvedValue(mine.map((item) => (item.id === 'p8' ? { ...item, fields_to_check: ['region', 'altitude'] } : item)));
    await renderScreen(ProposalScreen, { id: 'p8' });
    expect(await screen.findByTestId('refuge-region-check', {}, WAIT)).toBeTruthy();
    expect(screen.getByTestId('refuge-altitude-check')).toBeTruthy();
    expect(screen.queryByTestId('refuge-departement-check')).toBeNull();
    await type('refuge-region', 'Benasc');
    expect(screen.getByTestId('refuge-region-done')).toBeTruthy();
    expect(screen.getByText(t('editRefugePage.before', { value: 'Seira' }))).toBeTruthy();
    await press('refuge-region-restore');
    expect(screen.getByTestId('refuge-region').props.value).toBe('Seira');
    expect(screen.getByTestId('refuge-region-check')).toBeTruthy();
    expect(screen.queryByTestId('refuge-region-restore')).toBeNull();
    await press('correct-coord');
    await type('correct-latitude-input', '42.53000');
    expect(screen.getByTestId('refuge-departement-check')).toBeTruthy();
  });

  it('es cancel·la amb un sol toc, surt de la llista i no s\'envia fins que ja no es pot desfer', async () => {
    const cancel = jest.spyOn(proposalRepository, 'cancel').mockResolvedValue(undefined);
    await renderScreen(CheckOverList, { id: 'p8' });
    await screen.findByTestId('proposal-p8', {}, WAIT);
    await screen.findByTestId('cancel-proposal', {}, WAIT);
    jest.useFakeTimers();
    await act(async () => { fireEvent.press(screen.getByTestId('cancel-proposal')); });
    expect(mockNavigation.popTo).toHaveBeenCalledWith('MyProposals');
    expect(screen.queryByTestId('proposal-p8')).toBeNull();
    expect(screen.getByText(t('propose.withdraw.pending.done'))).toBeTruthy();
    expect(cancel).not.toHaveBeenCalled();
    await wait(UNDO_MS + 100);
    expect(cancel).toHaveBeenCalledWith('p8');
  });

  it('«Desfer» la recupera sencera, amb el que s\'hi havia escrit', async () => {
    const cancel = jest.spyOn(proposalRepository, 'cancel').mockResolvedValue(undefined);
    await renderScreen(CheckOverList, { id: 'p8' });
    await type('refuge-region', 'Benasc');
    await type('check-comment', 'Hi he tornat');
    await screen.findByTestId('proposal-p8', {}, WAIT);
    jest.useFakeTimers();
    await act(async () => { fireEvent.press(screen.getByTestId('cancel-proposal')); });
    await act(async () => { fireEvent.press(screen.getByTestId('snackbar-action')); });
    expect(screen.getByTestId('proposal-p8')).toBeTruthy();
    await wait(UNDO_MS * 2);
    expect(cancel).not.toHaveBeenCalled();
    jest.useRealTimers();
    await press('reopen');
    expect((await screen.findByTestId('refuge-region', {}, WAIT)).props.value).toBe('Benasc');
    expect(screen.getByTestId('check-comment').props.value).toBe('Hi he tornat');
  });

  it('si s\'envia abans que s\'acabi de cancel·lar, no es cancel·la', async () => {
    const cancel = jest.spyOn(proposalRepository, 'cancel').mockResolvedValue(undefined);
    const confirm = jest.spyOn(proposalRepository, 'confirm').mockResolvedValue({ id: 'p8-ok' } as any);
    await renderScreen(CheckOverList, { id: 'p8' });
    await screen.findByTestId('cancel-proposal', {}, WAIT);
    jest.useFakeTimers();
    await act(async () => { fireEvent.press(screen.getByTestId('cancel-proposal')); });
    await act(async () => { fireEvent.press(screen.getByTestId('confirm-proposal')); });
    await wait(UNDO_MS * 2);
    expect(confirm).toHaveBeenCalled();
    expect(cancel).not.toHaveBeenCalled();
  });

  it('s\'accepta amb el que ha omplert el servidor i el que es corregeix, i després ja no es pot tocar', async () => {
    const confirm = jest.spyOn(proposalRepository, 'confirm');
    const first = await renderScreen(ProposalScreen, { id: 'p8' });
    expect((await screen.findByTestId('refuge-altitude', {}, WAIT)).props.value).toBe('1912');
    await type('refuge-region', ' Benasc ');
    await type('refuge-altitude', '');
    await press('confirm-proposal');
    await waitFor(() => expect(mockNavigation.popTo).toHaveBeenCalledWith('MyProposals'), WAIT);
    expect(confirm).toHaveBeenCalledWith('p8', { payload: { region: 'Benasc', altitude: null } });
    expect(await seeText(t('propose.check.accepted'))).toBeTruthy();
    await first.unmount();
    await renderScreen(ProposalScreen, { id: 'p8' });
    expect(await seeText('Benasc')).toBeTruthy();
    expect(screen.queryByTestId('confirm-proposal')).toBeNull();
    expect(screen.queryByTestId('refuge-region')).toBeNull();
  });
});

describe('Corregir un refugi', () => {
  it('no envia res sense cap canvi ni sense explicar com se sap', async () => {
    const propose = jest.spyOn(proposalRepository, 'proposeUpdate');
    await renderScreen(EditRefugeScreen, { id: 'armena' });
    await press('correct-submit');
    expect(await seeText(t('editRefugePage.nothing'))).toBeTruthy();
    expect(screen.getByText(t('editRefugePage.seenShort', { count: 50 }))).toBeTruthy();
    expect(propose).not.toHaveBeenCalled();
  });

  it('envia només el que ha canviat, i un canvi es pot desfer', async () => {
    const propose = jest.spyOn(proposalRepository, 'proposeUpdate');
    await renderScreen(EditRefugeScreen, { id: 'armena' });
    await press('correct-name');
    await type('correct-name-input', 'Un altre nom');
    await press('correct-name-restore');
    await press('correct-places');
    await press('stepper-minus');
    await press('correct-amenities');
    await press('amenity-latrines');
    await press('correct-altitude');
    await type('correct-altitude-input', '1870');
    await press('correct-type');
    await press('kind-emergency');
    await press('correct-place');
    await type('correct-departement-input', 'Osca');
    await type('correct-comment', SEEN);
    await press('correct-submit');
    await waitFor(() => expect(mockNavigation.replace).toHaveBeenCalledWith('Proposal', { id: expect.any(String) }), WAIT);
    const [id, payload, comment] = propose.mock.calls[0];
    expect([id, comment]).toEqual(['armena', SEEN]);
    expect(payload).toMatchObject({ places: 19, altitude: 1870, departement: 'Osca' });
    expect(payload).not.toHaveProperty('name');
  });

  it('el mapa s\'obre on és ara, i el punt triat s\'envia com a canvi', async () => {
    const propose = jest.spyOn(proposalRepository, 'proposeUpdate');
    await renderScreen(EditRefugeScreen, { id: 'armena', latitude: '42.53000', longitude: '0.35000' });
    expect((await screen.findByTestId('correct-latitude-input', {}, WAIT)).props.value).toBe('42.53000');
    await press('correct-coord-map');
    expect(mockNavigation.navigate).toHaveBeenCalledWith('RefugePoint', { id: 'armena', latitude: '42.53000', longitude: '0.35000' });
    await type('correct-comment', SEEN);
    await press('correct-submit');
    await waitFor(() => expect(propose).toHaveBeenCalledWith('armena', { coord: { lat: 42.53, long: 0.35 } }, SEEN), WAIT);
  });

  it('un valor impossible obre el camp i diu què hi falla', async () => {
    await renderScreen(EditRefugeScreen, { id: 'aula' });
    await press('correct-coord');
    await type('correct-latitude-input', '99');
    await press('correct-coord');
    await type('correct-comment', SEEN);
    await press('correct-submit');
    expect(await seeText(t('newRefuge.coordError'))).toBeTruthy();
    expect(mockNavigation.replace).not.toHaveBeenCalled();
  });

  it('proposar eliminar-lo demana una explicació, i ofereix corregir-lo', async () => {
    const propose = jest.spyOn(proposalRepository, 'proposeDelete');
    await renderScreen(DeleteRefugeScreen, { id: 'gabriel' });
    await press('delete-refuge-submit');
    expect(propose).not.toHaveBeenCalled();
    await press('delete-edit-instead');
    expect(mockNavigation.replace).toHaveBeenCalledWith('EditRefuge', { id: 'gabriel' });
    await type('delete-comment', SEEN);
    await press('delete-refuge-submit');
    await waitFor(() => expect(propose).toHaveBeenCalledWith('gabriel', SEEN), WAIT);
  });
});

describe('Revisar propostes', () => {
  it('es filtren per estat i s\'obren', async () => {
    await renderScreen(MyProposalsScreen);
    await press('filter-rejected');
    expect(await screen.findByTestId('proposal-p2', {}, WAIT)).toBeTruthy();
    await gone('proposal-p3');
    await press('proposal-p2');
    expect(mockNavigation.navigate).toHaveBeenCalledWith('Proposal', expect.objectContaining({ id: 'p2' }));
    await press('new-refuge');
    await screen.unmount();
    await renderScreen(ManageProposalsScreen);
    await press('proposal-p6');
    expect(mockNavigation.navigate).toHaveBeenCalledWith('Proposal', expect.objectContaining({ id: 'p6', review: true }));
  });

  it('aprovar-la, i saber que un altre admin ja ho havia fet', async () => {
    await renderScreen(ProposalScreen, { id: 'p5', review: true });
    await press('approve-proposal');
    await waitFor(() => expect(mockNavigation.popTo).toHaveBeenCalledWith('ManageProposals'), WAIT);
    await screen.unmount();
    jest.spyOn(proposalRepository, 'approve').mockRejectedValue(Object.assign(new Error('x'), { code: 'already_reviewed', status: 409 }));
    await renderScreen(ProposalScreen, { id: 'p7', review: true });
    await press('open-current');
    expect(mockNavigation.navigate).toHaveBeenCalledWith('Refuge', { id: 'clarans' });
    await press('approve-proposal');
    expect(await seeText(t('propose.alreadyReviewed'))).toBeTruthy();
  });

  const listMine = async (change: Partial<RefugeProposal>) => {
    const [first] = await proposalRepository.listMine();
    jest.spyOn(proposalRepository, 'listMine').mockResolvedValue([{ ...first, id: 'mine', status: 'rejected', reviewed_at: '2026-12-07T10:00:00+01:00', rejection_reason: null, ...change }]);
    await renderScreen(ProposalScreen, { id: 'mine' });
    await screen.findByTestId('proposal-screen', {}, WAIT);
  };

  it.each(['No es pot comprovar.', `No es pot comprovar. ${'Hi vam anar dos cops i no hi era. '.repeat(25)}`, 'Primera línia\nSegona línia'])('el motiu del rebuig surt sencer, a sota del títol i no al costat', async (reason) => {
    await listMine({ rejection_reason: reason });
    const title = screen.getByText(t('propose.rejectedWhy'));
    const text = screen.getByText(reason, { normalizer: (value) => value });
    expect(title.props.children).toBe(t('propose.rejectedWhy'));
    expect(text.props.numberOfLines).toBeUndefined();
    expect(screen.getByRole('alert')).toHaveAccessibleName(`${t('propose.rejectedWhy')}. ${reason}`);
  });

  it('sense motiu no hi ha avís', async () => {
    await listMine({ rejection_reason: null });
    expect(await seeText(/^Rebutjada el /)).toBeTruthy();
    expect(screen.queryByText(t('propose.rejectedWhy'))).toBeNull();
  });

  it('el rebuig automàtic perquè el refugi ja no hi és surt en l\'idioma de l\'app', async () => {
    await listMine({ rejection_reason: 'refuge has been deleted' });
    expect(await seeText(t('propose.refugeDeleted'))).toBeTruthy();
    expect(screen.queryByText('refuge has been deleted')).toBeNull();
    await screen.unmount();
    await renderScreen(MyProposalsScreen);
    expect(await seeText(t('propose.refugeDeleted'))).toBeTruthy();
  });

  it.each(['approve', 'reject'] as const)('si l\'autor l\'ha cancel·lat, ho diu (%s)', async (verdict) => {
    jest.spyOn(proposalRepository, verdict).mockRejectedValue(Object.assign(new Error('x'), { code: 'proposal_not_found', status: 404 }));
    const [pending] = await proposalRepository.listAll('pending');
    const listAll = jest.spyOn(proposalRepository, 'listAll');
    await renderScreen(verdict === 'approve' ? ProposalScreen : RejectProposalScreen, { id: pending.id, review: true });
    const button = verdict === 'approve' ? 'approve-proposal' : 'reject-submit';
    await screen.findByTestId(button, {}, WAIT);
    listAll.mockResolvedValue([]);
    await press(button);
    expect(await seeText(t('propose.withdrawn'))).toBeTruthy();
    await waitFor(() => expect(listAll).toHaveBeenCalledTimes(2), WAIT);
    expect(screen.queryByText(t('propose.withdrawn'))).toBeTruthy();
    expect(mockNavigation.popTo).not.toHaveBeenCalled();
  });

  it('una que no hi és, o que ja està resolta, no es pot rebutjar', async () => {
    const reject = jest.spyOn(proposalRepository, 'reject');
    await renderScreen(RejectProposalScreen, { id: 'p6/approve/?' });
    expect(await seeText(t('propose.gone'))).toBeTruthy();
    expect(screen.queryByTestId('reject-submit')).toBeNull();
    expect(reject).not.toHaveBeenCalled();
  });

  it('rebutjar-la demana el motiu', async () => {
    const reject = jest.spyOn(proposalRepository, 'reject');
    await renderScreen(RejectProposalScreen, { id: 'p6' });
    await press('reason-other');
    await press('reject-submit');
    expect(await seeText(t('propose.explainRequired'))).toBeTruthy();
    expect(reject).not.toHaveBeenCalled();
    await type('reject-text', 'Encara és obert.');
    await press('reject-submit');
    await waitFor(() => expect(reject).toHaveBeenCalledWith('p6', expect.stringContaining('Encara és obert.')), WAIT);
  });
});

describe('Retirar una proposta pròpia', () => {
  const propose = {
    create: () => proposalRepository.proposeCreate({ name: 'Orri nou', coord: { lat: 42.6, long: 1.5 } } as any),
    update: () => proposalRepository.proposeUpdate('armena', { places: 9 }),
    delete: () => proposalRepository.proposeDelete('armena'),
  };
  const pressTwice = async () => {
    await press('withdraw-proposal');
    await new Promise((resolve) => setTimeout(resolve, READ_MS + 20));
    await press('withdraw-proposal');
  };
  const mine = async () => (await proposalRepository.listMine()).map(({ id }) => id);

  it.each(['create', 'update', 'delete'] as const)('una de pendent es cancel·la confirmant-ho (%s)', async (action) => {
    const { id } = await propose[action]();
    const cancel = jest.spyOn(proposalRepository, 'cancel');
    await renderScreen(ProposalScreen, { id });
    expect(await seeText(t('propose.withdraw.pending.text'))).toBeTruthy();
    await press('withdraw-proposal');
    await press('withdraw-proposal');
    expect(await seeText(t('reform.tapToConfirm'))).toBeTruthy();
    expect(cancel).not.toHaveBeenCalled();
    await new Promise((resolve) => setTimeout(resolve, READ_MS + 20));
    await press('withdraw-proposal');
    await waitFor(() => expect(mockNavigation.popTo).toHaveBeenCalledWith('MyProposals'), WAIT);
    expect(await seeText(t('propose.withdraw.pending.done'))).toBeTruthy();
    expect(cancel).toHaveBeenCalledTimes(1);
    expect(await mine()).not.toContain(id);
  });

  it('una d\'aprovada no es pot cancel·lar ni eliminar', async () => {
    const { id } = await propose.update();
    await proposalRepository.approve(id);
    await renderScreen(ProposalScreen, { id });
    expect(await seeText(/^Aprovada el /)).toBeTruthy();
    expect(screen.queryByTestId('withdraw-proposal')).toBeNull();
    await expect(proposalRepository.remove(id)).rejects.toMatchObject({ code: 'already_reviewed' });
    expect(await mine()).toContain(id);
  });

  it('una de rebutjada s\'elimina de la llista', async () => {
    const { id } = await propose.update();
    await proposalRepository.reject(id, 'No');
    const remove = jest.spyOn(proposalRepository, 'remove');
    await renderScreen(ProposalScreen, { id });
    expect(await seeText(t('propose.withdraw.rejected.text'))).toBeTruthy();
    await pressTwice();
    await waitFor(() => expect(mockNavigation.popTo).toHaveBeenCalledWith('MyProposals'), WAIT);
    expect(remove).toHaveBeenCalledWith(id);
    expect(await mine()).not.toContain(id);
  });

  it('si l\'aproven mentre la cancel·les, ho diu, ensenya el resultat i ja no deixa retirar-la', async () => {
    const { id } = await propose.update();
    const remove = jest.spyOn(proposalRepository, 'remove');
    await renderScreen(ProposalScreen, { id });
    await screen.findByTestId('withdraw-proposal', {}, WAIT);
    await proposalRepository.approve(id);
    await pressTwice();
    expect(await seeText(t('propose.alreadyReviewed'))).toBeTruthy();
    expect(await seeText(/^Aprovada el /)).toBeTruthy();
    expect(screen.queryByTestId('withdraw-proposal')).toBeNull();
    expect(remove).not.toHaveBeenCalled();
    expect(mockNavigation.popTo).not.toHaveBeenCalled();
  });

  it('si falla, la proposta es queda i es pot tornar a provar', async () => {
    const { id } = await propose.update();
    jest.spyOn(proposalRepository, 'cancel').mockRejectedValueOnce(new Error('Sense connexió'));
    await renderScreen(ProposalScreen, { id });
    await pressTwice();
    expect(await seeText('Sense connexió')).toBeTruthy();
    expect(await mine()).toContain(id);
    await pressTwice();
    await waitFor(() => expect(mockNavigation.popTo).toHaveBeenCalledWith('MyProposals'), WAIT);
  });

  it('si es cancel·la quan ja no s\'esperava la resposta, tornar-ho a provar ho acaba', async () => {
    const { id } = await propose.update();
    const cancel = proposalRepository.cancel;
    jest.spyOn(proposalRepository, 'cancel').mockImplementationOnce(async (proposalId) => {
      await cancel(proposalId);
      await new Promise((resolve) => setTimeout(resolve, SUBMIT_TIMEOUT_MS + 1000));
    });
    const wait = await renderWithClock(ProposalScreen, 'withdraw-proposal', { id });
    const tapTwice = async () => {
      await act(async () => { fireEvent.press(screen.getByTestId('withdraw-proposal')); });
      await wait(READ_MS + 20);
      await act(async () => { fireEvent.press(screen.getByTestId('withdraw-proposal')); });
    };
    await tapTwice();
    await wait(SUBMIT_TIMEOUT_MS + 2000);
    expect(mockNavigation.popTo).not.toHaveBeenCalled();
    await tapTwice();
    await wait(1000);
    expect(mockNavigation.popTo).toHaveBeenCalledWith('MyProposals');
  });

  it('revisant-ne una no surt', async () => {
    await renderScreen(ProposalScreen, { id: 'p4', review: true });
    await screen.findByTestId('review-proposal', {}, WAIT);
    expect(screen.queryByTestId('withdraw-proposal')).toBeNull();
  });
});

describe('Reformes', () => {
  it('organitzar-ne una: tria el refugi, dos dies i un grup de debò', async () => {
    const create = jest.spyOn(renovationRepository, 'create');
    await renderScreen(RenovationFormScreen);
    await press('renovation-submit');
    for (const key of ['whereRequired', 'daysRequired', 'whatRequired']) expect(await seeText(t(`reform.form.${key}`))).toBeTruthy();
    await type('renovation-refuge', 'zzzz');
    expect(await seeText(t('reform.form.whereNone'))).toBeTruthy();
    await type('renovation-refuge', 'turguilla');
    await press('pick-turguilla');
    await press('refuge-turguilla');
    expect(mockNavigation.push).toHaveBeenCalledWith('Refuge', { id: 'turguilla' });
    await press('calendar-next');
    const [first] = screen.getAllByTestId(/^day-.*-10$/);
    const from: string = first.props.testID.slice(4);
    const to = from.replace(/10$/, '12');
    await press(`day-${to}`);
    await press(`day-${from}`);
    await press(`day-${to}`);
    await type('renovation-what', 'Arreglar la teulada');
    await type('renovation-bring', 'Guants');
    await type('renovation-link', 'https://chat.whatsapp.com/');
    await act(async () => { fireEvent(screen.getByTestId('renovation-link'), 'blur'); });
    expect(await seeText(t('reform.form.groupNoCode'))).toBeTruthy();
    await type('renovation-link', 't.me/+teulada');
    create.mockRejectedValueOnce(Object.assign(new Error('x'), { status: 409, overlappingRenovation: { id: 'r2' } }));
    await press('renovation-submit');
    expect(await seeText(t('reform.form.overlap'))).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getByText(t('reform.form.seeOverlap'))); });
    await press('renovation-submit');
    await waitFor(() => expect(mockNavigation.replace).toHaveBeenCalledWith('Renovation', { id: expect.any(String) }), WAIT);
    expect(create).toHaveBeenLastCalledWith({ refuge_id: 'turguilla', ini_date: from, fin_date: to, description: 'Arreglar la teulada', materials_needed: 'Guants', group_link: 'https://t.me/+teulada' });
  });

  it.each([
    ['sense connexió', false, 'timeout'],
    ['amb cobertura que no arriba enlloc', true, 'network'],
  ])('%s surt un avís, i el formulari es queda a punt per tornar-ho a provar', async (_title, isConnected, code) => {
    jest.spyOn(renovationRepository, 'update').mockRejectedValueOnce(Object.assign(new Error('x'), { code }));
    const fetchState = jest.spyOn(NetInfo, 'fetch').mockResolvedValue({ isConnected } as any);
    await renderScreen(RenovationFormScreen, { id: 'r4' });
    await type('renovation-what', 'Pintar-ho tot');
    await press('renovation-submit');
    expect(await seeText(t('state.errorOffline'))).toBeTruthy();
    expect(screen.getByTestId('renovation-what').props.value).toBe('Pintar-ho tot');
    expect(mockNavigation.popTo).not.toHaveBeenCalled();
    fetchState.mockResolvedValue({ isConnected: true } as any);
    await press('renovation-submit');
    await waitFor(() => expect(mockNavigation.popTo).toHaveBeenCalledWith('Renovation', { id: 'r4' }), WAIT);
  });

  it('editar-la conserva el que hi havia', async () => {
    const update = jest.spyOn(renovationRepository, 'update');
    await renderScreen(RenovationFormScreen, { id: 'r4' });
    await type('renovation-what', 'Pintar-ho tot');
    await press('renovation-submit');
    await waitFor(() => expect(mockNavigation.popTo).toHaveBeenCalledWith('Renovation', { id: 'r4' }), WAIT);
    expect(update).toHaveBeenCalledWith('r4', expect.objectContaining({ description: 'Pintar-ho tot', materials_needed: 'Pinzells i roba vella\nBosses per a la brossa' }));
  });

  it('m\'hi apunto, obro el grup i me\'n desapunto', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await renderScreen(RenovationScreen, { id: 'r2' });
    await press('join-renovation');
    expect(await screen.findByTestId('renovation-joined', {}, WAIT)).toBeTruthy();
    await press('open-group');
    expect(openURL).toHaveBeenCalledWith('https://t.me/+turguilla');
    await press('leave-renovation');
    await waitFor(() => expect(mockNavigation.popTo).toHaveBeenCalledWith('Tabs', { screen: 'Renovations', params: { list: 'all' } }), WAIT);
  });

  describe('la fitxa de qui l\'organitza', () => {
    const showMine = async (changes: Partial<Renovation> = {}) => {
      const base = (await renovationRepository.list()).find((item) => item.id === 'r4')!;
      jest.spyOn(renovationRepository, 'getById').mockResolvedValue({ ...base, ...changes });
      await renderScreen(RenovationScreen, { id: 'r4' });
      await screen.findByTestId('renovation-organiser', {}, WAIT);
    };

    it('ensenya què es farà i què cal portar, i segueix podent-se editar i cancel·lar', async () => {
      await showMine({ description: 'Pintar portes', materials_needed: 'Pinzells\n\n  Bosses  ' });
      expect(await seeText(t('reform.what'))).toBeTruthy();
      expect(screen.getByText('Pintar portes')).toBeTruthy();
      expect(screen.getByText(t('reform.bring'))).toBeTruthy();
      expect(screen.getByText('Pinzells')).toBeTruthy();
      expect(screen.getByText('Bosses')).toBeTruthy();
      expect(screen.getByTestId('edit-renovation')).toBeTruthy();
      expect(screen.getByTestId('cancel-renovation')).toBeTruthy();
    });

    it.each([
      ['https://chat.whatsapp.com/SauzetSauzetSauzetSau', t('reform.openGroup', { app: 'WhatsApp' })],
      ['https://t.me/+sauzet', t('reform.openGroup', { app: 'Telegram' })],
      ['https://exemple.cat/grup', t('reform.openGroupPlain')],
    ])('hi té el botó del grup: %s', async (group_link, label) => {
      const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
      await showMine({ group_link });
      expect(await seeText(label)).toBeTruthy();
      await press('open-group');
      expect(openURL).toHaveBeenCalledWith(group_link);
    });

    it.each([undefined, '', 'javascript:alert(1)'])('sense un enllaç bo (%s) no hi ha botó del grup', async (group_link) => {
      await showMine({ group_link });
      expect(screen.queryByTestId('open-group')).toBeNull();
    });

    it.each([null, '', ' \n '])('sense res per portar (%j) no en surt l\'apartat', async (materials_needed) => {
      await showMine({ materials_needed });
      expect(await seeText(t('reform.what'))).toBeTruthy();
      expect(screen.queryByText(t('reform.bring'))).toBeNull();
    });
  });

  it('qui no s\'hi ha apuntat no veu el botó del grup', async () => {
    await renderScreen(RenovationScreen, { id: 'r1' });
    await screen.findByTestId('renovation-visitor', {}, WAIT);
    expect(screen.queryByTestId('open-group')).toBeNull();
  });

  it('de la gent se\'n veuen les cares: fins a cinc, totes; si en són més, quatre i quants en falten', async () => {
    const others = (count: number) => ['pau', 'nuria', 'julia', 'quim', 'toni', 'laia'].slice(0, count);
    const list = await renovationRepository.list();
    const base = list.find((item) => item.id === 'r3')!;
    const get = jest.spyOn(renovationRepository, 'getById').mockResolvedValue({ ...base, participants_uids: others(4) });
    await renderScreen(RenovationScreen, { id: 'r3' });
    await waitFor(() => expect(screen.getByTestId('people-faces').props.accessibilityLabel).toBe(t('reform.people', { count: 5 })), WAIT);
    expect(screen.queryByText(/^\+\d/)).toBeNull();
    await screen.unmount();
    get.mockResolvedValue({ ...base, participants_uids: others(6) });
    await renderScreen(RenovationScreen, { id: 'r3' });
    expect(await seeText('+3')).toBeTruthy();
    expect(screen.queryByTestId('see-people')).toBeNull();
    get.mockRestore();
  });

  it('qui l\'organitza pot editar-la i treure algú', async () => {
    await renderScreen(RenovationScreen, { id: 'r4' });
    await press('edit-renovation');
    expect(mockNavigation.navigate).toHaveBeenCalledWith('RenovationForm', { id: 'r4' });
    expect(screen.queryAllByTestId(/^kick-/)).toHaveLength(0);
    await press('see-people');
    const [kick] = await screen.findAllByTestId(/^kick-/, {}, WAIT);
    const kicked = jest.spyOn(renovationRepository, 'removeParticipant');
    jest.useFakeTimers();
    await act(async () => { fireEvent.press(kick); });
    await wait(READ_MS);
    await act(async () => { fireEvent.press(screen.getByTestId(kick.props.testID)); });
    expect(screen.queryByTestId(kick.props.testID)).toBeNull();
    expect(kicked).not.toHaveBeenCalled();
    await wait(UNDO_MS + 100);
    expect(kicked).toHaveBeenCalledWith('r4', kick.props.testID.slice(5));
    jest.useRealTimers();
  });

  it('la llista s\'ordena per mesos, i «Les meves» separa on vaig del que organitzo', async () => {
    await renderScreen(RenovationsScreen);
    await press('renovation-r1');
    expect(mockNavigation.navigate).toHaveBeenCalledWith('Renovation', { id: 'r1' });
    await press('create-renovation');
    expect(mockNavigation.navigate).toHaveBeenCalledWith('RenovationForm');
    expect(screen.getByTestId('renovation-list-pages')).toBeTruthy();
    await press('renovation-list-mine');
    expect(mockNavigation.navigate).toHaveBeenCalledWith('Tabs', { screen: 'Renovations', params: { list: 'mine' } });
    await screen.unmount();
    await renderScreen(RenovationsScreen, { list: 'mine' });
    expect((await screen.findAllByText(new RegExp(`${t('reform.sectionOrganising')}|${t('reform.mineEmptyTitle')}`), {}, WAIT)).length).toBeGreaterThan(0);
  });
});

describe('Quan el servidor no deixa fer-ho, la pantalla diu per què i no se\'n va', () => {
  const blocked = Object.assign(new Error('x'), { code: 'user_blocked', status: 403 });
  const says = async () => {
    expect(await seeText(t('contentErrors.userBlocked'))).toBeTruthy();
    for (const leave of [mockNavigation.popTo, mockNavigation.replace, mockNavigation.goBack]) expect(leave).not.toHaveBeenCalled();
  };

  it('proposar eliminar un refugi', async () => {
    jest.spyOn(proposalRepository, 'proposeDelete').mockRejectedValue(blocked);
    await renderScreen(DeleteRefugeScreen, { id: 'gabriel' });
    await type('delete-comment', SEEN);
    await press('delete-refuge-submit');
    await says();
  });

  it('corregir un refugi', async () => {
    jest.spyOn(proposalRepository, 'proposeUpdate').mockRejectedValue(blocked);
    await renderScreen(EditRefugeScreen, { id: 'armena', latitude: '42.53000', longitude: '0.35000' });
    await type('correct-comment', SEEN);
    await press('correct-submit');
    await says();
  });

  it.each([
    [blocked, 'contentErrors.userBlocked'],
    [Object.assign(new Error('x'), { code: 'already_reviewed', status: 409 }), 'propose.alreadyReviewed'],
  ])('rebutjar una proposta', async (failure, key) => {
    jest.spyOn(proposalRepository, 'reject').mockRejectedValue(failure);
    const [pending] = await proposalRepository.listAll('pending');
    await renderScreen(RejectProposalScreen, { id: pending.id });
    await press('reject-submit');
    expect(await seeText(t(key))).toBeTruthy();
    expect(mockNavigation.popTo).not.toHaveBeenCalled();
  });

  it('publicar una experiència', async () => {
    jest.spyOn(experienceRepository, 'create').mockRejectedValue(blocked);
    await renderScreen(ExperienceFormScreen, { refugeId: 'aula' });
    await press('condition-2');
    await type('experience-comment', 'Tot en ordre.');
    await press('experience-publish');
    await says();
  });

  it('desar una reforma', async () => {
    const year = new Date().getFullYear() + 1;
    const mine = await renovationRepository.create({ refuge_id: 'gabriel', ini_date: `${year}-09-04`, fin_date: `${year}-09-05`, description: 'Pintar', group_link: 'https://t.me/+gabriel' });
    jest.spyOn(renovationRepository, 'update').mockRejectedValue(blocked);
    await renderScreen(RenovationFormScreen, { id: mine.id });
    await type('renovation-what', 'Pintar-ho tot');
    await press('renovation-submit');
    await says();
  });

  it('apuntar-se a una reforma', async () => {
    jest.spyOn(renovationRepository, 'join').mockRejectedValue(blocked);
    await renderScreen(RenovationScreen, { id: 'r1' });
    await press('join-renovation');
    await says();
  });

  it('desar el perfil', async () => {
    jest.spyOn(userRepository, 'update').mockRejectedValue(blocked);
    await renderScreen(EditProfileScreen);
    await type('edit-username', 'Marta S.');
    await press('save-profile');
    await says();
  });
});
