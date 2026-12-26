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

/** Sota sostre o entre parets el GPS pot no respondre mai: ningú s'hi pot quedar esperant. */
const PATIENCE_MS = 15_000;
const RETRY_MS = 500;

/**
 * La posició d'ara. Just després de donar el permís o d'encendre la ubicació, Android respon
 * de seguida que encara no en té cap: es torna a demanar fins que n'hi ha.
 */
async function read(accuracy: ExpoLocation.Accuracy, acceptsLast: boolean) {
  const { status } = await ExpoLocation.requestForegroundPermissionsAsync();
  if (status !== 'granted') return null;
  let waiting = true;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), PATIENCE_MS); });
  const attempts = async () => {
    // El diàleg per encendre la ubicació només surt el primer cop
    for (let first = true; waiting; first = false) {
      const position = await ExpoLocation.getCurrentPositionAsync({ accuracy, mayShowUserSettingsDialog: first }).catch(() => null)
        ?? (acceptsLast ? await lastKnown() : null);
      if (position || !(await ExpoLocation.hasServicesEnabledAsync().catch(() => false))) return position;
      await new Promise((resolve) => setTimeout(resolve, RETRY_MS));
    }
    return null;
  };
  const position = await Promise.race([attempts(), late]);
  waiting = false;
  clearTimeout(timer);
  return position ?? await lastKnown();
}

export const deviceLocation: LocationRepository = {
  getCurrent: async () => toCoordinates(await read(ExpoLocation.Accuracy.Balanced, true)),
  getExact: async () => toExact(await read(ExpoLocation.Accuracy.High, false)),
  async getLastKnown() {
    return (await isAvailable()) ? toCoordinates(await lastKnown()) : null;
  },
  isAvailable,
};
