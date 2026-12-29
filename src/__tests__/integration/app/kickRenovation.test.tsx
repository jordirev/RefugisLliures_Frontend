import React from 'react';
import { mockNavigation, renderScreen } from '../../testHelpers/renderScreen';
import { t } from '../../testHelpers/realCatalan';
import { isolateTests, press, wait, WAIT } from '../../testHelpers/actions';
import { AccessibilityInfo } from 'react-native';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { RenovationScreen, RenovationsScreen } from '../../../features/renovations';
import { sendPendingRemovals, UNDO_MS } from '../../../features/shared/useUndoableRemoval';
import { ARMED_MS, READ_MS } from '../../../features/shared/useTwoTaps';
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
  let remove: jest.SpyInstance;
  const cancel = () => act(async () => { fireEvent.press(screen.getByTestId('cancel-renovation')); });
  const undo = () => act(async () => { fireEvent.press(screen.getByTestId('snackbar-action')); });
  const ScreenAndList = () => <><RenovationScreen /><RenovationsScreen /></>;
  beforeEach(async () => {
    remove = jest.spyOn(renovationRepository, 'remove').mockResolvedValue(undefined);
    await renderScreen(ScreenAndList, { id: 'r4', list: 'mine' });
    await screen.findByTestId('renovation-r4', {}, WAIT);
    await screen.findByTestId('cancel-renovation', {}, WAIT);
    jest.useFakeTimers();
  });

  it('un sol toc la cancel·la, torna a la llista i es pot desfer; s\'envia un sol cop quan ja no', async () => {
    await cancel();
    await cancel();
    expect(mockNavigation.popTo).toHaveBeenCalledWith('Tabs', { screen: 'Renovations', params: { list: 'mine' } });
    expect(screen.getByText(t('reform.cancelled'))).toBeTruthy();
    expect(screen.getByText(t('ds.undo'))).toBeTruthy();
    await wait(UNDO_MS - 100);
    expect(remove).not.toHaveBeenCalled();
    await wait(200);
    expect(remove.mock.calls).toEqual([['r4']]);
  });

  it('desfer-ho la deixa com estava, sense enviar res', async () => {
    await cancel();
    await undo();
    await wait(UNDO_MS * 2);
    expect(remove).not.toHaveBeenCalled();
    expect(screen.getByTestId('renovation-r4')).toBeTruthy();
  });

  it('mentre es pot desfer ja no surt a la llista, i un cop enviada no hi torna', async () => {
    await cancel();
    expect(screen.queryByTestId('renovation-r4')).toBeNull();
    jest.spyOn(renovationRepository, 'list').mockReturnValue(new Promise(() => undefined));
    await wait(UNDO_MS);
    expect(remove).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('renovation-r4')).toBeNull();
  });

  it('si no es pot enviar, ho diu i la reforma torna a sortir', async () => {
    remove.mockRejectedValue(new Error('sense xarxa'));
    await cancel();
    await wait(UNDO_MS);
    expect(screen.getByText(t('ds.submitFailed'))).toBeTruthy();
    expect(screen.getByTestId('renovation-r4')).toBeTruthy();
  });

  it('si l\'app passa a segon pla s\'envia de seguida, i abans qui s\'havia tret', async () => {
    const order: string[] = [];
    const kick = jest.spyOn(renovationRepository, 'removeParticipant').mockImplementation(async () => { await Promise.resolve(); order.push('kick'); return (await renovationRepository.getById('r4'))!; });
    remove.mockImplementation(async () => { order.push('cancel'); });
    await press('see-people');
    await tap('nuria');
    await wait(READ_MS);
    await tap('nuria');
    await cancel();
    await act(async () => { void sendPendingRemovals(); });
    await wait(500);
    expect(kick).toHaveBeenCalledTimes(1);
    expect(order).toEqual(['kick', 'cancel']);
  });
});
