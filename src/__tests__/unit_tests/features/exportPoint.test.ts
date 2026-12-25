/** El fitxer del punt per al GPS: què porta i on es desa a cada sistema. */
import { Platform } from 'react-native';
import { Directory } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { buildGpx, buildKml, exportPoint } from '../../../features/shared/exportPoint';
import { fileNameOf } from '../../../features/shared/saveFile';
import type { Location } from '../../../models';

const refuge = { id: 'x', name: 'Cabana: d\'en ]]> Pau/2', description: 'Sota el <coll>', altitude: 1860, coord: { lat: 42.5, long: 0.3 } } as Location;
const os = Platform.OS;
const setOS = (value: string) => Object.defineProperty(Platform, 'OS', { value, configurable: true });
afterEach(() => { setOS(os); jest.clearAllMocks(); });

it('el GPX i el KML porten el punt, i el text no pot trencar el fitxer', () => {
  expect(buildGpx(refuge)).toContain('<wpt lat="42.5" lon="0.3">\n    <ele>1860</ele>');
  expect(buildKml(refuge)).toContain('<coordinates>0.3,42.5,1860</coordinates>');
  for (const text of [buildGpx(refuge), buildKml(refuge)]) expect(text).toContain(']]]]><![CDATA[>');
  expect(buildKml(refuge)).toContain('&lt;coll&gt;');
  const unknown = { ...refuge, altitude: undefined, description: undefined } as Location;
  expect(buildGpx(unknown)).not.toContain('<ele>');
  expect(buildKml(unknown)).toContain('0.3,42.5,0');
});

it('el nom del fitxer no porta caràcters prohibits', () => expect(fileNameOf('Cabana: d\'en Pau/2', 'gpx')).toBe('Cabana__d\'en_Pau_2.gpx'));

it('a iOS es comparteix', async () => {
  setOS('ios');
  expect(await exportPoint(refuge, 'gpx')).toBe(true);
  expect(Sharing.shareAsync).toHaveBeenCalledWith(expect.stringMatching(/\.gpx$/), { mimeType: 'application/gpx+xml' });
});

it('a Android es tria la carpeta, i cancel·lar no és cap error', async () => {
  setOS('android');
  expect(await exportPoint(refuge, 'kml')).toBe(true);
  expect(Sharing.shareAsync).not.toHaveBeenCalled();
  (Directory.pickDirectoryAsync as jest.Mock).mockRejectedValueOnce(new Error('cancelled'));
  expect(await exportPoint(refuge, 'kml')).toBe(false);
});

it('al web es baixa', async () => {
  setOS('web');
  const link = { click: jest.fn(), href: '', download: '' };
  const before = (globalThis as any).document;
  (globalThis as any).document = { createElement: () => link };
  Object.assign(URL, { createObjectURL: () => 'blob:1', revokeObjectURL: jest.fn() });
  expect(await exportPoint(refuge, 'gpx')).toBe(true);
  expect(link).toMatchObject({ href: 'blob:1', download: expect.stringMatching(/\.gpx$/) });
  expect(link.click).toHaveBeenCalled();
  (globalThis as any).document = before;
});
