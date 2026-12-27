/**
 * Bústia de sortida: el que s'escriu sense connexió, o amb el servidor caigut, es desa al telèfon i s'envia quan es pot.
 * Accepta textos, visites, refugis visitats, preferits, canvis d'una fitxa, refugis nous, i fotos i vídeos.
 * Els fitxers es copien a part (`mediaRepository.keep`) i es pugen d'un en un: si la connexió cau, continua pel que faltava.
 * No s'hi perd mai res: el que el servidor rebutja, o el que falla massa cops, s'hi queda marcat fins que algú el torna a enviar o el descarta.
 */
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

export type OutboxJob =
  | { kind: 'doubt'; refugeId: string; message: string }
  | { kind: 'answer'; refugeId: string; doubtId: string; message: string }
  /** Els fitxers no es poden pujar fins que l'experiència existeix: en crear-la es converteix en `media`. */
  | { kind: 'experience'; refugeId: string; input: CreateExperienceInput; files?: PreparedMediaFile[] }
  /** Sense `experienceId`, són fotos del refugi. */
  | { kind: 'media'; refugeId: string; experienceId?: string; files: PreparedMediaFile[] }
  /** `change`: ja s'hi havia apuntat i en canvia el nombre de persones. */
  | { kind: 'visit'; refugeId: string; date: string; people: number; change?: boolean }
  | { kind: 'visited'; refugeId: string; date: string }
  | { kind: 'favourite'; refugeId: string; on: boolean }
  | { kind: 'correction'; refugeId: string; payload: Partial<Location>; comment: string }
  | { kind: 'refuge'; payload: Location; comment?: string; form: RefugeForm };
type MediaJob = Extract<OutboxJob, { kind: 'media' }>;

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
export type Unsent = Pick<Entry, 'id' | 'job' | 'error'> & { failed: boolean; /** S'està pujant ara mateix. */ sending: boolean };

export const filesOf = (job: OutboxJob): readonly PreparedMediaFile[] => ('files' in job && job.files) || [];
const allFiles = (entries: readonly Entry[]) => entries.flatMap(({ job }) => filesOf(job));

const senders: { [K in Exclude<OutboxJob['kind'], 'media'>]: (job: Extract<OutboxJob, { kind: K }>, uid: string) => Promise<unknown> } = {
  doubt: (job) => doubtRepository.create({ refuge_id: job.refugeId, message: job.message }),
  answer: (job) => doubtRepository.answer(job.doubtId, job.message),
  experience: (job) => experienceRepository.create(job.input),
  visit: (job) => (job.change ? visitRepository.update(job.refugeId, job.date, job.people) : visitRepository.create(job.refugeId, job.date, job.people)),
  visited: (job, uid) => userRepository.addVisited(uid, job.refugeId, job.date),
  favourite: (job, uid) => (job.on ? userRepository.addFavourite(uid, job.refugeId) : userRepository.removeFavourite(uid, job.refugeId)),
  correction: (job) => proposalRepository.proposeUpdate(job.refugeId, job.payload, job.comment),
  refuge: (job) => proposalRepository.proposeCreate(job.payload, job.comment),
};
/** El que queda per fer d'una feina enviada, i el que el servidor no ha volgut d'ella. */
interface Step { next?: OutboxJob; refused?: { job: OutboxJob; code: string } }

/** Què queda per fer quan el servidor ja ha contestat. */
function followUp(job: OutboxJob, answer: unknown): OutboxJob | undefined {
  const experienceId = (answer as { experience?: { id: string } } | undefined)?.experience?.id;
  return job.kind === 'experience' && job.files?.length && experienceId ? { kind: 'media', refugeId: job.refugeId, experienceId, files: job.files } : undefined;
}

/** Puja l'últim fitxer: el servidor ensenya primer l'última foto que rep, i així la primera que s'ha triat surt la primera. */
async function sendFile(job: MediaJob): Promise<Step> {
  const { refugeId, experienceId } = job;
  const files = job.files.slice(-1);
  const rest = job.files.slice(0, -1);
  const { uploaded, failed, unsent: left, isCut } = await mediaRepository.upload({ target: experienceId ? 'experience' : 'refuge', refugeId, experienceId, files });
  // El fitxer pot tornar a mig fer (pujat i sense confirmar): és el que s'ha de desar
  if (left?.length) throw Object.assign(new Error('put_failed'), { code: isCut ? NO_NETWORK_CODE : 'put_failed', job: { ...job, files: [...rest, ...left] } });
  const next = rest.length ? { ...job, files: rest } : undefined;
  return uploaded.length ? { next } : { next, refused: { job: { ...job, files }, code: failed[0]?.reason ?? 'unknown' } };
}

const send = async (job: OutboxJob, uid: string): Promise<Step> => {
  if (job.kind === 'media') return sendFile(job);
  return { next: followUp(job, await (senders[job.kind] as (job: OutboxJob, uid: string) => Promise<unknown>)(job, uid)) };
};

/** D'aquestes coses només compta l'última: apuntar-se dues vegades a la mateixa nit no són dues visites. */
const subjectOf = (job: OutboxJob) =>
  job.kind === 'favourite' || job.kind === 'visited' ? `${job.kind}:${job.refugeId}` : job.kind === 'visit' ? `visit:${job.refugeId}:${job.date}` : null;

// Avisos: `changed` quan canvia el que hi ha pendent, i `finished` quan s'ha provat d'enviar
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

// L'últim compte que ha entrat. Sense sessió, el que s'escriu és seu i s'enviarà quan torni.
let lastUid: string | undefined;
const loadOwner = async () => { lastUid ??= (await AsyncStorage.getItem(OWNER_KEY).catch(() => null)) ?? ''; };
const signedIn = () => sessionRepository.currentUser()?.uid ?? '';
const owner = () => signedIn() || lastUid || '';

// L'última lectura: qui obre un refugi des de la llista el té a l'instant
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

// Una sola operació alhora: dues lectures creuades perdrien una entrada.
let queue: Promise<unknown> = Promise.resolve();
const locked = <T,>(work: () => Promise<T>): Promise<T> => {
  const next = queue.then(work, work);
  queue = next.catch(() => undefined);
  return next;
};

// La que s'està enviant ara, i les que ja han tingut el seu torn en aquesta passada
let sendingId: string | undefined;
const passed = new Set<string>();

let made = 0;
const newId = () => `${Date.now()}-${(made += 1)}`;

/** Ho desa al telèfon, amb una còpia dels fitxers. `tried`: ja s'ha provat d'enviar i potser ha arribat. Torna l'id. */
export const enqueue = (job: OutboxJob, tried = false) => locked(async () => {
  await loadOwner();
  const entries = await read();
  const uid = owner();
  const subject = subjectOf(job);
  const previous = subject ? entries.find((entry) => entry.uid === uid && subjectOf(entry.job) === subject) : undefined;
  const others = entries.filter((entry) => entry !== previous);
  const id = newId();
  // Posar i treure un preferit abans d'enviar-ho deixa les coses com estaven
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
/** El que aquest compte ha escrit i encara no és al servidor. */
export const unsent = async () => {
  await loadOwner();
  return visible(await read());
};
export const queuedRefuge = (id?: string) => {
  const found = visible(known).find((item) => item.id === id);
  return found?.job.kind === 'refuge' ? { id: found.id, form: found.job.form } : undefined;
};
/** El treu de la bústia. Torna com desfer-ho: per això els fitxers no s'esborren fins que es torna a obrir l'app. */
export const discard = (id: string) => locked(async () => {
  const entries = await read();
  const removed = entries.filter((entry) => entry.id === id);
  if (removed.length) await write(entries.filter((entry) => entry.id !== id));
  return () => locked(async () => write([...(await read()), ...removed]));
});
/** Una cosa desada perquè el servidor no contestava, i que al final ha contestat: només en queden els fitxers, si en té. */
export const settle = (id: string, answer: unknown) => locked(async () => {
  await write((await read()).flatMap((entry) => {
    if (entry.id !== id) return [entry];
    const next = followUp(entry.job, answer);
    return next ? [{ ...entry, job: next, tried: false }] : [];
  }));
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
  const left = (await read()).filter((entry) => entry.uid !== uid);
  await write(left);
  mediaRepository.sweep(allFiles(left));
  lastUid = '';
  await AsyncStorage.removeItem(OWNER_KEY);
});

const isRefusal = (error: any) => error?.status >= 400 && error.status < 500;
/** El missatge no ha arribat, no se sap, o el servidor està caigut: no és culpa del que s'ha escrit. */
export const hasNotArrived = async (error: any): Promise<boolean> => error?.code === NO_NETWORK_CODE || (!isRefusal(error) && serverStatus.isUnreachable());
/** Un 4xx no s'arregla tornant-hi: es marca perquè algú ho miri i no bloqueja la resta. */
const isRejected = (error: any) => isRefusal(error) && error.status !== 401 && error.status !== 429 && !mustWait(error);

async function flushAll(client: QueryClient): Promise<number> {
  const outcome = { sent: 0, failed: 0 };
  let hasArrived = false;
  passed.clear();
  // El límit del servidor és per tipus: si diu que cal esperar, la resta de coses del mateix tipus tampoc hi cabrien
  const waiting = new Set<OutboxJob['kind']>();
  // Pujar un vídeo pot durar minuts: mentrestant la bústia queda lliure i s'hi pot continuar escrivint
  for (;;) {
    const uid = signedIn();
    // El que va escriure un altre compte espera que aquest compte torni, i el que ha fallat, que algú el revisi
    const entry = uid ? (await locked(read)).find((item) => (item.uid === uid || !item.uid) && !item.failed && !passed.has(item.id) && !waiting.has(item.job.kind)) : undefined;
    if (!entry) break;
    // La sessió pot haver canviat mentre es llegia: el que és d'un compte no s'envia amb un altre
    if (signedIn() !== uid) continue;
    sendingId = entry.id;
    if (entry.job.kind === 'media') tellChanged();
    let step: Step | undefined;
    let error: any;
    try {
      step = await send(entry.job, uid);
    } catch (reason: any) {
      error = reason ?? new Error('unknown');
    }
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
    // No compta com a intent: no ha fallat res, i esperar més no ho ha de donar per perdut
    else if (mustWait(error)) {
      change = { job };
      waiting.add(entry.job.kind);
    } else if (!isRejected(error) && entry.attempts + 1 < MAX_ATTEMPTS) change = { job, attempts: entry.attempts + 1 };
    else {
      change = { job, failed: true, error: isRejected(error) ? { code: error.code, message: error.message } : undefined };
      outcome.failed += 1;
    }
    // El que encara té coses per enviar continua de seguida; la resta ja ha tingut el seu torn
    if (!step?.next) passed.add(entry.id);
    sendingId = undefined;
    // Es desa a cada pas: si l'app es tanca a mitges, el que ja s'ha enviat no es torna a enviar
    await locked(async () => {
      const now = await read();
      const entries = [...now.flatMap((item) => (item.id !== entry.id ? [item] : change ? [{ ...item, uid, ...change }] : [])), ...added];
      await write(entries);
      // Si no ha arribat no s'esborra res: potser l'han descartat mentrestant i ho volen desfer
      if (!step) return;
      const inUse = new Set(allFiles(entries).map((file) => file.uri));
      mediaRepository.release(filesOf(entry.job).filter((file) => !inUse.has(file.uri)));
    });
    if (step && entry.job.kind === 'media') invalidateMediaQueries(client, { refugeId: entry.job.refugeId, uid });
    if (isCut || error?.code === TEMPORARILY_BLOCKED_CODE) break;
  }
  if (hasArrived) ['doubts', 'experiences', 'refugeVisits', 'users', 'proposals'].forEach((key) => client.invalidateQueries({ queryKey: [key] }));
  if (outcome.sent || outcome.failed) finished.forEach((notify) => notify(outcome));
  retryLater();
  return outcome.sent;
}

let running: Promise<number> | undefined;
/** Envia el que hi ha pendent. Una sola passada alhora: dues enviarien el mateix dues vegades. */
export const flush = (client: QueryClient): Promise<number> =>
  (running ??= flushAll(client).finally(() => { running = undefined; }));

// Només hi ha qui enviï mentre l'app és oberta
let trySend: (() => Promise<unknown>) | undefined;
let timer: ReturnType<typeof setTimeout> | undefined;
function retryLater() {
  clearTimeout(timer);
  if (trySend && signedIn() && visible(known).some((item) => !item.failed)) timer = setTimeout(() => void trySend?.(), RETRY_MS);
}

/** Tornar a enviar una cosa que havia fallat, o no esperar més. */
export const retry = async (id: string) => {
  passed.delete(id);
  await locked(async () => write((await read()).map((entry) => (entry.id === id ? { ...entry, failed: false, attempts: 0, error: undefined } : entry))));
  await trySend?.();
};

/** Envia el que quedi pendent en obrir l'app o tornar-hi, i cada cop que torna la connexió o el servidor. */
export function startOutbox(client: QueryClient): () => void {
  // Amb el servidor caigut no s'hi insisteix: quan torna, avisa
  const attempt = async () => { if (serverStatus.get() !== 'down') await flush(client).catch(() => undefined); };
  // Còpies de coses descartades, o d'un tancament a mitges. Si la bústia no es pot llegir, no s'esborra res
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
