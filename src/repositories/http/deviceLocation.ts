import * as ExpoLocation from 'expo-location';
import type { LocationRepository } from '../types';

const toCoordinates = (position: ExpoLocation.LocationObject | null) =>
  position ? { latitude: position.coords.latitude, longitude: position.coords.longitude } : null;

const toExact = (position: ExpoLocation.LocationObject | null) =>
  position ? {
    latitude: position.coords.latitude,
    longitude: position.coords.longitude,
    accuracy: position.coords.accuracy,
    minutesOld: Math.max(0, Math.floor((Date.now() - position.timestamp) / 60_000)),
  } : null;

async function isAvailable() {
  const { status } = await ExpoLocation.getForegroundPermissionsAsync();
  return status === 'granted' && (await ExpoLocation.hasServicesEnabledAsync());
}

const lastKnown = () => ExpoLocation.getLastKnownPositionAsync().catch(() => null);

const DIALOG_MS = 60_000;
const PATIENCE_MS = 15_000;
const FIRST_FIX_MS = 40_000;
const RETRY_MS = 500;

async function within<T>(work: Promise<T>, ms: number): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), ms); });
  try {
    return await Promise.race([work, late]);
  } finally {
    clearTimeout(timer);
  }
}

const askToTurnOn = () => within(ExpoLocation.enableNetworkProviderAsync().then(() => true, () => false), DIALOG_MS);

/**
 * La posició d'ara. Just després de donar el permís o d'encendre la ubicació, Android respon
 * de seguida que encara no en té cap, o que encara és apagada: es torna a demanar fins que n'hi ha.
 */
async function read(accuracy: ExpoLocation.Accuracy, acceptsLast: boolean) {
  const { status } = await ExpoLocation.requestForegroundPermissionsAsync();
  if (status !== 'granted') return null;
  const isTurnedOn = await askToTurnOn();
  let waiting = true;
  const attempts = async () => {
    while (waiting) {
      const position = await ExpoLocation.getCurrentPositionAsync({ accuracy, mayShowUserSettingsDialog: false }).catch(() => null)
        ?? (acceptsLast ? await lastKnown() : null);
      if (position || !(isTurnedOn || (await ExpoLocation.hasServicesEnabledAsync().catch(() => false)))) return position;
      await new Promise((resolve) => setTimeout(resolve, RETRY_MS));
    }
    return null;
  };
  const search = attempts();
  try {
    return await within(search, PATIENCE_MS)
      ?? await lastKnown()
      ?? await within(search, FIRST_FIX_MS - PATIENCE_MS)
      ?? await lastKnown();
  } finally {
    waiting = false;
  }
}

export const deviceLocation: LocationRepository = {
  getCurrent: async () => toCoordinates(await read(ExpoLocation.Accuracy.Balanced, true)),
  getExact: async () => toExact(await read(ExpoLocation.Accuracy.High, false)),
  async getLastKnown() {
    return (await isAvailable()) ? toCoordinates(await lastKnown()) : null;
  },
  isAvailable,
};
