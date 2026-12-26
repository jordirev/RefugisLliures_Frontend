import type { ImageMetadata } from '../../models';

export type Season = 'winter' | 'spring' | 'summer' | 'autumn';
export type PhotoGroup = { id: string; photos: ImageMetadata[] } & ({ kind: 'month'; month: string } | { kind: 'season'; season: Season; year: number });

const SEASONS: readonly Season[] = ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter'];
const RECENT_DAYS = 92;

/** Quan es va fer la foto. Sense data de presa, o amb el rellotge de la càmera avançat, quan va arribar a l'app. */
export const photoDate = ({ taken_at, uploaded_at }: Pick<ImageMetadata, 'taken_at' | 'uploaded_at'>): string => (taken_at && Date.parse(taken_at) <= Date.parse(uploaded_at) ? taken_at : uploaded_at);

/** Les fotos recents, per mesos; les antigues, per estacions, que és com es recorda un refugi. */
export function groupPhotos(photos: readonly ImageMetadata[], now: Date = new Date()): PhotoGroup[] {
  const groups = new Map<string, PhotoGroup>();
  for (const photo of photos) {
    const date = photoDate(photo);
    const month = date.slice(0, 7);
    const [year, number] = month.split('-').map(Number);
    const isRecent = now.getTime() - new Date(date).getTime() < RECENT_DAYS * 86_400_000;
    const season = SEASONS[number - 1];
    // El desembre és l'hivern de l'any que comença
    const seasonYear = number === 12 ? year + 1 : year;
    const id = isRecent ? month : `${season}-${seasonYear}`;
    const group = groups.get(id) ?? (isRecent ? { id, kind: 'month', month, photos: [] } : { id, kind: 'season', season, year: seasonYear, photos: [] });
    group.photos.push(photo);
    groups.set(id, group);
  }
  return [...groups.values()];
}

/** Files de la graella: si són senars, la primera foto ocupa tota l'amplada. */
export function photoRows(photos: readonly ImageMetadata[]): ImageMetadata[][] {
  const odd = photos.length % 2;
  const rows: ImageMetadata[][] = odd ? [[photos[0]]] : [];
  for (let index = odd; index < photos.length; index += 2) rows.push(photos.slice(index, index + 2));
  return rows;
}
