import { renderHook } from '@testing-library/react-native';
import { useLastSeen } from '../../../features/shared/useLastSeen';

it('conserva el que ja no hi és, però no per a un altre id', async () => {
  type Props = { current?: string; id: string };
  const { result, rerender } = await renderHook(({ current, id }: Props) => useLastSeen(current, id), { initialProps: { current: 'a', id: '1' } as Props });
  expect(result.current).toBe('a');
  await rerender({ id: '1' });
  expect(result.current).toBe('a');
  await rerender({ id: '2' });
  expect(result.current).toBeUndefined();
  await rerender({ current: 'b', id: '2' });
  await rerender({ id: '2' });
  expect(result.current).toBe('b');
});
