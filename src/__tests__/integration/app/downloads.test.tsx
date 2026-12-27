/** Baixar un refugi des de la fitxa, trobar-lo a Desats i treure'l. */
import { mockNavigation, renderScreen } from '../../testHelpers/renderScreen';
import { act, screen } from '@testing-library/react-native';
import NetInfo from '@react-native-community/netinfo';
import { gone, press, seeText, WAIT } from '../../testHelpers/actions';
import { RefugeScreen } from '../../../features/refuge';
import { SavedScreen } from '../../../features/saved';
import * as connectivity from '../../../features/shared/useConnectivity';
import { OfflineZonesScreen } from '../../../features/map';
import { downloadRepository, experienceRepository, offlineMapRepository, userRepository } from '../../../repositories';
import { t } from '../../testHelpers/realCatalan';

const goOffline = () => {
  const state = { isConnected: false } as any;
  (NetInfo.fetch as jest.Mock).mockResolvedValue(state);
  (NetInfo.addEventListener as jest.Mock).mockImplementation((listener) => { listener(state); return jest.fn(); });
};
beforeEach(async () => {
  (NetInfo.fetch as jest.Mock).mockResolvedValue({ isConnected: true });
  (NetInfo.addEventListener as jest.Mock).mockImplementation(() => jest.fn());
  for (const { refuge } of await downloadRepository.list()) await downloadRepository.remove(refuge.id);
});

it('es baixa des de la fitxa', async () => {
  await renderScreen(RefugeScreen, { id: 'armena' });
  await press('refuge-more');
  await press('save-offline');
  expect(await seeText(t('downloads.saved'))).toBeTruthy();
  expect((await downloadRepository.list()).map(({ refuge }) => refuge.id)).toEqual(['armena']);
});

it('si no es pot baixar, ho diu i no surt com a baixat', async () => {
  jest.spyOn(experienceRepository, 'listByRefuge').mockRejectedValue(new Error('500'));
  jest.spyOn(downloadRepository, 'save').mockRejectedValueOnce(new Error('500'));
  await renderScreen(RefugeScreen, { id: 'armena' });
  await press('refuge-more');
  await press('save-offline');
  expect(await seeText(t('downloads.failed'))).toBeTruthy();
  expect(await seeText(t('downloads.save'))).toBeTruthy();
  jest.restoreAllMocks();
});

it('amb el servidor caigut no comença cap baixada, i diu per què', async () => {
  jest.spyOn(connectivity, 'useIsCutOff').mockReturnValue(true);
  const save = jest.spyOn(downloadRepository, 'save');
  const { unmount } = await renderScreen(RefugeScreen, { id: 'armena' });
  await press('refuge-more');
  await press('save-offline');
  expect(await seeText(t('state.errorText'))).toBeTruthy();
  expect(save).not.toHaveBeenCalled();
  await unmount();

  const saveZone = jest.spyOn(offlineMapRepository, 'download');
  await renderScreen(OfflineZonesScreen);
  await press('zone-next');
  await press('offline-download');
  expect(await seeText(t('state.errorText'))).toBeTruthy();
  expect(saveZone).not.toHaveBeenCalled();
  jest.restoreAllMocks();
});

it('sense connexió, Desats obre els baixats i se\'n pot treure un, o desfer-ho', async () => {
  await downloadRepository.save('armena');
  goOffline();
  await renderScreen(SavedScreen);
  await press('refuge-armena');
  expect(mockNavigation.navigate).toHaveBeenCalledWith('Refuge', { id: 'armena' });
  await press('remove-download-armena');
  await gone('remove-download-armena');
  expect(await seeText(t('downloads.emptyTitle'))).toBeTruthy();
  await press('snackbar-action');
  await press('refuge-armena');
  await act(async () => undefined);
  expect(await downloadRepository.list()).toHaveLength(1);
});

it('una còpia es pot tornar a baixar, sola o amb totes les altres, i diu quantes han fallat', async () => {
  await downloadRepository.save('armena');
  await downloadRepository.save('aula');
  const save = jest.spyOn(downloadRepository, 'save');
  await renderScreen(SavedScreen, { list: 'downloaded' });
  await press('refresh-download-armena');
  expect(await seeText(t('downloads.refreshed', { name: 'Refuge de Armeña' }))).toBeTruthy();
  expect(save.mock.calls).toEqual([['armena']]);
  save.mockRejectedValueOnce(new Error('500'));
  await press('refresh-downloads');
  expect(await seeText(t('downloads.someFailed', { count: 1 }))).toBeTruthy();
  expect(save.mock.calls.slice(1).flat().sort()).toEqual(['armena', 'aula']);
  // La que ha fallat no es perd
  expect(await downloadRepository.list()).toHaveLength(2);
  save.mockRestore();
});

it('amb el màxim de baixats no en baixa cap més, i porta a treure\'n algun', async () => {
  await downloadRepository.save('armena');
  const limit = downloadRepository.limit;
  downloadRepository.limit = 1;
  await renderScreen(RefugeScreen, { id: 'aula' });
  await press('refuge-more');
  await press('downloads-full');
  expect(mockNavigation.navigate).toHaveBeenCalledWith('Tabs', { screen: 'Saved', params: { list: 'downloaded' } });
  expect(await downloadRepository.list()).toHaveLength(1);
  downloadRepository.limit = limit;
});

it('els refugis d\'una zona surten a Baixats dins de la zona, i no gasten el límit', async () => {
  await downloadRepository.save('armena');
  const [alone] = await downloadRepository.list();
  const list = jest.spyOn(downloadRepository, 'list').mockResolvedValue([alone, ...['aula', 'x'].map((id) => ({ ...alone, zoneId: 'andorra', refuge: { ...alone.refuge, id, name: `Refugi ${id}` } }))]);
  await renderScreen(SavedScreen, { list: 'downloaded' });
  expect(await seeText(t('downloads.count', { used: 1, max: downloadRepository.limit }))).toBeTruthy();
  await gone('refuge-aula');
  await press('downloaded-zone-andorra');
  await press('refuge-aula');
  expect(mockNavigation.navigate).toHaveBeenCalledWith('Refuge', { id: 'aula' });
  list.mockRestore();
});

describe('sense connexió, els baixats surten a Preferits i a Visitats', () => {
  // `aula` és preferit i no visitat, `turguilla` és visitat i no preferit, i `clos`, que no és baixat, és preferit
  beforeEach(async () => {
    for (const id of ['armena', 'aula', 'turguilla']) await downloadRepository.save(id);
    const noNetwork = Object.assign(new Error('x'), { code: 'network' });
    jest.spyOn(userRepository, 'listFavourites').mockRejectedValue(noNetwork);
    jest.spyOn(userRepository, 'listVisitedWithDates').mockRejectedValue(noNetwork);
    goOffline();
  });
  afterEach(() => jest.restoreAllMocks());

  it.each([
    ['favourites', ['armena', 'aula'], ['turguilla', 'clos']],
    ['visited', ['armena', 'turguilla'], ['aula', 'boutas']],
  ])('%s: només els que ho són', async (list, shown, hidden) => {
    await renderScreen(SavedScreen, { list });
    for (const id of shown) expect(await screen.findByTestId(`refuge-${id}`, {}, WAIT)).toBeTruthy();
    for (const id of hidden) await gone(`refuge-${id}`);
  });

  it.each(['favourites', 'visited'])('%s: amb un altre compte no hi surten els del primer', async (list) => {
    const get = userRepository.getById;
    jest.spyOn(userRepository, 'getById').mockImplementation(async (uid) => ({ ...(await get(uid))!, favourite_refuges: ['turguilla'], visited_refuges: ['aula'] }));
    await renderScreen(SavedScreen, { list });
    expect(await screen.findByTestId(list === 'visited' ? 'refuge-aula' : 'refuge-turguilla', {}, WAIT)).toBeTruthy();
    await gone('refuge-armena');
    await gone(list === 'visited' ? 'refuge-turguilla' : 'refuge-aula');
  });
});
