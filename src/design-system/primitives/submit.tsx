import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { SUBMIT_TIMEOUT_MS } from '../tokens';

export class SubmitTimeoutError extends Error {
  code = 'timeout';
  constructor() {
    super('timeout');
    this.name = 'SubmitTimeoutError';
  }
}

/** L'error ja s'ha dit a la pantalla: només cal tornar-la a deixar tocar. */
export class SubmitHandledError extends Error {}

export interface SubmitOptions {
  /** Què es fa quan el servidor ha contestat bé (navegar, tancar...). La pantalla ja està desbloquejada. */
  onDone?: (result: any) => void;
  /** Converteix l'error en text. `null` vol dir que la pantalla ja l'ensenya al seu camp. */
  errorText?: (error: any) => string | null;
  /** Límit d'espera. Només es canvia per pujar fitxers, que pot anar per minuts. */
  timeoutMs?: number;
}

interface SubmitState {
  /** Botó que espera el servidor, o `null` si la pantalla es pot tocar. */
  busyId: string | null;
  failedId: string | null;
  error: { timeout: boolean; text: string | null } | null;
  run: (id: string, action: () => Promise<unknown>, options?: SubmitOptions) => void;
}

const idle: SubmitState = { busyId: null, failedId: null, error: null, run: () => undefined };
const SubmitContext = createContext<SubmitState>(idle);

/** Promesa que falla si el servidor no contesta a temps, perquè ningú es quedi tancat sense cobertura. */
export function withTimeout<T>(promise: Promise<T>, ms = SUBMIT_TIMEOUT_MS): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  const limit = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new SubmitTimeoutError()), ms);
  });
  return Promise.race([promise, limit]).finally(() => clearTimeout(timer));
}

/**
 * Estat d'enviament d'una pantalla: només una acció alhora, i mentre dura no es pot tocar res més.
 * `onDone` s'executa després que React hagi desbloquejat la pantalla; si no, el bloqueig
 * del botó d'enrere aturaria la mateixa navegació que ve després d'enviar.
 */
export function useSubmitController(): SubmitState {
  const [state, setState] = useState<Omit<SubmitState, 'run'>>({ busyId: null, failedId: null, error: null });
  const running = useRef(false);
  const mounted = useRef(true);
  const done = useRef<(() => void) | undefined>(undefined);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    if (state.busyId || !done.current) return;
    const callback = done.current;
    done.current = undefined;
    callback();
  }, [state]);

  const run = useCallback<SubmitState['run']>((id, action, options = {}) => {
    if (running.current) return;
    running.current = true;
    setState({ busyId: id, failedId: null, error: null });
    void withTimeout(Promise.resolve().then(action), options.timeoutMs)
      .then((result) => {
        done.current = options.onDone ? () => options.onDone!(result) : undefined;
        if (mounted.current) setState({ busyId: null, failedId: null, error: null });
      })
      .catch((error) => {
        if (!mounted.current) return;
        const timeout = error instanceof SubmitTimeoutError;
        const said = error instanceof SubmitHandledError;
        const text = timeout || said || !options.errorText ? null : options.errorText(error);
        const handled = said || (!timeout && !!options.errorText && text === null);
        setState({ busyId: null, failedId: handled ? null : id, error: handled ? null : { timeout, text } });
      })
      .finally(() => {
        running.current = false;
      });
  }, []);

  return useMemo(() => ({ ...state, run }), [state, run]);
}

export const SubmitProvider = SubmitContext.Provider;
export const useSubmit = () => useContext(SubmitContext);
/** Cert mentre la pantalla espera el servidor. */
export const useScreenBlocked = () => useContext(SubmitContext).busyId !== null;

/** Aïlla una part de la pantalla del bloqueig (per exemple, el botó que ha enviat). */
export function useSubmitOwner(id: string) {
  const submit = useSubmit();
  return { ...submit, isBusy: submit.busyId === id, isBlocked: submit.busyId !== null && submit.busyId !== id };
}
