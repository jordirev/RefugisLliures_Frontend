import { useState } from 'react';

export function useLastSeen<T>(current: T | undefined): T | undefined {
  const [last, setLast] = useState(current);
  if (current && current !== last) setLast(current);
  return current ?? last;
}
