import { useState } from 'react';

/** Un cop resolta, una cosa desapareix de la llista mentre la pantalla encara s'està tancant: es recorda l'última. */
export function useLastSeen<T>(current: T | undefined): T | undefined {
  const [last, setLast] = useState(current);
  if (current && current !== last) setLast(current);
  return current ?? last;
}
