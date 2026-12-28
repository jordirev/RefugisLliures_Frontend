import { act, renderHook } from '@testing-library/react-native';
import { UNDO_MS, useUndoableRemoval } from '../../../features/shared/useUndoableRemoval';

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
