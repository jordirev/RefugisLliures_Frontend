import { mockNavigation, renderScreen } from '../../testHelpers/renderScreen';
import { t } from '../../testHelpers/realCatalan';
import { isolateTests, press, seeText, wait, WAIT } from '../../testHelpers/actions';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { RenovationScreen, RenovationsScreen } from '../../../features/renovations';
import { UNDO_MS } from '../../../features/shared/useUndoableRemoval';
import { ME } from '../../../repositories/mock/seed';
import { renovationRepository } from '../../../repositories';

isolateTests();

const openJoined = async () => {
  const leave = jest.spyOn(renovationRepository, 'removeParticipant');
  const join = jest.spyOn(renovationRepository, 'join');
  await renovationRepository.join('r2');
  join.mockClear();
  await renderScreen(RenovationScreen, { id: 'r2' });
  await screen.findByTestId('renovation-joined', {}, WAIT);
  jest.useFakeTimers();
  return { leave, join };
};
const isJoined = async () => (await renovationRepository.getById('r2'))!.participants_uids!.includes(ME);
const afterwards = async () => { jest.useRealTimers(); return isJoined(); };

describe('No hi podré anar', () => {
  afterEach(async () => {
    jest.useRealTimers();
    if (await isJoined()) await renovationRepository.removeParticipant('r2', ME);
  });

  it('torna a la llista a l\'instant i només ho envia, un sol cop, quan ja no es pot desfer', async () => {
    const { leave } = await openJoined();
    const button = screen.getByTestId('leave-renovation');
    await act(async () => { fireEvent.press(button); fireEvent.press(button); });
    expect(mockNavigation.popTo).toHaveBeenCalledWith('Tabs', { screen: 'Renovations', params: { list: 'all' } });
    expect(screen.getByText(t('reform.left'))).toBeTruthy();
    expect(screen.getByText(t('ds.undo'))).toBeTruthy();
    expect(screen.queryByTestId('open-group')).toBeNull();
    await wait(UNDO_MS - 100);
    expect(leave).not.toHaveBeenCalled();
    await wait(2000);
    expect(leave.mock.calls).toEqual([['r2', ME]]);
    expect(screen.getByTestId('renovation-visitor')).toBeTruthy();
    expect(await afterwards()).toBe(false);
  });

  it('desfer-ho el deixa apuntat com estava, sense enviar res', async () => {
    const { leave, join } = await openJoined();
    await press('leave-renovation');
    await act(async () => { fireEvent.press(screen.getByText(t('ds.undo'))); });
    expect(screen.getByTestId('renovation-joined')).toBeTruthy();
    await wait(UNDO_MS * 2);
    expect(leave).not.toHaveBeenCalled();
    expect(join).not.toHaveBeenCalled();
    expect(await afterwards()).toBe(true);
  });

  it('tornar-s\'hi a apuntar abans que s\'enviï és el mateix que desfer-ho: qui organitza no rep cap avís', async () => {
    const { leave, join } = await openJoined();
    await press('leave-renovation');
    await press('join-renovation');
    expect(screen.getByTestId('renovation-joined')).toBeTruthy();
    expect(screen.queryByText(t('ds.undo'))).toBeNull();
    await wait(UNDO_MS * 2);
    expect(leave).not.toHaveBeenCalled();
    expect(join).not.toHaveBeenCalled();
    expect(await afterwards()).toBe(true);
  });

  it('s\'envia encara que se\'n vagi de la pantalla', async () => {
    const { leave } = await openJoined();
    await press('leave-renovation');
    await screen.unmount();
    await wait(UNDO_MS + 100);
    expect(leave.mock.calls).toEqual([['r2', ME]]);
  });

  it('si no es pot enviar, ho diu i segueix apuntat', async () => {
    const { leave } = await openJoined();
    leave.mockRejectedValueOnce(new Error('sense xarxa'));
    await press('leave-renovation');
    await wait(UNDO_MS + 100);
    expect(screen.getByText(t('ds.submitFailed'))).toBeTruthy();
    expect(screen.getByTestId('renovation-joined')).toBeTruthy();
    expect(await afterwards()).toBe(true);
  });

  it('mentre es pot desfer, la llista ja no diu que hi va ni el compta', async () => {
    await openJoined();
    await press('leave-renovation');
    await screen.unmount();
    await renderScreen(RenovationsScreen, { list: 'all' });
    await wait(500);
    const label = () => screen.getByTestId('renovation-r2').props.accessibilityLabel;
    expect(label()).toContain(t('reform.people', { count: 3 }));
    expect(label()).not.toContain(t('reform.joined'));
    expect(screen.queryByText(t('reform.sectionJoined'))).toBeNull();
    await wait(UNDO_MS);
  });

  it('si falla, torna a demanar com està la reforma', async () => {
    const { leave } = await openJoined();
    leave.mockRejectedValueOnce(new Error('x'));
    const get = jest.spyOn(renovationRepository, 'getById');
    await press('leave-renovation');
    get.mockClear();
    await wait(UNDO_MS + 2000);
    expect(leave).toHaveBeenCalledTimes(1);
    expect(get).toHaveBeenCalledWith('r2');
    expect(screen.getByText(t('ds.submitFailed'))).toBeTruthy();
  });

  it('tornar-s\'hi a apuntar mentre s\'envia la baixa espera que acabi', async () => {
    const without = (await renovationRepository.getById('r2'))!;
    const { leave, join } = await openJoined();
    let finish = () => {};
    leave.mockImplementationOnce(() => new Promise((resolve) => { finish = () => resolve(without); }));
    join.mockResolvedValueOnce(without);
    await press('leave-renovation');
    await wait(UNDO_MS + 10);
    await press('join-renovation');
    await wait(100);
    expect(join).not.toHaveBeenCalled();
    await act(async () => finish());
    await wait(100);
    expect(join).toHaveBeenCalledTimes(1);
  });
});
