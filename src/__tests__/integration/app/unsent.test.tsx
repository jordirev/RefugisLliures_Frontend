/** Escriure sense connexió: res no es perd, i sempre es veu què falta per enviar. */
import { mockNavigation, renderScreen } from '../../testHelpers/renderScreen';
import { t } from '../../testHelpers/realCatalan';
import { isolateTests, press, seeText, type, WAIT } from '../../testHelpers/actions';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ProfileScreen, UnsentScreen } from '../../../features/profile';
import { EditRefugeScreen, MyProposalsScreen } from '../../../features/proposals';
import { ExperienceFormScreen, RefugeScreen, UploadPhotosScreen } from '../../../features/refuge';
import { SavedScreen } from '../../../features/saved';
import * as outbox from '../../../features/shared/outbox';
import { doubtRepository, downloadRepository, experienceRepository, mediaRepository, proposalRepository, userRepository } from '../../../repositories';
import { serverStatus } from '../../../services/serverStatus';

isolateTests();
const client = { invalidateQueries: jest.fn() } as any;
const cut = () => jest.spyOn(serverStatus, 'isUnreachable').mockResolvedValue(true);
const rejected = () => Object.assign(new Error('Aquest text no es pot publicar'), { status: 400, code: 'text_rejected' });
beforeEach(() => AsyncStorage.removeItem('@refugis_outbox'));

it('un dubte escrit sense connexió es veu al refugi, amb el que li falta', async () => {
  cut();
  const create = jest.spyOn(doubtRepository, 'create');
  await renderScreen(RefugeScreen, { id: 'armena', section: 'doubts' });
  await type('doubt-input', 'Hi ha aigua a la font?');
  await press('doubt-send');
  expect(await seeText(t('state.queued'))).toBeTruthy();
  expect(await seeText('Hi ha aigua a la font?')).toBeTruthy();
  expect(await seeText(t('unsent.waiting'))).toBeTruthy();
  expect(create).not.toHaveBeenCalled();
});

it('el que el servidor rebutja es queda, diu per què, i es pot tornar a enviar o descartar', async () => {
  const create = jest.spyOn(doubtRepository, 'create').mockRejectedValue(rejected());
  await outbox.enqueue({ kind: 'doubt', refugeId: 'armena', message: 'Text dubtós' });
  await outbox.flush(client);
  const [{ id }] = await outbox.unsent();
  const { unmount } = await renderScreen(ProfileScreen);
  expect(await seeText(t('unsent.countFailed', { count: 1 }))).toBeTruthy();
  await press('open-unsent');
  expect(mockNavigation.navigate).toHaveBeenCalledWith('Unsent');
  await unmount();

  await renderScreen(UnsentScreen);
  expect(await seeText('Aquest text no es pot publicar')).toBeTruthy();
  expect(await seeText(t('unsent.failed'))).toBeTruthy();
  create.mockResolvedValue({} as any);
  await press(`unsent-retry-${id}`);
  expect(await seeText(t('unsent.waiting'))).toBeTruthy();
  await act(async () => { await outbox.flush(client); });
  expect(await seeText(t('unsent.emptyTitle'))).toBeTruthy();
  expect(create).toHaveBeenCalledTimes(2);
});

it('descartar es pot desfer', async () => {
  await outbox.enqueue({ kind: 'visit', refugeId: 'armena', date: '2026-12-30', people: 3 });
  const [{ id }] = await outbox.unsent();
  await renderScreen(UnsentScreen);
  await press(`unsent-discard-${id}`);
  expect(await seeText(t('unsent.emptyTitle'))).toBeTruthy();
  await act(async () => { fireEvent.press(screen.getByText(t('ds.undo'))); });
  expect(await screen.findByTestId(`unsent-${id}`, {}, WAIT)).toBeTruthy();
});

it('sense res pendent, el perfil no en diu res', async () => {
  await renderScreen(ProfileScreen);
  await screen.findByTestId('open-my-proposals', {}, WAIT);
  expect(screen.queryByTestId('open-unsent')).toBeNull();
});

it('corregir la fitxa sense connexió es desa, surt a les propostes i després s\'envia igual', async () => {
  cut();
  const propose = jest.spyOn(proposalRepository, 'proposeUpdate');
  const seen = 'Hi vam ser dissabte i ho vam comprovar amb calma tots quatre junts.';
  const { unmount } = await renderScreen(EditRefugeScreen, { id: 'armena' });
  await press('correct-altitude');
  await type('correct-altitude-input', '1870');
  await type('correct-comment', seen);
  await press('correct-submit');
  await waitFor(() => expect(mockNavigation.replace).toHaveBeenCalledWith('MyProposals'), WAIT);
  expect(propose).not.toHaveBeenCalled();
  await unmount();
  const list = await renderScreen(MyProposalsScreen);
  expect(await seeText(seen)).toBeTruthy();
  expect(await seeText(t('unsent.kind.correction'))).toBeTruthy();
  await list.unmount();
  await outbox.flush(client);
  expect(propose).toHaveBeenCalledWith('armena', { altitude: 1870 }, seen);
  expect(await outbox.unsent()).toEqual([]);
});

describe('Fotos sense connexió', () => {
  it('es desen, es veuen al refugi i es publiquen en tornar la connexió', async () => {
    cut();
    const upload = jest.spyOn(mediaRepository, 'upload');
    const form = await renderScreen(UploadPhotosScreen, { refugeId: 'armena' });
    await press('add-media');
    await press('upload-submit');
    await waitFor(() => expect(mockNavigation.popTo).toHaveBeenCalledWith('Refuge', { id: 'armena', section: 'photos' }), WAIT);
    expect(await seeText(t('state.queued'))).toBeTruthy();
    expect(upload).not.toHaveBeenCalled();
    await form.unmount();
    await renderScreen(RefugeScreen, { id: 'armena', section: 'photos' });
    expect(await seeText(t('unsent.kind.media'))).toBeTruthy();
    expect(screen.getByLabelText(t('unsent.files', { count: 2 }))).toBeTruthy();
    await act(async () => { await outbox.flush(client); });
    expect(upload).toHaveBeenCalledTimes(2);
    await waitFor(() => expect(screen.queryByText(t('unsent.kind.media'))).toBeNull(), WAIT);
  });

  it('amb una experiència, el text es publica un sol cop i si les fotos no arriben es queden desades', async () => {
    const create = jest.spyOn(experienceRepository, 'create');
    jest.spyOn(mediaRepository, 'upload').mockRejectedValueOnce(Object.assign(new Error('x'), { code: 'network', status: 0 }));
    await renderScreen(ExperienceFormScreen, { refugeId: 'aula' });
    await press('condition-2');
    await type('experience-comment', 'Tot en ordre.');
    await press('add-media');
    await screen.findByTestId('media-0', {}, WAIT);
    await press('experience-publish');
    expect(await seeText(t('state.queued'))).toBeTruthy();
    expect(create).toHaveBeenCalledTimes(1);
    expect((await outbox.unsent()).map(({ job }) => job.kind)).toEqual(['media']);
    await outbox.flush(client);
    expect(create).toHaveBeenCalledTimes(1);
    expect(await outbox.unsent()).toEqual([]);
  });
});

describe('Preferits sense connexió', () => {
  it('el cor es queda marcat, i s\'envia en tornar la connexió', async () => {
    cut();
    const add = jest.spyOn(userRepository, 'addFavourite');
    const remove = jest.spyOn(userRepository, 'removeFavourite');
    await renderScreen(RefugeScreen, { id: 'armena' });
    await press('refuge-save');
    await waitFor(async () => expect((await outbox.unsent()).map((item) => item.job.kind)).toEqual(['favourite']), WAIT);
    expect([add.mock.calls.length, remove.mock.calls.length]).toEqual([0, 0]);
    await act(async () => { await outbox.flush(client); });
    expect(add.mock.calls.length + remove.mock.calls.length).toBe(1);
  });

  it('a Desats hi surten els preferits baixats, encara que la llista no es pugui demanar', async () => {
    await downloadRepository.save('aula');
    jest.spyOn(userRepository, 'listFavourites').mockRejectedValue(new Error('sense connexió'));
    await renderScreen(SavedScreen);
    expect((await screen.findAllByTestId('refuge-aula', {}, WAIT)).length).toBeGreaterThan(0);
    expect(screen.queryByText(t('state.errorSaved'))).toBeNull();
    await downloadRepository.remove('aula');
  });
});
