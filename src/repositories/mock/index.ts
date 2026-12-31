import { NOTIFICATION_KINDS, PLACE_FIELDS, type Answer, type DataExport, type ImageMetadata, type Location, type NotificationSettings, type RefugeProposal, type TextReportKind } from '../../models';
import { ApiError } from '../../services/apiErrors';
import { serverStatus } from '../../services/serverStatus';
import { toISODate } from '../../utils/dates';
import { withDownloads, type CopyStore } from '../downloads';
import type { OfflineZoneStatus, RefugeCopy, Repositories, SessionUser } from '../types';
import * as seed from './seed';

export const mockControl = { latency: 350, offline: false, hang: false, signedOut: false };
(globalThis as any).__refugisMock = mockControl;

const address = typeof window !== 'undefined' ? window.location?.search ?? '' : '';
const startsWith = (option: string) => address.includes(option);
const startsSignedOut = startsWith('sessio=no');
mockControl.offline = startsWith('dades=error');

const clone = <T,>(value: T): T => (value === undefined ? value : JSON.parse(JSON.stringify(value)));
const respond = <T,>(work: () => T): Promise<T> => serverStatus.watch(answer(work));
async function answer<T>(work: () => T): Promise<T> {
  if (mockControl.hang) return new Promise<T>(() => undefined);
  await new Promise((resolve) => setTimeout(resolve, mockControl.latency));
  if (mockControl.offline) throw new ApiError('Sense connexió amb el servidor', 'network', 0);
  return clone(work());
}
const nextId = (() => {
  let n = 0;
  return (prefix: string) => `${prefix}-new-${++n}`;
})();
const now = () => new Date().toISOString();

const db = {
  users: clone(seed.users), refuges: clone(seed.refuges), experiences: clone(seed.experiences), doubts: clone(seed.doubts), visits: clone(seed.visits),
  renovations: clone(seed.renovations), proposals: clone(seed.proposals), reports: clone(seed.reports), textReports: clone(seed.textReports), notices: clone(seed.notices), visitedOn: { ...seed.visitedOn },
  notificationSettings: Object.fromEntries(NOTIFICATION_KINDS.map((kind) => [kind, true])) as NotificationSettings,
};
let pushPermission: 'granted' | 'askable' = 'askable';
if (startsWith('sessio=edat')) Object.assign(db.users.find((user) => user.uid === seed.ME)!, { age_confirmed: false });
if (startsWith('dades=buit')) {
  Object.assign(db.users.find((user) => user.uid === seed.ME)!, { favourite_refuges: [], visited_refuges: [], uploaded_photos_keys: [], num_shared_experiences: 0, num_renovated_refuges: 0 });
  db.proposals = db.proposals.filter((item) => item.creator_uid !== seed.ME);
  db.notices = [];
}

function required<T>(item: T | undefined, what: string): T {
  if (item === undefined) throw new ApiError(`${what} no trobat`, 'not_found', 404);
  return item;
}
const userOf = (uid: string) => required(db.users.find((user) => user.uid === uid), 'Usuari');
const refugeOf = (id: string) => required(db.refuges.find((refuge) => refuge.id === id), 'Refugi');
const isOver = (item: { fin_date: string; finished_at?: string | null }) => !!item.finished_at || item.fin_date < toISODate(new Date());
const renovationOf = (id: string) => required(db.renovations.find((item) => item.id === id), 'Reforma');
const textOf = (kind: TextReportKind, id: string) => {
  if (kind === 'experience') {
    const item = required(db.experiences.find((entry) => entry.id === id), 'Text');
    return { text: item.comment, creator: item.creator_uid, refugeId: item.refuge_id };
  }
  const doubt = required(db.doubts.find((entry) => (kind === 'doubt' ? entry.id === id : entry.answers?.some((answer) => answer.id === id))), 'Text');
  const item = kind === 'doubt' ? doubt : doubt.answers!.find((answer) => answer.id === id)!;
  return { text: item.message, creator: item.creator_uid, refugeId: doubt.refuge_id };
};
const pickRefuges = (ids: readonly string[] = []) => ids.map((id) => db.refuges.find((refuge) => refuge.id === id)).filter((refuge): refuge is Location => !!refuge);

const dataOf = (uid: string): DataExport => {
  const user = userOf(uid);
  const mine = <T extends { creator_uid: string; refuge_id?: string | null }>(items: readonly T[]) =>
    items.filter((item) => item.creator_uid === uid).map((item) => ({ ...item, refuge_name: db.refuges.find(({ id }) => id === item.refuge_id)?.name }));
  const experiences = mine(db.experiences);
  return {
    account: { username: user.username, language: user.language, created_at: user.created_at, age_confirmed_at: user.created_at, age_threshold: 16, moderation_strikes: db.notices.length, is_blocked: false },
    sign_in: { email: 'marta@exemple.com', providers: [{ provider: 'password', email: 'marta@exemple.com' }], last_sign_in_at: now() },
    activity: {
      favourite_refuges: pickRefuges(user.favourite_refuges).map(({ name }) => ({ refuge_name: name, created_at: user.created_at })),
      visited_refuges: pickRefuges(user.visited_refuges).map(({ id, name }) => ({ refuge_name: name, visited_on: db.visitedOn[id] ?? null })),
      planned_visits: [],
      experiences: experiences.map((item) => ({ ...item, created_at: item.modified_at })),
      doubts: mine(db.doubts),
      answers: mine(db.doubts.flatMap(({ answers, refuge_id }) => (answers ?? []).map((item) => ({ ...item, refuge_id })))),
      renovations_created: mine(db.renovations), renovations_joined: [], renovations_expelled: [],
      proposals: mine(db.proposals),
    },
    avatar: [], media: [],
    moderation: { reports_sent: [], notices: db.notices },
    notifications: { devices: [], muted: NOTIFICATION_KINDS.filter((kind) => !db.notificationSettings[kind]) },
  };
};

const makeUser = (email: string, emailVerified = true): SessionUser => ({ uid: seed.ME, email, emailVerified, getIdToken: async () => 'mock-token' });
let current: SessionUser | null = startsSignedOut ? null : makeUser('marta@exemple.com');
const offlineZones: Record<string, OfflineZoneStatus> = {};
let pending: { email: string } | null = null;
const listeners = new Set<(user: SessionUser | null) => void>();
const setCurrent = (next: SessionUser | null) => {
  current = next;
  listeners.forEach((listener) => listener(next));
};
const authError = (code: string) => Object.assign(new Error(code), { code });
const checkPassword = (password = '') => {
  if (password.length < 8) throw authError('auth/wrong-password');
};

const createProposal = (action: RefugeProposal['action'], refugeId: string | null, payload: any, comment?: string, fields_to_check?: RefugeProposal['fields_to_check']) =>
  respond(() => {
    const item: RefugeProposal = { id: nextId('p'), action, refuge_id: refugeId, refuge_snapshot: refugeId ? clone(refugeOf(refugeId)) : null, payload, comment: comment ?? null, status: fields_to_check ? 'to_check' : 'pending', fields_to_check, creator_uid: seed.ME, created_at: now(), reviewer_uid: null, reviewed_at: null };
    db.proposals.unshift(item);
    return item;
  });
const review = (id: string, status: 'approved' | 'rejected', reason?: string) =>
  respond(() => {
    const item = required(db.proposals.find((proposal) => proposal.id === id), 'Proposta');
    if (item.status !== 'pending') throw new ApiError('Ja revisada', 'already_reviewed', 409);
    Object.assign(item, { status, reviewer_uid: seed.ME, reviewed_at: now(), rejection_reason: reason ?? null });
    return true;
  });
const changeList = (uid: string, list: 'favourite_refuges' | 'visited_refuges', refugeId: string, add: boolean) => {
  const user = userOf(uid);
  const rest = (user[list] ?? []).filter((id) => id !== refugeId);
  user[list] = add ? [refugeId, ...rest] : rest;
};

const copies = new Map<string, RefugeCopy>();
const memoryCopies: CopyStore = {
  isAvailable: true,
  readAll: async () => clone([...copies.values()]),
  read: async (id) => clone(copies.get(id) ?? null),
  write: async (copy) => { copies.set(copy.refuge.id, clone(copy)); },
  remove: async (id) => { copies.delete(id); },
  sizeMb: async (ids) => ids.length * 2,
};

const remote: Omit<Repositories, 'downloads'> = {
  capabilities: { reportText: true, visitDates: true },

  session: {
    onChange: (callback) => {
      listeners.add(callback);
      void Promise.resolve().then(() => callback(current));
      return () => listeners.delete(callback);
    },
    currentUser: () => current,
    signIn: async ({ email, password }) => {
      await respond(() => {
        if (email !== pending?.email) checkPassword(password);
      });
      setCurrent(makeUser(email));
    },
    signInWithGoogle: async () => {
      await respond(() => undefined);
      setCurrent(makeUser('marta@exemple.com'));
    },
    signUp: async ({ email, username, language }) => {
      await respond(() => Object.assign(userOf(seed.ME), { username, language }));
      pending = { email };
    },
    signOut: async () => {
      await respond(() => undefined);
      setCurrent(null);
    },
    deleteAccount: async (password) => {
      await respond(() => checkPassword(password));
      setCurrent(null);
    },
    sendPasswordReset: () => respond(() => undefined),
    resendVerification: () => respond(() => undefined),
    changePassword: (password) => respond(() => checkPassword(password)),
    createPassword: () => respond(() => undefined),
    changeEmail: (password) => respond(() => checkPassword(password)),
    isAdmin: async () => current !== null,
    usesPassword: () => true,
    canUseGoogle: () => true,
  },

  users: {
    getById: (uid) => respond(() => db.users.find((user) => user.uid === uid) ?? null),
    update: (uid, data) => respond(() => Object.assign(userOf(uid), data) as any),
    confirmAge: (uid) => respond(() => Object.assign(userOf(uid), { age_confirmed: true })),
    deleteAvatar: (uid) => respond(() => !!Object.assign(userOf(uid), { avatar_metadata: null })),
    exportData: (uid) => respond(() => dataOf(uid)),
    listFavourites: (uid) => respond(() => pickRefuges(userOf(uid).favourite_refuges)),
    addFavourite: (uid, refugeId) => respond(() => (changeList(uid, 'favourite_refuges', refugeId, true), refugeOf(refugeId))),
    removeFavourite: (uid, refugeId) => respond(() => (changeList(uid, 'favourite_refuges', refugeId, false), true)),
    listVisitedWithDates: (uid) => respond(() => pickRefuges(userOf(uid).visited_refuges).map((refuge) => ({ refuge, visited_on: db.visitedOn[refuge.id] ?? null }))),
    removeVisited: (uid, refugeId) => respond(() => {
      changeList(uid, 'visited_refuges', refugeId, false);
      delete db.visitedOn[refugeId];
      return true;
    }),
    addVisited: (uid, refugeId, visitedOn) =>
      respond(() => {
        changeList(uid, 'visited_refuges', refugeId, true);
        const day = visitedOn ?? db.visitedOn[refugeId] ?? toISODate(new Date());
        db.visitedOn[refugeId] = [day, db.visitedOn[refugeId] ?? day].sort((a, b) => a.localeCompare(b)).at(-1)!;
        return refugeOf(refugeId);
      }),
  },

  refuges: {
    list: async () => {
      if (startsWith('dades=lent')) await new Promise((resolve) => setTimeout(resolve, 20_000));
      return respond(() => db.refuges);
    },
    getById: (id) => respond(() => db.refuges.find((refuge) => refuge.id === id) ?? null),
    getElevation: (lat, lng) => respond(() => Math.round(1855 + Math.sin((lat - 42.51578) * 40) * 300 + Math.sin((lng - 0.35481) * 40) * 300)),
  },

  experiences: {
    listByRefuge: (refugeId) => respond(() => db.experiences.filter((item) => item.refuge_id === refugeId)),
    create: (input) =>
      respond(() => {
        const experience = { id: nextId('e'), ...input, creator_uid: seed.ME, modified_at: now(), images_metadata: [] as ImageMetadata[] };
        db.experiences.unshift(experience);
        return { experience };
      }),
    update: (id, input) => respond(() => ({ experience: Object.assign(required(db.experiences.find((item) => item.id === id), 'Experiència'), input, { modified_at: now() }) })),
    remove: (id) =>
      respond(() => {
        db.experiences = db.experiences.filter((item) => item.id !== id);
        db.refuges.forEach((refuge) => { refuge.images_metadata = refuge.images_metadata?.filter((item) => item.experience_id !== id); });
      }),
  },

  doubts: {
    listByRefuge: (refugeId) => respond(() => db.doubts.filter((item) => item.refuge_id === refugeId)),
    create: ({ refuge_id, message }) =>
      respond(() => {
        const doubt = { id: nextId('d'), refuge_id, message, creator_uid: seed.ME, created_at: now(), answers_count: 0, answers: [] as Answer[] };
        db.doubts.unshift(doubt);
        return doubt;
      }),
    remove: (id) => respond(() => void (db.doubts = db.doubts.filter((item) => item.id !== id))),
    answer: (doubtId, message) =>
      respond(() => {
        const doubt = required(db.doubts.find((item) => item.id === doubtId), 'Dubte');
        const answer: Answer = { id: nextId('a'), creator_uid: seed.ME, message, created_at: now(), parent_answer_id: null };
        doubt.answers = [...(doubt.answers ?? []), answer];
        doubt.answers_count += 1;
        return answer;
      }),
    removeAnswer: (doubtId, answerId) =>
      respond(() => {
        const doubt = required(db.doubts.find((item) => item.id === doubtId), 'Dubte');
        doubt.answers = (doubt.answers ?? []).filter((item) => item.id !== answerId);
        doubt.answers_count = doubt.answers.length;
      }),
  },

  visits: {
    listByRefuge: (refugeId) => respond(() => db.visits.filter((item) => item.refuge_id === refugeId)),
    listByUser: () => respond(() => db.visits.filter((item) => item.is_visitor)),
    create: (refugeId, date, people) =>
      respond(() => {
        let visit = db.visits.find((item) => item.refuge_id === refugeId && item.date === date);
        if (!visit) db.visits.push((visit = { refuge_id: refugeId, date, total_visitors: 0, is_visitor: false, num_visitors: 0 }));
        return Object.assign(visit, { total_visitors: visit.total_visitors - visit.num_visitors + people, is_visitor: true, num_visitors: people });
      }),
    update: (refugeId, date, people) => mockRepositories.visits.create(refugeId, date, people),
    remove: (refugeId, date) =>
      respond(() => {
        const visit = required(db.visits.find((item) => item.refuge_id === refugeId && item.date === date), 'Visita');
        Object.assign(visit, { total_visitors: visit.total_visitors - visit.num_visitors, is_visitor: false, num_visitors: 0 });
        return true;
      }),
  },

  renovations: {
    list: () => respond(() => db.renovations.filter((item) => !isOver(item))),
    listFinished: () => respond(() => db.renovations
      .filter((item) => isOver(item) && (item.creator_uid === seed.ME || item.participants_uids?.includes(seed.ME)))
      .sort((a, b) => b.fin_date.localeCompare(a.fin_date))),
    getById: (id) => respond(() => db.renovations.find((item) => item.id === id) ?? null),
    create: (input) =>
      respond(() => {
        const item = { id: nextId('r'), creator_uid: seed.ME, participants_uids: [] as string[], ...input };
        db.renovations.push(item);
        return item;
      }),
    update: (id, input) => respond(() => Object.assign(renovationOf(id), input)),
    finish: (id) => respond(() => ({ ...Object.assign(renovationOf(id), { fin_date: toISODate(new Date()), finished_at: now() }) })),
    remove: (id) => respond(() => void (db.renovations = db.renovations.filter((item) => item.id !== id))),
    join: (id) =>
      respond(() => {
        const item = renovationOf(id);
        item.participants_uids = [...(item.participants_uids ?? []), seed.ME];
        return item;
      }),
    removeParticipant: (id, uid) =>
      respond(() => {
        const item = renovationOf(id);
        item.participants_uids = (item.participants_uids ?? []).filter((participant) => participant !== uid);
        return item;
      }),
  },

  proposals: {
    listAll: (status) => respond(() => db.proposals.filter((item) => item.creator_uid !== seed.ME && (!status || item.status === status))),
    listMine: () => respond(() => db.proposals.filter((item) => item.creator_uid === seed.ME)),
    approve: (id) => review(id, 'approved'),
    reject: (id, reason) => review(id, 'rejected', reason),
    confirm: (id, { payload, comment }) =>
      respond(() => {
        const item = required(db.proposals.find((proposal) => proposal.id === id), 'Proposta');
        if (item.status !== 'to_check') throw new ApiError('Ja confirmada', 'proposal_already_confirmed', 409);
        Object.assign(item, { status: 'pending', payload: { ...item.payload, ...payload }, ...(comment === undefined ? null : { comment }) });
        return clone(item);
      }),
    proposeCreate: (payload, comment, completeMissing) => {
      const { region, departement, altitude } = payload;
      const missing = PLACE_FIELDS.filter((field) => payload[field] === undefined);
      if (!completeMissing || !missing.length) return createProposal('create', null, payload, comment);
      return createProposal('create', null, { ...payload, region: region ?? 'Seira', departement: departement ?? 'Aragó', altitude: altitude ?? 1855 }, comment, missing);
    },
    cancel: (id) => respond(() => {
      if (db.proposals.some((item) => item.id === id && (item.status === 'approved' || item.status === 'rejected'))) throw new ApiError('Ja revisada', 'already_reviewed', 409);
      db.proposals = db.proposals.filter((item) => item.id !== id);
    }),
    remove: (id) => respond(() => {
      if (db.proposals.some((item) => item.id === id && item.status === 'approved')) throw new ApiError('Ja revisada', 'already_reviewed', 409);
      db.proposals = db.proposals.map((item) => (item.id === id ? { ...item, creator_uid: 'unknown', comment: null } : item));
    }),
    proposeUpdate: (refugeId, payload, comment) => createProposal('update', refugeId, payload, comment),
    proposeDelete: (refugeId, comment) => createProposal('delete', refugeId, null, comment),
  },

  media: {
    listByRefuge: (refugeId) => respond(() => refugeOf(refugeId).images_metadata ?? []),
    remove: (refugeId, key) =>
      respond(() => {
        const refuge = refugeOf(refugeId);
        if (refuge.images_metadata?.find((item) => item.key === key)?.creator_uid === seed.ME) userOf(seed.ME).uploaded_photos_keys?.pop();
        refuge.images_metadata = (refuge.images_metadata ?? []).filter((item) => item.key !== key);
        db.experiences.forEach((experience) => { experience.images_metadata = experience.images_metadata?.filter((item) => item.key !== key); });
        return true;
      }),
    pick: async ({ limit }) => [
      ...['int', 'cui'].map((name) => ({ uri: seed.photo(name as seed.SamplePhoto, seed.ME, now()).url, fileName: `${name}.jpg`, mimeType: 'image/jpeg', type: 'image' })),
      { uri: 'mock://IMG_2041.mp4', fileName: 'IMG_2041.mp4', mimeType: 'video/mp4', type: 'video', duration: 94_000 },
    ].slice(0, limit),
    async prepare(asset) {
      if ((asset.duration ?? 0) > 60_000) throw new ApiError('Massa llarg', 'too_long', 0);
      return { uri: asset.uri, contentType: 'image/jpeg', size: 1000, mediaType: 'image' };
    },
    discard: async (asset) => (asset.duration ? seed.photo('ext', seed.ME, now()).url : undefined),
    upload: async ({ target, refugeId, experienceId, renovationId, files, onProgress }) => {
      for (const sent of [0.25, 0.5, 0.75, 1]) await respond(() => onProgress?.(sent));
      return respond(() => {
        const uploaded = files.map((file): ImageMetadata => ({ key: nextId('mock/photo'), url: file.uri, uploaded_at: now(), creator_uid: seed.ME, experience_id: experienceId ?? null, renovation_id: renovationId ?? null, media_type: file.mediaType }));
        if (target !== 'avatar') userOf(seed.ME).uploaded_photos_keys?.push(...uploaded.map(({ key }) => key));
        if (target === 'avatar') userOf(seed.ME).avatar_metadata = uploaded[0];
        else if (refugeId) refugeOf(refugeId).images_metadata = [...uploaded, ...(refugeOf(refugeId).images_metadata ?? [])];
        const experience = db.experiences.find((item) => item.id === experienceId);
        if (experience) experience.images_metadata = [...uploaded, ...(experience.images_metadata ?? [])];
        return { uploaded, failed: [] };
      });
    },
    keep: async (files) => [...files],
    locate: (file) => file,
    release: () => undefined,
    sweep: () => undefined,
    clearPicked: () => undefined,
  },

  moderation: {
    reportMedia: () => respond(() => undefined),
    reportText: ({ kind, id, reason, details }) =>
      respond(() => {
        const { text, creator, refugeId } = textOf(kind, id);
        if (creator === seed.ME) throw new ApiError('És teu', 'own_content', 403);
        if (db.textReports.some((item) => item.content_id === id && item.mine && item.status === 'pending')) throw new ApiError('Ja denunciat', 'already_reported', 409);
        db.textReports.push({ id: `t${db.textReports.length + 1}`, mine: true, content_type: kind, content_id: id, text, current_text: text, refuge_id: refugeId, refuge_name: refugeOf(refugeId).name, content_creator_uid: creator, reason, details: details ?? null, status: 'pending', priority: 'normal', created_at: now() });
      }),
    listReports: (status) => respond(() => db.reports.filter((item) => item.status === status)),
    resolveReport: (id, action, statement) => respond(() => Object.assign(required(db.reports.find((item) => item.id === id), 'Denúncia'), { status: 'resolved', resolution_action: action, statement })),
    listTextReports: (status) => respond(() => db.textReports.filter((item) => item.status === status)),
    resolveTextReport: (id, action) =>
      respond(() => {
        const { content_id: contentId, status } = required(db.textReports.find((item) => item.id === id), 'Denúncia');
        if (status !== 'pending') throw new ApiError('Ja resolta', 'already_resolved', 409);
        db.textReports.forEach((item) => { if (item.content_id === contentId) item.status = 'resolved'; });
        if (action === 'dismiss') return;
        db.experiences = db.experiences.filter((item) => item.id !== contentId);
        db.doubts = db.doubts.filter((item) => item.id !== contentId);
        db.doubts.forEach((doubt) => { doubt.answers = (doubt.answers ?? []).filter((answer) => answer.id !== contentId && answer.parent_answer_id !== contentId); });
      }),
    listNotices: () => respond(() => db.notices),
  },

  location: {
    getCurrent: async () => ({ latitude: 42.5255, longitude: 0.3705 }),
    getExact: async () => ({ latitude: 42.5255, longitude: 0.3705, accuracy: 12, minutesOld: 0 }),
    getLastKnown: async () => ({ latitude: 42.5255, longitude: 0.3705 }),
    isAvailable: async () => true,
  },

  offlineMap: {
    isAvailable: true,
    status: async () => ({ ...offlineZones }),
    tileCount: () => 900,
    async download(zoneId, onProgress, signal) {
      for (let progress = offlineZones[zoneId]?.progress ?? 0; progress <= 1; progress += 0.02) {
        if (signal.aborted) return false;
        offlineZones[zoneId] = { progress, isComplete: false, downloadedAt: now(), sizeMb: progress * 41 };
        onProgress(progress);
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
      offlineZones[zoneId] = { progress: 1, isComplete: true, downloadedAt: now(), sizeMb: 41 };
      return true;
    },
    async remove(zoneId) {
      delete offlineZones[zoneId];
    },
    readTile: async () => null,
    listRefuges: () => Promise.resolve(clone(db.refuges)),
  },

  avalanches: { listZones: () => respond(() => (startsWith('neu=no') ? [] : seed.avalancheZones)) },
  server: { isUp: () => (mockControl.hang ? new Promise(() => undefined) : Promise.resolve(!mockControl.offline)) },
  push: {
    isSupported: true,
    permission: async () => pushPermission,
    ask: async () => { pushPermission = 'granted'; return true; },
    register: async () => undefined,
    onTokenChange: () => () => undefined,
    forget: async () => undefined,
    takeOpened: () => null,
    onOpened: () => () => undefined,
    onReceived: () => () => undefined,
    getSettings: () => respond(() => db.notificationSettings),
    updateSettings: (_uid, changes) => respond(() => Object.assign(db.notificationSettings, changes)),
  },
};

export const mockRepositories: Repositories = withDownloads(remote, memoryCopies);
