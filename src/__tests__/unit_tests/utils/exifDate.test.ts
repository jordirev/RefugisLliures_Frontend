import { devicePhotos } from '../../../repositories/http/devicePhotos';
import { takenAtOf } from '../../../utils/exifDate';
import * as ImagePicker from 'expo-image-picker';

jest.mock('expo-image-picker');

it('mana la data de captura, amb el desplaçament si la càmera el diu', () => {
  expect(takenAtOf({ DateTimeOriginal: '2024:07:14 18:03:11', OffsetTimeOriginal: '+02:00', DateTime: '2025:01:01 00:00:00' })).toBe('2024-07-14T18:03:11+02:00');
  expect(takenAtOf({ DateTimeOriginal: '2024:07:14 18:03:11' })).toBe('2024-07-14T18:03:11');
  expect(takenAtOf({ DateTime: '2023:02:03 04:05:06' })).toBe('2023-02-03T04:05:06');
});

it.each([null, undefined, {}, { DateTimeOriginal: '0000:00:00 00:00:00' }, { DateTimeOriginal: '    :  :     :  :  ' }, { DateTimeOriginal: 5 }])('sense data de debò no se n’inventa cap: %j', (exif) => {
  expect(takenAtOf(exif as never)).toBeUndefined();
});

it('del que es tria a la galeria només en surt la data, mai la ubicació', async () => {
  jest.mocked(ImagePicker.launchImageLibraryAsync).mockResolvedValue({ canceled: false, assets: [{ uri: 'a.jpg', width: 1, height: 1, exif: { DateTimeOriginal: '2024:07:14 18:03:11', GPSLatitude: 42.5, Model: 'Pixel' } }] });
  expect(await devicePhotos.pick({ imagesOnly: false, limit: 10 })).toEqual([{ uri: 'a.jpg', width: 1, height: 1, takenAt: '2024-07-14T18:03:11' }]);
});
