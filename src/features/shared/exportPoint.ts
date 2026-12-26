/** Punt d'un refugi per al GPS (GPX) o Google Earth (KML). */
import type { Location } from '../../models';
import { fileNameOf, saveFile } from './saveFile';

const cdata = (text: string) => `<![CDATA[${text.replaceAll(']]>', ']]]]><![CDATA[>')}]]>`;

/** Google Earth pinta la descripció com una pàgina web, també dins d'un CDATA. */
const plain = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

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
      <description>${cdata(plain(description ?? ''))}</description>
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

/** Desa el fitxer on digui l'usuari. Torna fals si cancel·la. */
export function exportPoint(refuge: Location, format: PointFormat): Promise<boolean> {
  const { build, mime } = FORMATS[format];
  return saveFile(fileNameOf(refuge.name, format), mime, build(refuge));
}
