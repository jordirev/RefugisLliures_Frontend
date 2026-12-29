import { act, renderHook } from '@testing-library/react-native';
import { useTwoTaps } from '../../../features/shared/useTwoTaps';

let mockBlur: () => void = () => undefined;
jest.mock('@react-navigation/native', () => ({ useFocusEffect: (effect: () => () => void) => { mockBlur = effect(); } }));

it('obrir una altra pantalla a sobre, sense tancar aquesta, ho anul·la', async () => {
  const { result } = await renderHook(() => useTwoTaps());
  await act(async () => { result.current.tap('a', 'Segur?'); });
  expect(result.current.armed).toBe('a');
  await act(async () => mockBlur());
  expect(result.current.armed).toBeNull();
});
