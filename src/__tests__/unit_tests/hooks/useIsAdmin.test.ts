/** Qui veu les eines d'administració: ningú fins que se sap, i mai per culpa d'un error. */
import { act, renderHook } from '@testing-library/react-native';
import { useAuth } from '../../../contexts/AuthContext';
import { useAdminState, useIsAdmin } from '../../../hooks/useIsAdmin';
import { sessionRepository } from '../../../repositories';

jest.mock('../../../contexts/AuthContext', () => ({ useAuth: jest.fn() }));
jest.mock('../../../repositories', () => ({ sessionRepository: { isAdmin: jest.fn() } }));

const isAdmin = sessionRepository.isAdmin as jest.Mock;
const settle = () => act(async () => undefined);

it('sense sessió no ho és, i no es pregunta', async () => {
  isAdmin.mockClear();
  (useAuth as jest.Mock).mockReturnValue({ firebaseUser: null });
  const { result } = await renderHook(() => useAdminState());
  expect(result.current).toBe(false);
  expect(isAdmin).not.toHaveBeenCalled();
});

it('si no es pot comprovar, no ho és', async () => {
  const marta = { firebaseUser: { uid: 'marta' } };
  (useAuth as jest.Mock).mockReturnValue(marta);
  isAdmin.mockRejectedValue(new Error('sense connexió'));
  const { result } = await renderHook(() => ({ state: useAdminState(), admin: useIsAdmin() }));
  await settle();
  expect(result.current).toEqual({ state: false, admin: false });
});

it('en canviar de compte, el que se sabia de l\'anterior ja no val', async () => {
  const [marta, pau] = ['marta', 'pau'].map((uid) => ({ firebaseUser: { uid } }));
  (useAuth as jest.Mock).mockReturnValue(marta);
  isAdmin.mockResolvedValue(true);
  const { result, rerender } = await renderHook(() => useAdminState());
  await settle();
  expect(result.current).toBe(true);
  let answer: (admin: boolean) => void = () => undefined;
  isAdmin.mockReturnValue(new Promise((resolve) => { answer = resolve; }));
  (useAuth as jest.Mock).mockReturnValue(pau);
  await rerender(undefined);
  expect(result.current).toBeUndefined();
  await act(async () => { answer(false); });
  expect(result.current).toBe(false);
});
