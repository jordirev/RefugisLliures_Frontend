import * as ExpoLocation from 'expo-location';
import type { LocationRepository } from '../types';

const toCoordinates = (position: ExpoLocation.LocationObject | null) =>
  position ? { latitude: position.coords.latitude, longitude: position.coords.longitude } : null;

async function isAvailable() {
  const { status } = await ExpoLocation.getForegroundPermissionsAsync();
  return status === 'granted' && (await ExpoLocation.hasServicesEnabledAsync());
}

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
  async getLastKnown() {
    return (await isAvailable()) ? toCoordinates(await ExpoLocation.getLastKnownPositionAsync()) : null;
  },
  isAvailable,
};
