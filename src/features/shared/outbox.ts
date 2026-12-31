import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import type { QueryClient } from '@tanstack/react-query';
import type { Location } from '../../models';
import { mustWait, TEMPORARILY_BLOCKED_CODE } from '../../services/apiErrors';
import { serverStatus } from '../../services/serverStatus';
import { invalidateMediaQueries } from '../../hooks/mediaInvalidation';
import type { RefugeForm } from '../proposals/refugeDraft';
import { doubtRepository, experienceRepository, mediaRepository, NO_NETWORK_CODE, proposalRepository, sessionRepository, userRepository, visitRepository, type CreateExperienceInput, type PreparedMediaFile } from '../../repositories';

export interface MediaPlace { refugeId: string; experienceId?: string; renovationId?: string }
export const uploadTargetOf = ({ experienceId, renovationId }: MediaPlace) => (experienceId ? 'experience' : renovationId ? 'renovation' : 'refuge');

export type OutboxJob =
  | { kind: 'doubt'; refugeId: string; message: string }
  | { kind: 'answer'; refugeId: string; doubtId: string; message: string }
  | { kind: 'experience'; refugeId: string; input: CreateExperienceInput; files?: PreparedMediaFile[] }
  | ({ kind: 'media'; files: PreparedMediaFile[] } & MediaPlace)
  | { kind: 'visit'; refugeId: string; date: string; people: number; change?: boolean }
  | { kind: 'visited'; refugeId: string; date: string | null }
  | { kind: 'favourite'; refugeId: string; on: boolean }
  | { kind: 'correction'; refugeId: string; payload: Partial<Location>; comment: string }
  | { kind: 'refuge'; payload: Location; comment?: string; completeMissing?: boolean; form: RefugeForm };
type MediaJob = Extract<OutboxJob, { kind: 'media' }>;

const KEY = '@refugis_outbox';
const OWNER_KEY = '@refugis_last_uid';
const MAX_ATTEMPTS = 5;
const RETRY_MS = 60_000;

interface Entry {
  id: string;
  job: OutboxJob;
  attempts: number;
  uid: string;
  failed?: boolean;
  tried?: boolean;
  error?: { code?: string; message?: string };
}
export type Unsent = Pick<Entry, 'id' | 'job' | 'error'> & { failed: boolean; sending: boolean };

export const filesOf = (job: OutboxJob): readonly PreparedMediaFile[] => ('files' in job && job.files) || [];
const allFiles = (entries: readonly Entry[]) => entries.flatMap(({ job }) => filesOf(job));

const senders: { [K in Exclude<OutboxJob['kind'], 'media'>]: (job: Extract<OutboxJob, { kind: K }>, uid: string) => Promise<unknown> } = {
  doubt: (job) => doubtRepository.create({ refuge_id: job.refugeId, message: job.message }),
  answer: (job) => doubtRepository.answer(job.doubtId, job.message),
  experience: (job) => experienceRepository.create(job.input),
  visit: (job) => (job.change ? visitRepository.update(job.refugeId, job.date, job.people) : visitRepository.create(job.refugeId, job.date, job.people)),
  visited: (job, uid) => (job.date ? userRepository.addVisited(uid, job.refugeId, job.date) : userRepository.removeVisited(uid, job.refugeId)),
  favourite: (job, uid) => (job.on ? userRepository.addFavourite(uid, job.refugeId) : userRepository.removeFavourite(uid, job.refugeId)),
  correction: (job) => proposalRepository.proposeUpdate(job.refugeId, job.payload, job.comment),
  refuge: (job) => proposalRepository.proposeCreate(job.payload, job.comment, job.completeMissing),
};
interface Step { next?: OutboxJob; refused?: { job: OutboxJob; code: string } }

function followUp(job: OutboxJob, answer: unknown): OutboxJob | undefined {
  const experienceId = (answer as { experience?: { id: string } } | undefined)?.experience?.id;
  return job.kind === 'experience' && job.files?.length && experienceId ? { kind: 'media', refugeId: job.refugeId, experienceId, files: job.files } : undefined;
}

async function sendFile(job: MediaJob, onProgress: (progress: number) => void): Promise<Step> {
  const { refugeId, experienceId, renovationId } = job;
  const files = job.files.slice(-1);
  const rest = job.files.slice(0, -1);
  const { uploaded, failed, unsent: left, isCut } = await mediaRepository.upload({ target: uploadTargetOf(job), refugeId, experienceId, renovationId, files, onProgress });
  if (left?.length) throw Object.assign(new Error('put_failed'), { code: isCut ? NO_NETWORK_CODE : 'put_failed', job: { ...job, files: [...rest, ...left] } });
  const next = rest.length ? { ...job, files: rest } : undefined;
  return uploaded.length ? { next } : { next, refused: { job: { ...job, files }, code: failed[0]?.reason ?? 'unknown' } };
}

const send = async (job: OutboxJob, uid: string, onProgress: (progress: number) => void): Promise<Step> => {
  if (job.kind === 'media') return sendFile(job, onProgress);
  return { next: followUp(job, await (senders[job.kind] as (job: OutboxJob, uid: string) => Promise<unknown>)(job, uid)) };
};

const subjectOf = (job: OutboxJob) =>
  job.kind === 'favourite' || job.kind === 'visited' ? `${job.kind}:${job.refugeId}` : job.kind === 'visit' ? `visit:${job.refugeId}:${job.date}` : null;

const thingsIn = (job: OutboxJob) => (job.kind === 'media' ? job.files.length : 1 + filesOf(job).length);

export interface Uploading {
  id: string;
  job: OutboxJob;
  current: number;
  total: number;
  progress: number;
  file?: { current: number; total: number; progress: number };
}
type Outcome = { sent: number; failed: number };
const changed = new Set<() => void>();
const tellChanged = () => changed.forEach((notify) => notify());
const finished = new Set<(outcome: Outcome) => void>();
const subscribe = <T,>(set: Set<T>, listener: T) => {
  set.add(listener);
  return () => { set.delete(listener); };
};
export const onOutboxChange = (listener: () => void) => subscribe(changed, listener);
export const onOutboxFlushed = (listener: (outcome: Outcome) => void) => subscribe(finished, listener);

const moved = new Set<() => void>();
export const onUploading = (listener: () => void) => subscribe(moved, listener);
let now: Uploading | null = null;
export const uploading = () => now;
const percentOf = (value: Uploading | null) => value && Math.round(value.progress * 100);
const tellUploading = (next: Uploading | null) => {
  if (now?.id === next?.id && now?.current === next?.current && now?.total === next?.total && percentOf(now) === percentOf(next)) return;
  now = next;
  moved.forEach((notify) => notify());
};

/** Quan els bytes ja hi són, encara falta que el servidor ho comprovi i ho publiqui. */
const SENT_SHARE = 0.95;

let lastUid: string | undefined;
const loadOwner = async () => { lastUid ??= (await AsyncStorage.getItem(OWNER_KEY).catch(() => null)) ?? ''; };
const signedIn = () => sessionRepository.currentUser()?.uid ?? '';
const owner = () => signedIn() || lastUid || '';

let known: Entry[] = [];
const located = (job: OutboxJob): OutboxJob => ('files' in job && job.files ? { ...job, files: job.files.map(mediaRepository.locate) } : job);
const load = async () => (JSON.parse((await AsyncStorage.getItem(KEY)) ?? '[]') as Entry[]).map((entry, index) => ({ ...entry, job: located(entry.job), id: entry.id ?? `old-${index}` }));
const read = async (): Promise<Entry[]> => {
  try {
    known = await load();
  } catch {
    known = [];
  }
  return known;
};
const write = async (entries: Entry[]) => {
  await AsyncStorage.setItem(KEY, JSON.stringify(entries));
  known = entries;
  tellChanged();
};

let queue: Promise<unknown> = Promise.resolve();
const locked = <T,>(work: () => Promise<T>): Promise<T> => {
  const next = queue.then(work, work);
  queue = next.catch(() => undefined);
  return next;
};

let sendingId: string | undefined;
const passed = new Set<string>();

let made = 0;
const newId = () => `${Date.now()}-${(made += 1)}`;

export const enqueue = (job: OutboxJob, tried = false) => locked(async () => {
  await loadOwner();
  const entries = await read();
  const uid = owner();
  const subject = subjectOf(job);
  const previous = subject ? entries.find((entry) => entry.uid === uid && subjectOf(entry.job) === subject) : undefined;
  const others = entries.filter((entry) => entry !== previous);
  const id = newId();
  const isUndone = previous?.job.kind === 'favourite' && job.kind === 'favourite' && previous.job.on !== job.on && !previous.tried && !previous.attempts && !tried && previous.id !== sendingId;
  const kept = filesOf(job).length ? { ...job, files: await mediaRepository.keep(filesOf(job)) } as OutboxJob : job;
  await write(isUndone ? others : [...others, { id, job: kept, attempts: 0, uid, ...(tried ? { tried } : null) }]);
  retryLater();
  return id;
});
export const pendingCount = async () => (await read()).length;

const visible = (entries: Entry[]): Unsent[] => {
  const uid = owner();
  return entries.flatMap(({ id, job, uid: by, failed, error }) => (by === uid || !by ? [{ id, job, error, failed: !!failed, sending: id === sendingId }] : []));
};
export const unsent = async () => {
  await loadOwner();
  return visible(await read());
};
export const queuedRefuge = (id?: string) => {
  const found = visible(known).find((item) => item.id === id);
  return found?.job.kind === 'refuge' ? { id: found.id, form: found.job.form } : undefined;
};
export const discard = (id: string) => locked(async () => {
  const entries = await read();
  const removed = entries.filter((entry) => entry.id === id);
  if (removed.length) await write(entries.filter((entry) => entry.id !== id));
  return () => locked(async () => write([...(await read()), ...removed]));
});
export const settle = (id: string, answer: unknown) => locked(async () => {
  await write((await read()).flatMap((entry) => {
    if (entry.id !== id) return [entry];
    const next = followUp(entry.job, answer);
    return next ? [{ ...entry, job: next, tried: false }] : [];
  }));
});
export const supersede = (job: OutboxJob) => locked(async () => {
  const subject = subjectOf(job);
  if (!subject) return;
  const uid = owner();
  const entries = await read();
  const left = entries.filter((entry) => entry.uid !== uid || subjectOf(entry.job) !== subject);
  if (left.length !== entries.length) await write(left);
});
export const forgetAccount = (uid: string) => locked(async () => {
  const left = (await read()).filter((entry) => entry.uid !== uid);
  await write(left);
  mediaRepository.sweep(allFiles(left));
  lastUid = '';
  await AsyncStorage.removeItem(OWNER_KEY);
});

const isRefusal = (error: any) => error?.status >= 400 && error.status < 500;
export const hasNotArrived = async (error: any): Promise<boolean> => error?.code === NO_NETWORK_CODE || (!isRefusal(error) && serverStatus.isUnreachable());
const isRejected = (error: any) => isRefusal(error) && error.status !== 401 && error.status !== 429 && !mustWait(error);

async function flushAll(client: QueryClient): Promise<number> {
  const outcome = { sent: 0, failed: 0 };
  let hasArrived = false;
  passed.clear();
  const waiting = new Set<OutboxJob['kind']>();
  const changed = new Map<string, string | undefined>();
  let done = 0;
  let filesDone = 0;
  for (;;) {
    const uid = signedIn();
    const ready = uid ? (await locked(read)).filter((item) => (item.uid === uid || !item.uid) && !item.failed && !passed.has(item.id) && !waiting.has(item.job.kind)) : [];
    const entry = ready.at(0);
    if (!entry) break;
    if (signedIn() !== uid) continue;
    sendingId = entry.id;
    tellChanged();
    const total = done + ready.reduce((sum, item) => sum + thingsIn(item.job), 0);
    const files = entry.job.kind === 'media' ? { current: filesDone + 1, total: filesDone + entry.job.files.length } : undefined;
    let reached = 0;
    const report = (progress: number) => {
      reached = Math.max(reached, Math.min(1, progress) * SENT_SHARE);
      tellUploading({ id: entry.id, job: entry.job, current: done + 1, total, progress: (done + reached) / total, file: files && { ...files, progress: (filesDone + reached) / files.total } });
    };
    report(0);
    let step: Step | undefined;
    let error: any;
    try {
      step = await send(entry.job, uid, report);
    } catch (reason: any) {
      error = reason ?? new Error('unknown');
    }
    done += step ? 1 : thingsIn(entry.job);
    filesDone = step?.next?.kind === 'media' && entry.job.kind === 'media' ? filesDone + 1 : 0;
    const isCut = !step && await hasNotArrived(error);
    const job: OutboxJob = error?.job ?? entry.job;
    const added: Entry[] = [];
    let change: Partial<Entry> | null;
    if (step) {
      hasArrived = true;
      change = step.next ? { job: step.next, attempts: 0, tried: false } : null;
      if (step.refused) {
        outcome.failed += 1;
        added.push({ id: newId(), uid, attempts: 0, job: step.refused.job, failed: true, error: { code: step.refused.code } });
      } else if (!step.next) outcome.sent += 1;
    } else if (isCut) change = { job, tried: true };
    else if (mustWait(error)) {
      change = { job };
      waiting.add(entry.job.kind);
    } else if (!isRejected(error) && entry.attempts + 1 < MAX_ATTEMPTS) change = { job, attempts: entry.attempts + 1 };
    else {
      change = { job, failed: true, error: isRejected(error) ? { code: error.code, message: error.message } : undefined };
      outcome.failed += 1;
    }
    if (!step?.next) passed.add(entry.id);
    sendingId = undefined;
    await locked(async () => {
      const now = await read();
      const entries = [...now.flatMap((item) => (item.id !== entry.id ? [item] : change ? [{ ...item, uid, ...change }] : [])), ...added];
      await write(entries);
      if (!step) return;
      const inUse = new Set(allFiles(entries).map((file) => file.uri));
      mediaRepository.release(filesOf(entry.job).filter((file) => !inUse.has(file.uri)));
    });
    if (step && entry.job.kind === 'media') changed.set(entry.job.refugeId, uid);
    if (isCut || error?.code === TEMPORARILY_BLOCKED_CODE) break;
  }
  changed.forEach((uid, refugeId) => invalidateMediaQueries(client, { refugeId, uid }));
  if (hasArrived) ['doubts', 'experiences', 'refugeVisits', 'users', 'proposals'].forEach((key) => client.invalidateQueries({ queryKey: [key] }));
  if (outcome.sent || outcome.failed) finished.forEach((notify) => notify(outcome));
  retryLater();
  return outcome.sent;
}

let running: Promise<number> | undefined;
export const flush = (client: QueryClient): Promise<number> =>
  (running ??= flushAll(client).finally(() => { running = undefined; tellUploading(null); }));

let trySend: (() => Promise<unknown>) | undefined;
let timer: ReturnType<typeof setTimeout> | undefined;
function retryLater() {
  clearTimeout(timer);
  if (trySend && signedIn() && visible(known).some((item) => !item.failed)) timer = setTimeout(() => void trySend?.(), RETRY_MS);
}

export const retry = async (id: string) => {
  passed.delete(id);
  await locked(async () => write((await read()).map((entry) => (entry.id === id ? { ...entry, failed: false, attempts: 0, error: undefined } : entry))));
  await trySend?.();
};

export function startOutbox(client: QueryClient): () => void {
  const attempt = async () => { if (serverStatus.get() !== 'down') await flush(client).catch(() => undefined); };
  void locked(async () => mediaRepository.sweep(allFiles(await load()))).catch(() => undefined);
  trySend = attempt;
  const stopNetwork = NetInfo.addEventListener((state) => {
    if (state.isConnected) void attempt();
  });
  const stopServer = serverStatus.subscribe(() => {
    if (serverStatus.get() === 'ok') void attempt();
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
    tellChanged();
  });
  return () => {
    trySend = undefined;
    clearTimeout(timer);
    stopNetwork();
    stopServer();
    foreground?.remove();
    stopSession();
  };
}
