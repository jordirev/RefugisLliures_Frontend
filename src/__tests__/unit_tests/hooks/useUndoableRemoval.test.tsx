import { act, renderHook } from '@testing-library/react-native';
import { AppState, type AppStateStatus } from 'react-native';
import { forgetPendingRemovals, removalSent, startSendingRemovals, UNDO_MS, useUndoableRemoval } from '../../../features/shared/useUndoableRemoval';

const mockShow = jest.fn();
jest.mock('../../../design-system', () => ({ useSnackbar: () => ({ show: mockShow }) }));
jest.mock('../../../hooks/useTranslation', () => ({ useTranslation: () => ({ t: (key: string) => key }) }));

describe('useUndoableRemoval', () => {
  beforeEach(() => { jest.useFakeTimers(); mockShow.mockClear(); });
  afterEach(() => jest.useRealTimers());
  const later = (ms: number) => act(async () => { await jest.advanceTimersByTimeAsync(ms); });

  it('treure dos cops el mateix l\'envia un sol cop, i desfer-ho ho atura del tot', async () => {
    const { result } = await renderHook(() => useUndoableRemoval());
    const action = jest.fn().mockResolvedValue(undefined);
    await act(async () => { result.current.remove('a', 'fet', action); result.current.remove('a', 'fet', action); });
    await act(async () => { expect(result.current.restore('a')).toBe(true); });
    await later(UNDO_MS * 2);
    expect(action).not.toHaveBeenCalled();
    await act(async () => { result.current.remove('a', 'fet', action); result.current.remove('a', 'fet', action); });
    await later(UNDO_MS * 2);
    expect(action).toHaveBeenCalledTimes(1);
  });

  it('en passar a segon pla s\'envia de seguida, un sol cop, i l\'avís de desfer marxa', async () => {
    let change: (state: AppStateStatus) => void = () => undefined;
    const stop = jest.fn();
    const listen = jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, listener) => { change = listener as typeof change; return { remove: stop } as never; });
    const closeNotice = jest.fn();
    mockShow.mockReturnValue(closeNotice);
    const end = startSendingRemovals();
    const { result } = await renderHook(() => useUndoableRemoval());
    const action = jest.fn().mockResolvedValue(undefined);
    await act(async () => { result.current.remove('c', 'fet', action); });
    await act(async () => change('inactive'));
    expect(action).not.toHaveBeenCalled();
    await act(async () => change('background'));
    expect(action).toHaveBeenCalledTimes(1);
    expect(closeNotice).toHaveBeenCalled();
    expect(result.current.restore('c')).toBe(false);
    await later(UNDO_MS * 2);
    expect(action).toHaveBeenCalledTimes(1);
    end();
    expect(stop).toHaveBeenCalled();
    listen.mockRestore();
    mockShow.mockReset();
  });

  it('en canviar de compte no s\'envia res del compte d\'abans', async () => {
    const { result } = await renderHook(() => useUndoableRemoval());
    const action = jest.fn().mockResolvedValue(undefined);
    await act(async () => { result.current.remove('d', 'fet', action); });
    await act(async () => forgetPendingRemovals());
    await later(UNDO_MS * 2);
    expect(action).not.toHaveBeenCalled();
    expect(result.current.hidden.has('d')).toBe(false);
  });

  it('qui espera un enviament en curs sap si ha anat bé', async () => {
    const { result } = await renderHook(() => useUndoableRemoval());
    await act(async () => { result.current.remove('e', 'fet', () => new Promise((_, reject) => setTimeout(() => reject(new Error('x')), 1000))); });
    await later(UNDO_MS + 1);
    const sent = removalSent('e');
    await later(1000);
    expect(await sent).toBe(false);
    expect(await removalSent('e')).toBe(true);
  });

  it('quan ja s\'està enviant no es pot desfer, i segueix amagat fins que acaba', async () => {
    const { result } = await renderHook(() => useUndoableRemoval());
    let finish = () => {};
    await act(async () => { result.current.remove('b', 'fet', () => new Promise<void>((resolve) => { finish = resolve; })); });
    await later(UNDO_MS + 1);
    await act(async () => { expect(result.current.restore('b')).toBe(false); });
    expect(result.current.hidden.has('b')).toBe(true);
    await act(async () => finish());
    expect(result.current.hidden.has('b')).toBe(false);
  });
});
