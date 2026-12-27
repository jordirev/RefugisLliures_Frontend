/**
 * Repositoris sobre l'API i Firebase. Deleguen en els serveis (HTTP i codis d'error)
 * i tornen sempre models de domini: cap DTO surt d'aquí.
 */
import { API_BASE_URL } from '../../config/api';
import { fetchWithLog } from '../../services/fetchWithLog';
import { AuthService } from '../../services/AuthService';
import { UsersService } from '../../services/UsersService';
import { RefugisService } from '../../services/RefugisService';
import { ExperienceService } from '../../services/ExperienceService';
import { DoubtsService } from '../../services/DoubtsService';
import { RefugeVisitService } from '../../services/RefugeVisitService';
import { RenovationService } from '../../services/RenovationService';
import { RefugeProposalsService } from '../../services/RefugeProposalsService';
import { RefugeMediaService } from '../../services/RefugeMediaService';
import { MediaUploadService } from '../../services/MediaUploadService';
import { MediaModerationService } from '../../services/MediaModerationService';
import { TextModerationService } from '../../services/TextModerationService';
import { AvalancheService } from '../../services/AvalancheService';
import { mapAvalancheZoneFromDTO } from '../../services/mappers/AvalancheMapper';
import { ApiError } from '../../services/apiErrors';
import { mapExperienceFromDTO } from '../../services/mappers/ExperienceMapper';
import { mapAnswerFromDTO, mapDoubtFromDTO } from '../../services/mappers/DoubtMapper';
import { mapRenovationFromDTO } from '../../services/mappers/RenovationMapper';
import { mapMediaReportFromDTO, mapModerationNoticeFromDTO } from '../../services/mappers/MediaModerationMapper';
import { mapTextReportFromDTO } from '../../services/mappers/TextModerationMapper';
import { isUserAdmin } from '../../utils/authUtils';
import type { Repositories } from '../types';
import { deviceLocation } from './deviceLocation';
import { devicePush } from './devicePush';
import { devicePhotos } from './devicePhotos';
import { deviceOfflineMap } from './deviceOfflineMap';
import { withDownloads } from '../downloads';
import { deviceCopies } from './deviceCopies';

/**
 * `UsersService` amaga els errors tornant `null` o `false`. Aquí es tornen a convertir en errors:
 * si no, la pantalla diria «desat» quan el servidor ha fallat.
 */
async function orFail<T>(work: Promise<T | null | false>): Promise<T> {
  const result = await work;
  if (result === null || result === undefined || result === false) throw new ApiError('El servidor no ha pogut completar la petició', 'request_failed', 0);
  return result as T;
}

const remote: Omit<Repositories, 'downloads'> = {
  capabilities: { reportText: true, visitDates: true },

  session: {
    onChange: (callback) => AuthService.onAuthStateChange(callback),
    currentUser: () => AuthService.getCurrentUser(),
    signIn: (data) => AuthService.login(data),
    signInWithGoogle: () => AuthService.loginWithGoogle(),
    signUp: (data) => AuthService.signUp(data),
    signOut: () => AuthService.logout(),
    deleteAccount: (password) => AuthService.deleteAccount(password),
    sendPasswordReset: (email) => AuthService.resetPassword(email),
    resendVerification: () => AuthService.resendVerificationEmail(),
    reload: () => AuthService.reloadUser(),
    refreshToken: () => AuthService.getAuthToken(true),
    changePassword: (current, next) => AuthService.changePassword(current, next),
    createPassword: (next) => AuthService.createPassword(next),
    changeEmail: (password, email) => AuthService.changeEmail(password, email),
    isAdmin: () => isUserAdmin(),
    usesPassword: () => AuthService.currentUserUsesPassword(),
    canUseGoogle: () => AuthService.isGoogleSignInAvailable(),
  },

  users: {
    getById: (uid, token) => (token === undefined ? UsersService.getUserByUid(uid) : UsersService.getUserByUid(uid, token)),
    update: (uid, data, token) => orFail(token === undefined ? UsersService.updateUser(uid, data) : UsersService.updateUser(uid, data, token)),
    confirmAge: (uid, birthDate) => UsersService.confirmAge(uid, birthDate),
    deleteAvatar: (uid) => orFail(UsersService.deleteAvatar(uid)),
    listFavourites: (uid) => orFail(UsersService.getFavouriteRefuges(uid)),
    addFavourite: (uid, refugeId) => orFail(UsersService.addFavouriteRefuge(uid, refugeId)),
    removeFavourite: (uid, refugeId) => orFail(UsersService.removeFavouriteRefuge(uid, refugeId)),
    listVisited: (uid) => orFail(UsersService.getVisitedRefuges(uid)),
    listVisitedWithDates: async (uid) =>
      (await orFail(UsersService.getVisitedRefuges(uid))).map(({ visited_on, ...refuge }) => ({ refuge, visited_on: visited_on ?? null })),
    addVisited: (uid, refugeId, visitedOn) => orFail(visitedOn ? UsersService.addVisitedRefuge(uid, refugeId, visitedOn) : UsersService.addVisitedRefuge(uid, refugeId)),
    removeVisited: (uid, refugeId) => orFail(UsersService.removeVisitedRefuge(uid, refugeId)),
  },

  refuges: {
    list: (filters) => (filters === undefined ? RefugisService.getAllRefugis() : RefugisService.getRefugis(filters)),
    getById: (id) => RefugisService.getRefugiById(id),
    getElevation: (lat, lng) => RefugisService.getElevation(lat, lng),
  },

  experiences: {
    listByRefuge: async (refugeId) => (await ExperienceService.getExperiencesByRefuge(refugeId)).map(mapExperienceFromDTO),
    create: async ({ refuge_id, comment, condition, visited_on }) => {
      const response = await ExperienceService.createExperience({ refuge_id, comment, condition, visited_on });
      return { experience: mapExperienceFromDTO(response.experience), message: response.message };
    },
    update: async (id, { comment, condition, visited_on }) => {
      const response = await ExperienceService.updateExperience(id, { comment, condition, visited_on });
      return { experience: response?.experience ? mapExperienceFromDTO(response.experience) : undefined, message: response?.message };
    },
    remove: (id) => ExperienceService.deleteExperience(id),
  },

  doubts: {
    listByRefuge: async (refugeId) => (await DoubtsService.getDoubtsByRefuge(refugeId)).map(mapDoubtFromDTO),
    create: async (input) => mapDoubtFromDTO(await DoubtsService.createDoubt(input)),
    remove: (id) => DoubtsService.deleteDoubt(id),
    answer: async (doubtId, message) => mapAnswerFromDTO(await DoubtsService.createAnswer(doubtId, { message })),
    reply: async (doubtId, parentId, message) => mapAnswerFromDTO(await DoubtsService.createAnswerReply(doubtId, parentId, { message })),
    removeAnswer: (doubtId, answerId) => DoubtsService.deleteAnswer(doubtId, answerId),
  },

  visits: {
    listByRefuge: (refugeId) => RefugeVisitService.getRefugeVisits(refugeId),
    listByUser: (uid) => RefugeVisitService.getUserVisits(uid),
    create: (refugeId, date, people) => RefugeVisitService.createRefugeVisit(refugeId, date, { num_visitors: people }),
    update: (refugeId, date, people) => RefugeVisitService.updateRefugeVisit(refugeId, date, { num_visitors: people }),
    remove: (refugeId, date) => RefugeVisitService.deleteRefugeVisit(refugeId, date),
  },

  renovations: {
    list: async () => (await RenovationService.getAllRenovations()).map(mapRenovationFromDTO),
    getById: async (id) => {
      const dto = await RenovationService.getRenovationById(id);
      return dto ? mapRenovationFromDTO(dto) : null;
    },
    listByRefuge: async (refugeId) => (await RenovationService.getRenovationsByRefugeId(refugeId)).map(mapRenovationFromDTO),
    create: async (input) => mapRenovationFromDTO(await RenovationService.createRenovation(input)),
    update: async (id, input) => mapRenovationFromDTO(await RenovationService.updateRenovation(id, input)),
    remove: (id) => RenovationService.deleteRenovation(id),
    join: async (id) => mapRenovationFromDTO(await RenovationService.joinRenovation(id)),
    removeParticipant: async (id, uid) => mapRenovationFromDTO(await RenovationService.removeParticipant(id, uid)),
  },

  proposals: {
    listAll: (status, refugeId) => RefugeProposalsService.listProposals(status, refugeId),
    listMine: (status) => RefugeProposalsService.listMyProposals(status),
    approve: (id) => RefugeProposalsService.approveProposal(id),
    reject: (id, reason) => RefugeProposalsService.rejectProposal(id, reason),
    proposeCreate: (payload, comment) => RefugeProposalsService.proposalCreateRefuge(payload, comment),
    proposeUpdate: (refugeId, payload, comment) => RefugeProposalsService.proposalEditRefuge(refugeId, payload, comment),
    proposeDelete: (refugeId, comment) => RefugeProposalsService.proposalDeleteRefuge(refugeId, comment),
  },

  media: {
    listByRefuge: (refugeId) => RefugeMediaService.getRefugeMedia(refugeId),
    remove: (refugeId, key) => RefugeMediaService.deleteRefugeMedia(refugeId, key),
    ...devicePhotos,
    upload: (params) => MediaUploadService.uploadFiles(params),
  },

  moderation: {
    reportMedia: ({ refugeId, mediaKey, reason, details }) =>
      MediaModerationService.reportMedia({ refuge_id: refugeId, media_key: mediaKey, reason, details }),
    reportText: ({ kind, id, reason, details }) => TextModerationService.reportText({ content_type: kind, content_id: id, reason, details }),
    listReports: async (status) => (await MediaModerationService.getMediaReports(status)).map(mapMediaReportFromDTO),
    resolveReport: (id, action, statement) => MediaModerationService.resolveMediaReport(id, { action, statement }),
    listTextReports: async (status) => (await TextModerationService.getTextReports(status)).map(mapTextReportFromDTO),
    resolveTextReport: (id, action, statement) => TextModerationService.resolveTextReport(id, { action, statement }),
    listNotices: async (uid) => (await MediaModerationService.getModerationNotices(uid)).map(mapModerationNoticeFromDTO),
  },

  location: deviceLocation,
  offlineMap: deviceOfflineMap,
  avalanches: { listZones: async () => (await AvalancheService.getZones()).map(mapAvalancheZoneFromDTO) },
  server: { isUp: async () => (await fetchWithLog(`${API_BASE_URL}/health/`)).status < 500 },
  push: devicePush,
};

export const httpRepositories: Repositories = withDownloads(remote, deviceCopies);
