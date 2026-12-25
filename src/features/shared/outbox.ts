/**
 * Bústia de sortida: el que s'escriu sense cobertura es desa al telèfon i s'envia en tornar-ne a tenir.
 * Només accepta el que no depèn de res més: textos, visites, refugis visitats, preferits, canvis d'una fitxa i refugis nous.
 * No s'hi perd mai res: el que el servidor rebutja, o el que falla massa cops, s'hi queda marcat fins que algú el torna a enviar o el descarta.
 */
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import type { QueryClient } from '@tanstack/react-query';
import type { Location } from '../../models';
import type { RefugeForm } from '../proposals/refugeDraft';
import { doubtRepository, experienceRepository, NO_NETWORK_CODE, proposalRepository, sessionRepository, userRepository, visitRepository, type CreateExperienceInput } from '../../repositories';

export type OutboxJob =
  | { kind: 'doubt'; refugeId: string; message: string }
  | { kind: 'answer'; refugeId: string; doubtId: string; message: string }
  | { kind: 'experience'; refugeId: string; input: CreateExperienceInput }
  /** `change`: ja s'hi havia apuntat i en canvia el nombre de persones. */
  | { kind: 'visit'; refugeId: string; date: string; people: number; change?: boolean }
  | { kind: 'visited'; refugeId: string; date: string }
  | { kind: 'favourite'; refugeId: string; on: boolean }
  | { kind: 'correction'; refugeId: string; payload: Partial<Location>; comment: string }
  | { kind: 'refuge'; payload: Location; comment?: string; form: RefugeForm };

const KEY = '@refugis_outbox';
const OWNER_KEY = '@refugis_last_uid';
const MAX_ATTEMPTS = 5;
/** Amb mala cobertura el telèfon diu que té connexió i no avisa quan millora: s'hi torna cada tant. */
const RETRY_MS = 60_000;

interface Entry {
  id: string;
  job: OutboxJob;
  attempts: number;
  /** Compte que ho va escriure. Buit si encara no n'hi havia entrat cap: ho enviarà el primer que entri. */
  uid: string;
  failed?: boolean;
  /** S'ha provat d'enviar i no se sap si ha arribat. */
  tried?: boolean;
  error?: { code?: string; message?: string };
}
export type Unsent = Pick<Entry, 'id' | 'job' | 'error'> & { failed: boolean };

const senders: { [K in OutboxJob['kind']]: (job: Extract<OutboxJob, { kind: K }>, uid: string) => Promise<unknown> } = {
  doubt: (job) => doubtRepository.create({ refuge_id: job.refugeId, message: job.message }),
  answer: (job) => doubtRepository.answer(job.doubtId, job.message),
  experience: (job) => experienceRepository.create(job.input),
  visit: (job) => (job.change ? visitRepository.update(job.refugeId, job.date, job.people) : visitRepository.create(job.refugeId, job.date, job.people)),
  visited: (job, uid) => userRepository.addVisited(uid, job.refugeId, job.date),
  favourite: (job, uid) => (job.on ? userRepository.addFavourite(uid, job.refugeId) : userRepository.removeFavourite(uid, job.refugeId)),
  correction: (job) => proposalRepository.proposeUpdate(job.refugeId, job.payload, job.comment),
  refuge: (job) => proposalRepository.proposeCreate(job.payload, job.comment),
};
const send = (job: OutboxJob, uid: string) => (senders[job.kind] as (job: OutboxJob, uid: string) => Promise<unknown>)(job, uid);

/** D'aquestes coses només compta l'última: apuntar-se dues vegades a la mateixa nit no són dues visites. */
const subjectOf = (job: OutboxJob) =>
  job.kind === 'favourite' || job.kind === 'visited' ? `${job.kind}:${job.refugeId}` : job.kind === 'visit' ? `visit:${job.refugeId}:${job.date}` : null;

// Avisos: `changed` quan canvia el que hi ha pendent, i `finished` quan s'ha provat d'enviar
type Outcome = { sent: number; failed: number };
const changed = new Set<() => void>();
const finished = new Set<(outcome: Outcome) => void>();
const subscribe = <T,>(set: Set<T>, listener: T) => {
  set.add(listener);
  return () => { set.delete(listener); };
};
export const onOutboxChange = (listener: () => void) => subscribe(changed, listener);
export const onOutboxFlushed = (listener: (outcome: Outcome) => void) => subscribe(finished, listener);

// L'últim compte que ha entrat. Sense sessió, el que s'escriu és seu i s'enviarà quan torni.
let lastUid: string | undefined;
const loadOwner = async () => { lastUid ??= (await AsyncStorage.getItem(OWNER_KEY).catch(() => null)) ?? ''; };
const signedIn = () => sessionRepository.currentUser()?.uid ?? '';
const owner = () => signedIn() || lastUid || '';

// L'última lectura: qui obre un refugi des de la llista el té a l'instant
let known: Entry[] = [];
const read = async (): Promise<Entry[]> => {
  try {
    known = (JSON.parse((await AsyncStorage.getItem(KEY)) ?? '[]') as Entry[]).map((entry, index) => ({ ...entry, id: entry.id ?? `old-${index}` }));
  } catch {
    known = [];
  }
  return known;
};
const write = async (entries: Entry[]) => {
  await AsyncStorage.setItem(KEY, JSON.stringify(entries));
  known = entries;
  changed.forEach((notify) => notify());
};

// Una sola operació alhora: dues lectures creuades perdrien una entrada.
let queue: Promise<unknown> = Promise.resolve();
const locked = <T,>(work: () => Promise<T>): Promise<T> => {
  const next = queue.then(work, work);
  queue = next.catch(() => undefined);
  return next;
};

let made = 0;
const newId = () => `${Date.now()}-${(made += 1)}`;

/** Ho desa al telèfon. `tried`: ja s'ha provat d'enviar i potser ha arribat. Torna l'id. */
export const enqueue = (job: OutboxJob, tried = false) => locked(async () => {
  await loadOwner();
  const entries = await read();
  const uid = owner();
  const subject = subjectOf(job);
  const previous = subject ? entries.find((entry) => entry.uid === uid && subjectOf(entry.job) === subject) : undefined;
  const others = entries.filter((entry) => entry !== previous);
  const id = newId();
  // Posar i treure un preferit abans d'enviar-ho deixa les coses com estaven
  const isUndone = previous?.job.kind === 'favourite' && job.kind === 'favourite' && previous.job.on !== job.on && !previous.tried && !previous.attempts && !tried;
  await write(isUndone ? others : [...others, { id, job, attempts: 0, uid, ...(tried ? { tried } : null) }]);
  retryLater();
  return id;
});
export const pendingCount = async () => (await read()).length;

const visible = (entries: Entry[]): Unsent[] => {
  const uid = owner();
  return entries.flatMap(({ id, job, uid: by, failed, error }) => (by === uid || !by ? [{ id, job, error, failed: !!failed }] : []));
};
/** El que aquest compte ha escrit i encara no és al servidor. */
export const unsent = async () => {
  await loadOwner();
  return visible(await read());
};
export const queuedRefuge = (id?: string) => {
  const found = visible(known).find((item) => item.id === id);
  return found?.job.kind === 'refuge' ? { id: found.id, form: found.job.form } : undefined;
};
/** El treu de la bústia. Torna com desfer-ho. */
export const discard = (id: string) => locked(async () => {
  const entries = await read();
  const removed = entries.filter((entry) => entry.id === id);
  if (removed.length) await write(entries.filter((entry) => entry.id !== id));
  return () => locked(async () => write([...(await read()), ...removed]));
});
/** S'ha enviat directament: si n'hi havia una versió anterior pendent, ja no ha de sortir. */
export const supersede = (job: OutboxJob) => locked(async () => {
  const subject = subjectOf(job);
  if (!subject) return;
  const uid = owner();
  const entries = await read();
  const left = entries.filter((entry) => entry.uid !== uid || subjectOf(entry.job) !== subject);
  if (left.length !== entries.length) await write(left);
});
/** El compte s'ha eliminat: el que hi havia pendent ja no és de ningú. */
export const forgetAccount = (uid: string) => locked(async () => {
  await write((await read()).filter((entry) => entry.uid !== uid));
  lastUid = '';
  await AsyncStorage.removeItem(OWNER_KEY);
});

/** El missatge no ha arribat al servidor, o no se sap: no és culpa del que s'ha escrit. */
export const isNoNetwork = (error: any) => error?.code === NO_NETWORK_CODE;
/** Un 4xx no s'arregla tornant-hi: es marca perquè algú ho miri i no bloqueja la resta. */
const isRejected = (error: any) => typeof error?.status === 'number' && error.status >= 400 && error.status < 500 && error.status !== 401 && error.status !== 429;

export const flush = (client: QueryClient) =>
  locked(async () => {
    const uid = signedIn();
    let entries = await read();
    const outcome = { sent: 0, failed: 0 };
    // El que va escriure un altre compte espera que aquest compte torni, i el que ha fallat, que algú el revisi
    const mine = uid ? entries.filter((entry) => (entry.uid === uid || !entry.uid) && !entry.failed) : [];
    for (const entry of mine) {
      // La sessió pot canviar mentre s'envia l'anterior: la resta espera que aquest compte torni
      if (signedIn() !== uid) break;
      const update = (change: Partial<Entry>) => entries.map((item) => (item.id === entry.id ? { ...item, uid, ...change } : item));
      let isCut = false;
      try {
        await send(entry.job, uid);
        entries = entries.filter((item) => item.id !== entry.id);
        outcome.sent += 1;
      } catch (error: any) {
        isCut = isNoNetwork(error);
        if (isCut) entries = update({ tried: true });
        else if (!isRejected(error) && entry.attempts + 1 < MAX_ATTEMPTS) entries = update({ attempts: entry.attempts + 1 });
        else {
          entries = update({ failed: true, error: isRejected(error) ? { code: error.code, message: error.message } : undefined });
          outcome.failed += 1;
        }
      }
      // Es desa a cada pas: si l'app es tanca a mitges, el que ja s'ha enviat no es torna a enviar
      await write(entries);
      if (isCut) break;
    }
    if (outcome.sent > 0) ['doubts', 'experiences', 'refugeVisits', 'users', 'proposals'].forEach((key) => client.invalidateQueries({ queryKey: [key] }));
    if (outcome.sent || outcome.failed) finished.forEach((notify) => notify(outcome));
    retryLater();
    return outcome.sent;
  });

// Només hi ha qui enviï mentre l'app és oberta
let trySend: (() => Promise<unknown>) | undefined;
let timer: ReturnType<typeof setTimeout> | undefined;
function retryLater() {
  clearTimeout(timer);
  if (trySend && signedIn() && visible(known).some((item) => !item.failed)) timer = setTimeout(() => void trySend?.(), RETRY_MS);
}

/** Tornar a enviar una cosa que havia fallat, o no esperar més. */
export const retry = async (id: string) => {
  await locked(async () => write((await read()).map((entry) => (entry.id === id ? { ...entry, failed: false, attempts: 0, error: undefined } : entry))));
  await trySend?.();
};

/** Envia el que quedi pendent en obrir l'app o tornar-hi, i cada cop que torna la connexió. */
export function startOutbox(client: QueryClient): () => void {
  const attempt = () => flush(client).catch(() => undefined);
  trySend = attempt;
  const stopNetwork = NetInfo.addEventListener((state) => {
    if (state.isConnected) void attempt();
  });
  const foreground = AppState.addEventListener('change', (state) => {
    if (state === 'active') void attempt();
  });
  const stopSession = sessionRepository.onChange((user) => {
    if (user) {
      lastUid = user.uid;
      AsyncStorage.setItem(OWNER_KEY, user.uid).catch(() => undefined);
      void attempt();
    }
    changed.forEach((notify) => notify());
  });
  return () => {
    trySend = undefined;
    clearTimeout(timer);
    stopNetwork();
    foreground?.remove();
    stopSession();
  };
}

export async function isOffline(): Promise<boolean> {
  return (await NetInfo.fetch()).isConnected === false;
}
