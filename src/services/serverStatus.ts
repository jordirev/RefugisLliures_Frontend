import NetInfo from '@react-native-community/netinfo';
import { NO_NETWORK_CODE } from './apiErrors';

export type ServerState = 'ok' | 'down' | 'offline';

export const PATIENCE = 20_000;
const CHECK_LIMIT = 15_000;
const CHECK_AGAIN = 15_000;
const CHECK_SOON = 3_000;

let state: ServerState = 'ok';
let isUp: (() => Promise<boolean>) | null = null;
let checking = false;
let silences = 0;
let next: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function set(value: ServerState) {
  if (state === value) return;
  state = value;
  listeners.forEach((listener) => listener());
}

function plan(wait: number) {
  clearTimeout(next);
  next = setTimeout(() => { next = undefined; void check(); }, wait);
}

function worked() {
  silences = 0;
  clearTimeout(next);
  next = undefined;
  set('ok');
}

async function answer(ask: () => Promise<boolean>): Promise<boolean> {
  let limit: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([ask(), new Promise<never>((_, reject) => { limit = setTimeout(() => reject(new Error('sense resposta')), CHECK_LIMIT); })]);
  } finally {
    clearTimeout(limit);
  }
}

async function check() {
  if (!isUp || checking) return;
  const asked = isUp;
  checking = true;
  try {
    const up = await answer(asked);
    if (isUp !== asked) return;
    if (up) worked();
    else { set('down'); plan(CHECK_AGAIN); }
  } catch {
    const net = await NetInfo.refresh().catch(() => null);
    if (isUp !== asked) return;
    if (!net?.isConnected) { silences = 0; set('offline'); return; }
    if (net.isInternetReachable === false) { silences = 0; set('offline'); plan(CHECK_AGAIN); return; }
    if (net.isInternetReachable) silences += 1;
    if (silences >= 2) { set('down'); plan(CHECK_AGAIN); } else plan(CHECK_SOON);
  } finally {
    checking = false;
  }
}

function suspect() {
  if (!next) void check();
}

export const serverStatus = {
  get: () => state,
  subscribe: (listener: () => void) => {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  },
  start: (ask: () => Promise<boolean>) => {
    isUp = ask;
    return () => { isUp = null; checking = false; worked(); };
  },
  suspect,
  watch: <T>(work: Promise<T>, hasFailed: (result: T) => boolean = () => false): Promise<T> => {
    if (!isUp) return work;
    const slow = setTimeout(suspect, PATIENCE);
    work.then(
      (result) => { clearTimeout(slow); if (hasFailed(result)) suspect(); else worked(); },
      (error) => { clearTimeout(slow); if (error?.code === NO_NETWORK_CODE) suspect(); },
    );
    return work;
  },
};
