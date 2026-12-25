import * as ExpoLocation from 'expo-location';
import type { LocationRepository } from '../types';

const toCoordinates = (position: ExpoLocation.LocationObject | null) =>
  position ? { latitude: position.coords.latitude, longitude: position.coords.longitude } : null;

async function isAvailable() {
  const { status } = await ExpoLocation.getForegroundPermissionsAsync();
  return status === 'granted' && (await ExpoLocation.hasServicesEnabledAsync());
}

/** Sota sostre o entre parets el GPS pot no respondre mai: qui demana ajuda no s'hi pot quedar esperant. */
const EXACT_TIMEOUT_MS = 15_000;

const toExact = (position: ExpoLocation.LocationObject | null) =>
  position ? {
    latitude: position.coords.latitude,
    longitude: position.coords.longitude,
    accuracy: position.coords.accuracy,
    minutesOld: Math.max(0, Math.floor((Date.now() - position.timestamp) / 60_000)),
  } : null;

export const deviceLocation: LocationRepository = {
  async getCurrent() {
    const { status } = await ExpoLocation.requestForegroundPermissionsAsync();
    if (status !== 'granted') return null;
    try {
      return toCoordinates(await ExpoLocation.getCurrentPositionAsync({ accuracy: ExpoLocation.Accuracy.Balanced }));
    } catch {
      return toCoordinates(await ExpoLocation.getLastKnownPositionAsync());
    }
  },
  async getExact() {
    const { status } = await ExpoLocation.requestForegroundPermissionsAsync();
    if (status !== 'granted') return null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<null>((resolve) => { timer = setTimeout(() => resolve(null), EXACT_TIMEOUT_MS); });
    const position = await Promise.race([
      ExpoLocation.getCurrentPositionAsync({ accuracy: ExpoLocation.Accuracy.High }).catch(() => null),
      late,
    ]);
    clearTimeout(timer);
    return toExact(position ?? await ExpoLocation.getLastKnownPositionAsync());
  },
  async getLastKnown() {
    return (await isAvailable()) ? toCoordinates(await ExpoLocation.getLastKnownPositionAsync()) : null;
  },
  isAvailable,
};
