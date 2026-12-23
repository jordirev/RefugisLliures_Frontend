import * as ExpoLocation from 'expo-location';
import type { LocationRepository } from '../types';

const toCoordinates = (position: ExpoLocation.LocationObject | null) =>
  position ? { latitude: position.coords.latitude, longitude: position.coords.longitude } : null;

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
    const { status } = await ExpoLocation.getForegroundPermissionsAsync();
    return status === 'granted' ? toCoordinates(await ExpoLocation.getLastKnownPositionAsync()) : null;
  },
};
