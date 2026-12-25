/** Estirar avall torna a demanar les dades sense perdre el que ja es veia. */
import { renderScreen } from '../../testHelpers/renderScreen';
import { t } from '../../testHelpers/realCatalan';
import { isolateTests, seeText, WAIT } from '../../testHelpers/actions';
import { act, screen, waitFor } from '@testing-library/react-native';
import { SavedScreen } from '../../../features/saved';
import { userRepository } from '../../../repositories';

isolateTests();
const control = () => screen.getByTestId('saved-scroll').props.refreshControl.props;
const pull = () => act(async () => { control().onRefresh(); });

it('torna a demanar els desats i la rodeta s\'atura en acabar', async () => {
  const list = jest.spyOn(userRepository, 'listFavourites');
  await renderScreen(SavedScreen);
  await screen.findByTestId('save-armena', {}, WAIT);
  const before = list.mock.calls.length;
  await pull();
  await waitFor(() => expect(list.mock.calls.length).toBe(before + 1), WAIT);
  await waitFor(() => expect(control().refreshing).toBe(false), WAIT);
});

it('si el servidor falla, avisa i deixa el que ja hi havia', async () => {
  await renderScreen(SavedScreen);
  await screen.findByTestId('save-armena', {}, WAIT);
  jest.spyOn(userRepository, 'listFavourites').mockRejectedValue(new Error('servidor'));
  await pull();
  expect(await seeText(t('state.reloadFailed'))).toBeTruthy();
  expect(screen.getByTestId('save-armena')).toBeTruthy();
  expect(control().refreshing).toBe(false);
});
