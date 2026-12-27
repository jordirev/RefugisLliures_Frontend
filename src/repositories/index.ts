import type { Repositories } from './types';

const repositories: Repositories =
  process.env.EXPO_PUBLIC_USE_MOCKS === '1'
    ? require('./mock').mockRepositories
    : require('./http').httpRepositories;

export const {
  capabilities,
  session: sessionRepository,
  users: userRepository,
  refuges: refugeRepository,
  experiences: experienceRepository,
  doubts: doubtRepository,
  visits: visitRepository,
  renovations: renovationRepository,
  proposals: proposalRepository,
  media: mediaRepository,
  moderation: moderationRepository,
  location: locationRepository,
  offlineMap: offlineMapRepository,
  downloads: downloadRepository,
  avalanches: avalancheRepository,
  server: serverRepository,
  push: pushRepository,
} = repositories;

export type * from './types';
export * from './errorCodes';
