/** Baixar un refugi des de la fitxa, trobar-lo a Desats i treure'l. */
import { mockNavigation, renderScreen } from '../../testHelpers/renderScreen';
import { act } from '@testing-library/react-native';
import NetInfo from '@react-native-community/netinfo';
import { gone, press, seeText } from '../../testHelpers/actions';
import { RefugeScreen } from '../../../features/refuge';
import { SavedScreen } from '../../../features/saved';
import { downloadRepository, experienceRepository } from '../../../repositories';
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
