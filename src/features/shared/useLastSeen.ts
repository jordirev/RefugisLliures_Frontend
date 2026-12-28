import { useState } from 'react';

export function useLastSeen<T>(current: T | undefined, id: string): T | undefined {
  const [last, setLast] = useState({ id, value: current });
  if (last.id !== id || (current && current !== last.value)) setLast({ id, value: current });
  return current ?? (last.id === id ? last.value : undefined);
}
