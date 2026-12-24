/**
 * Bústia de sortida: el que s'escriu sense cobertura es desa al telèfon i s'envia en tornar-ne a tenir.
 * Només accepta escriptures de text que no depenen de res més: dubtes, respostes, experiències, visites, refugis visitats i canvis d'una fitxa.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import type { QueryClient } from '@tanstack/react-query';
import type { Location } from '../../models';
import { doubtRepository, experienceRepository, proposalRepository, sessionRepository, userRepository, visitRepository, type CreateExperienceInput } from '../../repositories';

export type OutboxJob =
  | { kind: 'doubt'; refugeId: string; message: string }
  | { kind: 'answer'; refugeId: string; doubtId: string; message: string }
  | { kind: 'experience'; refugeId: string; input: CreateExperienceInput }
  | { kind: 'visit'; refugeId: string; date: string; people: number }
  | { kind: 'visited'; refugeId: string; date: string }
  | { kind: 'correction'; refugeId: string; payload: Partial<Location>; comment: string };

const KEY = '@refugis_outbox';
const MAX_ATTEMPTS = 5;
interface Entry { job: OutboxJob; attempts: number; uid: string }
const currentUid = () => sessionRepository.currentUser()?.uid ?? '';

const senders: { [K in OutboxJob['kind']]: (job: Extract<OutboxJob, { kind: K }>, uid: string) => Promise<unknown> } = {
  doubt: (job) => doubtRepository.create({ refuge_id: job.refugeId, message: job.message }),
  answer: (job) => doubtRepository.answer(job.doubtId, job.message),
  experience: (job) => experienceRepository.create(job.input),
  visit: (job) => visitRepository.create(job.refugeId, job.date, job.people),
  visited: (job, uid) => userRepository.addVisited(uid, job.refugeId, job.date),
  correction: (job) => proposalRepository.proposeUpdate(job.refugeId, job.payload, job.comment),
};
const send = (job: OutboxJob, uid: string) => (senders[job.kind] as (job: OutboxJob, uid: string) => Promise<unknown>)(job, uid);

const read = async (): Promise<Entry[]> => {
  try {
    return JSON.parse((await AsyncStorage.getItem(KEY)) ?? '[]');
  } catch {
    return [];
  }
};
const write = (entries: Entry[]) => AsyncStorage.setItem(KEY, JSON.stringify(entries));

// Una sola operació alhora: dues lectures creuades perdrien una entrada.
let queue: Promise<unknown> = Promise.resolve();
const locked = <T,>(work: () => Promise<T>): Promise<T> => {
  const next = queue.then(work, work);
  queue = next.catch(() => undefined);
  return next;
};

export const enqueue = (job: OutboxJob) => locked(async () => write([...(await read()), { job, attempts: 0, uid: currentUid() }]));
export const pendingCount = async () => (await read()).length;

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
      // El que va escriure un altre compte espera que aquest compte torni
      if (!uid || entry.uid !== uid) {
        remaining.push(entry);
        continue;
      }
      try {
        await send(entry.job, uid);
        sent += 1;
      } catch (error) {
        if (!isRejected(error) && entry.attempts + 1 < MAX_ATTEMPTS) remaining.push({ ...entry, attempts: entry.attempts + 1 });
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
