import { mockNavigation, renderScreen } from '../../testHelpers/renderScreen';
import { t } from '../../testHelpers/realCatalan';
import { isolateTests, press, wait, WAIT } from '../../testHelpers/actions';
import { AccessibilityInfo } from 'react-native';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { RenovationScreen } from '../../../features/renovations';
import { UNDO_MS } from '../../../features/shared/useUndoableRemoval';
import { ARMED_MS, READ_MS } from '../../../features/shared/useTwoTaps';
import { renovationRepository } from '../../../repositories';

isolateTests();

const tap = (uid: string) => act(async () => { fireEvent.press(screen.getByTestId(`kick-${uid}`)); });
const isArmed = (uid: string) => screen.getByTestId(`kick-${uid}`).props.accessibilityLabel.startsWith(t('reform.kickConfirm'));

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
    expect(announce).toHaveBeenCalledWith(expect.stringContaining(t('reform.kickConfirm')));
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
