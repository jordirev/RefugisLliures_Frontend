/** Punt d'un refugi per al GPS (GPX) o Google Earth (KML). */
import { Platform } from 'react-native';
import type { Location } from '../../models';

const cdata = (text: string) => `<![CDATA[${text.replaceAll(']]>', ']]]]><![CDATA[>')}]]>`;

export function buildGpx({ name, description, coord, altitude }: Location): string {
  const elevation = typeof altitude === 'number' ? `\n    <ele>${altitude}</ele>` : '';
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="RefugisLliures" xmlns="http://www.topografix.com/GPX/1/1">
  <wpt lat="${coord.lat}" lon="${coord.long}">${elevation}
    <name>${cdata(name)}</name>
    <desc>${cdata(description ?? '')}</desc>
  </wpt>
</gpx>`;
}

export function buildKml({ name, description, coord, altitude }: Location): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <Placemark>
      <name>${cdata(name)}</name>
      <description>${cdata(description ?? '')}</description>
      <Point><coordinates>${coord.long},${coord.lat},${altitude ?? 0}</coordinates></Point>
    </Placemark>
  </Document>
</kml>`;
}

const FORMATS = {
  gpx: { build: buildGpx, mime: 'application/gpx+xml' },
  kml: { build: buildKml, mime: 'application/vnd.google-earth.kml+xml' },
} as const;
export type PointFormat = keyof typeof FORMATS;

export const fileNameOf = (name: string, format: string) => `${name.replace(/[\\/:*?"<>|]+/g, '_').replace(/\s+/g, '_').slice(0, 120)}.${format}`;

/** Desa el fitxer on digui l'usuari. Torna fals si cancel·la. */
export async function exportPoint(refuge: Location, format: PointFormat): Promise<boolean> {
  const { build, mime } = FORMATS[format];
  const content = build(refuge);
  const fileName = fileNameOf(refuge.name, format);
  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(new Blob([content], { type: `${mime};charset=utf-8` }));
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(url);
    return true;
  }
  const { Directory, File, Paths } = await import('expo-file-system');
  if (Platform.OS === 'android') {
    let directory: InstanceType<typeof Directory>;
    try {
      directory = await Directory.pickDirectoryAsync();
    } catch {
      return false;
    }
    await directory.createFile(fileName, mime).write(content);
    return true;
  }
  const Sharing = await import('expo-sharing');
  const file = new File(Paths.cache, fileName);
  file.create({ overwrite: true });
  await file.write(content);
  await Sharing.shareAsync(file.uri, { mimeType: mime });
  return true;
}
