import { mockNavigation, renderScreen } from '../../testHelpers/renderScreen';
import { t } from '../../testHelpers/realCatalan';
import { isolateTests, press, wait, WAIT } from '../../testHelpers/actions';
import { AccessibilityInfo } from 'react-native';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { RenovationScreen } from '../../../features/renovations';
import { UNDO_MS } from '../../../features/shared/useUndoableRemoval';
import { ARMED_MS, EXPLAINED_MS, READ_MS } from '../../../features/shared/useTwoTaps';
import { renovationRepository } from '../../../repositories';

isolateTests();

const tap = (uid: string) => act(async () => { fireEvent.press(screen.getByTestId(`kick-${uid}`)); });
const isArmed = (uid: string) => screen.getByTestId(`kick-${uid}`).props.accessibilityLabel.startsWith(t('reform.tapToConfirm'));

describe('Treure algú d\'una reforma', () => {
  let remove: jest.SpyInstance;
  beforeEach(async () => {
    const mine = (await renovationRepository.getById('r4'))!;
    remove = jest.spyOn(renovationRepository, 'removeParticipant').mockResolvedValue({ ...mine, participants_uids: ['arnau'] });
    await renderScreen(RenovationScreen, { id: 'r4' });
    await press('see-people');
    await screen.findByTestId('kick-nuria', {}, WAIT);
    jest.useFakeTimers();
  });

  it('el primer toc demana confirmació i ho anuncia; el segon la treu i es pot desfer', async () => {
    const announce = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    await tap('nuria');
    expect(isArmed('nuria')).toBe(true);
    expect(announce).toHaveBeenCalledWith(expect.stringContaining(t('reform.tapToConfirm')));
    expect(screen.queryByText(t('ds.undo'))).toBeNull();
    await wait(READ_MS);
    await tap('nuria');
    expect(screen.queryByTestId('kick-nuria')).toBeNull();
    await act(async () => { fireEvent.press(screen.getByText(t('ds.undo'))); });
    expect(isArmed('nuria')).toBe(false);
    await wait(UNDO_MS * 2);
    expect(remove).not.toHaveBeenCalled();
  });

  it('el desfer dura el mateix que abans', async () => {
    await tap('nuria');
    await wait(READ_MS);
    await tap('nuria');
    await wait(UNDO_MS - 100);
    expect(remove).not.toHaveBeenCalled();
    await wait(200);
    expect(remove.mock.calls).toEqual([['r4', 'nuria']]);
  });

  it('un doble toc ràpid no treu ningú', async () => {
    await tap('nuria');
    await wait(READ_MS - 100);
    await tap('nuria');
    expect(isArmed('nuria')).toBe(true);
    await wait(UNDO_MS * 2);
    expect(remove).not.toHaveBeenCalled();
  });

  it('si no es confirma, torna a l\'estat normal i cal començar de nou', async () => {
    await tap('nuria');
    await wait(ARMED_MS + 10);
    expect(isArmed('nuria')).toBe(false);
    await tap('nuria');
    expect(isArmed('nuria')).toBe(true);
    expect(screen.getByTestId('kick-nuria')).toBeTruthy();
    await wait(ARMED_MS + 10);
  });

  it('només n\'hi ha un a punt de confirmar', async () => {
    await tap('nuria');
    await wait(READ_MS);
    await tap('arnau');
    expect([isArmed('nuria'), isArmed('arnau')]).toEqual([false, true]);
    await wait(ARMED_MS - 100);
    expect(isArmed('arnau')).toBe(true);
    await wait(200);
    expect(isArmed('arnau')).toBe(false);
  });

  it('treure dues persones seguides: cada una es pot desfer pel seu compte, i no s\'allarga el temps', async () => {
    const kick = async (uid: string) => { await tap(uid); await wait(READ_MS); await tap(uid); };
    await kick('nuria');
    await wait(1000);
    await kick('arnau');
    expect(screen.getAllByText(t('ds.undo'))).toHaveLength(2);
    await act(async () => { fireEvent.press(screen.getAllByText(t('ds.undo'))[0]); });
    expect(screen.getByTestId('kick-nuria')).toBeTruthy();
    expect(screen.getAllByText(t('ds.undo'))).toHaveLength(1);
    await wait(UNDO_MS + 10);
    expect(remove.mock.calls).toEqual([['r4', 'arnau']]);
    expect(screen.queryByText(t('ds.undo'))).toBeNull();
  });

  it('desplaçar la pantalla ho anul·la', async () => {
    await tap('nuria');
    await act(async () => { fireEvent(screen.getByTestId('kick-nuria'), 'scrollBeginDrag'); });
    expect(isArmed('nuria')).toBe(false);
  });

  it('plegar la llista ho anul·la', async () => {
    await tap('nuria');
    await act(async () => { fireEvent.press(screen.getByTestId('see-people')); });
    await act(async () => { fireEvent.press(screen.getByTestId('see-people')); });
    expect(isArmed('nuria')).toBe(false);
  });

  it('sortir de la pantalla ho anul·la sense treure ningú', async () => {
    await tap('nuria');
    await screen.unmount();
    await wait(UNDO_MS * 2);
    expect(remove).not.toHaveBeenCalled();
    expect(mockNavigation.popTo).not.toHaveBeenCalled();
  });
});

describe('Cancel·lar una reforma', () => {
  const BUTTON = 'cancel-renovation';
  const tapCancel = () => act(async () => { fireEvent.press(screen.getByTestId(BUTTON)); });
  const label = () => screen.getByTestId(BUTTON).props.accessibilityLabel;
  let remove: jest.SpyInstance;
  beforeEach(async () => {
    remove = jest.spyOn(renovationRepository, 'remove').mockResolvedValue(undefined);
    await renderScreen(RenovationScreen, { id: 'r4' });
    await screen.findByTestId(BUTTON, {}, WAIT);
    jest.useFakeTimers();
  });

  it('demana dos tocs, avisa al primer i no es pot desfer', async () => {
    const consequences = t('reform.cancelText', { count: 2 });
    expect(screen.queryByText(consequences)).toBeNull();
    await tapCancel();
    expect(screen.getByText(consequences)).toBeTruthy();
    expect(label()).toBe(t('reform.tapToConfirm'));
    expect(remove).not.toHaveBeenCalled();
    await wait(READ_MS);
    await tapCancel();
    await wait(2000);
    expect(remove.mock.calls).toEqual([['r4']]);
    expect(mockNavigation.popTo).toHaveBeenCalledWith('Tabs', { screen: 'Renovations', params: { list: 'mine' } });
    expect(screen.getByText(t('reform.cancelled'))).toBeTruthy();
    expect(screen.queryByText(consequences)).toBeNull();
    expect(screen.queryByText(t('ds.undo'))).toBeNull();
  });

  it('un doble toc ràpid o deixar passar el temps no la cancel·la', async () => {
    await tapCancel();
    await tapCancel();
    expect(label()).toBe(t('reform.tapToConfirm'));
    await wait(EXPLAINED_MS + 10);
    expect(label()).toBe(t('reform.cancel'));
    await tapCancel();
    expect(remove).not.toHaveBeenCalled();
  });

  it('molts tocs ràpids seguits no la cancel·len', async () => {
    for (let at = 0; at < 30; at++) { await tapCancel(); await wait(210); }
    expect(remove).not.toHaveBeenCalled();
  });

  it('una expulsió pendent no s\'envia si es cancel·la la reforma', async () => {
    const kick = jest.spyOn(renovationRepository, 'removeParticipant');
    await press('see-people');
    await tap('nuria');
    await wait(READ_MS);
    await tap('nuria');
    await tapCancel();
    await wait(READ_MS);
    await tapCancel();
    await wait(UNDO_MS * 2);
    expect(remove).toHaveBeenCalledTimes(1);
    expect(kick).not.toHaveBeenCalled();
  });

  it('treure algú i cancel·lar no queden mai a punt alhora', async () => {
    await press('see-people');
    await tap('nuria');
    await tapCancel();
    expect(isArmed('nuria')).toBe(false);
    expect(label()).toBe(t('reform.tapToConfirm'));
  });

  it('si triga més que l\'espera de confirmar, l\'enviament segueix i es completa', async () => {
    let finish = () => {};
    remove.mockReturnValue(new Promise<void>((resolve) => { finish = resolve; }));
    await tapCancel();
    await wait(READ_MS);
    await tapCancel();
    await wait(EXPLAINED_MS + 100);
    expect(mockNavigation.popTo).not.toHaveBeenCalled();
    await act(async () => finish());
    await wait(2000);
    expect(mockNavigation.popTo).toHaveBeenCalledTimes(1);
    expect(remove).toHaveBeenCalledTimes(1);
  });

  it('si falla, tornar-ho a provar també demana dos tocs', async () => {
    remove.mockRejectedValueOnce(new Error('x'));
    await tapCancel();
    await wait(READ_MS);
    await tapCancel();
    await wait(1000);
    expect(label()).toBe(t('ds.retry'));
    await tapCancel();
    expect(label()).toBe(t('reform.tapToConfirm'));
    expect(remove).toHaveBeenCalledTimes(1);
    await wait(READ_MS);
    await tapCancel();
    await wait(2000);
    expect(remove).toHaveBeenCalledTimes(2);
    expect(mockNavigation.popTo).toHaveBeenCalledTimes(1);
  });
});
