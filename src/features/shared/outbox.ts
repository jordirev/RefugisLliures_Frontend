/**
 * Bústia de sortida: el que s'escriu sense cobertura es desa al telèfon i s'envia en tornar-ne a tenir.
 * Només accepta escriptures de text que no depenen de res més: dubtes, respostes, experiències, visites, refugis visitats, canvis d'una fitxa i refugis nous.
 * Un refugi nou no s'abandona mai: si no es pot enviar, es queda aquí fins que qui l'ha escrit el revisa o el descarta.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import type { QueryClient } from '@tanstack/react-query';
import type { Location } from '../../models';
import type { RefugeForm } from '../proposals/refugeDraft';
import { doubtRepository, experienceRepository, proposalRepository, sessionRepository, userRepository, visitRepository, type CreateExperienceInput } from '../../repositories';

export type OutboxJob =
  | { kind: 'doubt'; refugeId: string; message: string }
  | { kind: 'answer'; refugeId: string; doubtId: string; message: string }
  | { kind: 'experience'; refugeId: string; input: CreateExperienceInput }
  | { kind: 'visit'; refugeId: string; date: string; people: number }
  | { kind: 'visited'; refugeId: string; date: string }
  | { kind: 'correction'; refugeId: string; payload: Partial<Location>; comment: string }
  | { kind: 'refuge'; payload: Location; comment?: string; form: RefugeForm };

const KEY = '@refugis_outbox';
const MAX_ATTEMPTS = 5;
interface Entry { id?: string; job: OutboxJob; attempts: number; uid: string; failed?: boolean }
export interface QueuedRefuge { id: string; failed: boolean; form: RefugeForm }
const currentUid = () => sessionRepository.currentUser()?.uid ?? '';

const senders: { [K in OutboxJob['kind']]: (job: Extract<OutboxJob, { kind: K }>, uid: string) => Promise<unknown> } = {
  doubt: (job) => doubtRepository.create({ refuge_id: job.refugeId, message: job.message }),
  answer: (job) => doubtRepository.answer(job.doubtId, job.message),
  experience: (job) => experienceRepository.create(job.input),
  visit: (job) => visitRepository.create(job.refugeId, job.date, job.people),
  visited: (job, uid) => userRepository.addVisited(uid, job.refugeId, job.date),
  correction: (job) => proposalRepository.proposeUpdate(job.refugeId, job.payload, job.comment),
  refuge: (job) => proposalRepository.proposeCreate(job.payload, job.comment),
};
const send = (job: OutboxJob, uid: string) => (senders[job.kind] as (job: OutboxJob, uid: string) => Promise<unknown>)(job, uid);

// L'última lectura: qui obre un refugi des de la llista el té a l'instant
let known: Entry[] = [];
const listeners = new Set<() => void>();
const read = async (): Promise<Entry[]> => {
  try {
    known = JSON.parse((await AsyncStorage.getItem(KEY)) ?? '[]');
  } catch {
    known = [];
  }
  return known;
};
const write = async (entries: Entry[]) => {
  await AsyncStorage.setItem(KEY, JSON.stringify(entries));
  known = entries;
  listeners.forEach((notify) => notify());
};
export const onOutboxChange = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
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
export const enqueue = (job: OutboxJob) => locked(async () => write([...(await read()), { id: newId(), job, attempts: 0, uid: currentUid() }]));
export const pendingCount = async () => (await read()).length;

const refugesIn = (entries: Entry[]): QueuedRefuge[] =>
  entries.flatMap(({ id, job, uid, failed }) => (id && job.kind === 'refuge' && uid === currentUid() ? [{ id, failed: !!failed, form: job.form }] : []));
/** Els refugis nous d'aquest compte que encara no són al servidor. */
export const queuedRefuges = async () => refugesIn(await read());
export const queuedRefuge = (id?: string) => refugesIn(known).find((item) => item.id === id);
/** El treu de la bústia. Torna com desfer-ho. */
export const discard = (id: string) => locked(async () => {
  const entries = await read();
  const removed = entries.filter((entry) => entry.id === id);
  await write(entries.filter((entry) => entry.id !== id));
  return () => locked(async () => write([...(await read()), ...removed]));
});
/** El que un compte tenia per enviar, quan el compte s'esborra. */
export const forgetOutbox = (uid: string) => locked(async () => write((await read()).filter((entry) => entry.uid !== uid)));

/** Un 4xx no s'arregla tornant-hi: s'abandona perquè no bloquegi la resta. */
const isRejected = (error: any) => typeof error?.status === 'number' && error.status >= 400 && error.status < 500 && error.status !== 401 && error.status !== 429;

export const flush = (client: QueryClient) =>
  locked(async () => {
    const entries = await read();
    if (entries.length === 0) return 0;
    const remaining: Entry[] = [];
    let sent = 0;
    const uid = currentUid();
    for (const entry of entries) {
      // El que va escriure un altre compte espera que aquest compte torni, i el que ha fallat, que algú el revisi.
      // Es torna a mirar a cada enviament: la sessió pot canviar mentre s'envia l'anterior
      if (!uid || entry.uid !== uid || entry.failed || currentUid() !== uid) {
        remaining.push(entry);
        continue;
      }
      try {
        await send(entry.job, uid);
        sent += 1;
      } catch (error) {
        if (!isRejected(error) && entry.attempts + 1 < MAX_ATTEMPTS) remaining.push({ ...entry, attempts: entry.attempts + 1 });
        else if (entry.job.kind === 'refuge') remaining.push({ ...entry, failed: true });
      }
    }
    await write(remaining);
    if (sent > 0) ['doubts', 'experiences', 'refugeVisits', 'users', 'proposals'].forEach((key) => client.invalidateQueries({ queryKey: [key] }));
    return sent;
  });

/** Envia el que quedi pendent en obrir l'app i cada cop que torna la connexió. */
export function startOutbox(client: QueryClient): () => void {
  const trySend = () => flush(client).catch(() => undefined);
  const stopNetwork = NetInfo.addEventListener((state) => {
    if (state.isConnected) void trySend();
  });
  const stopSession = sessionRepository.onChange((user) => {
    if (user) void trySend();
  });
  return () => {
    stopNetwork();
    stopSession();
  };
}

export async function isOffline(): Promise<boolean> {
  return (await NetInfo.fetch()).isConnected === false;
}
