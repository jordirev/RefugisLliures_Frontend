import type { ConditionLevel, IconName, PhotoFile, PhotoSource, RefugeKind } from '../../design-system';
import type { ImageMetadata, InfoComp, Location } from '../../models';

const KIND_BY_TYPE: Record<string, RefugeKind> = {
  'non garde': 'open',
  'cabane ouverte mais ocupee par le berger l ete': 'shepherd',
  emergence: 'emergency',
  fermee: 'closed',
  orri: 'orri',
};
export const TYPE_BY_KIND: Record<RefugeKind, string> = {
  open: 'non gardé',
  shepherd: 'cabane ouverte mais ocupee par le berger l ete',
  emergency: 'emergence',
  closed: 'fermée',
  orri: 'orri',
};
export const KINDS: readonly RefugeKind[] = ['open', 'orri', 'emergency', 'shepherd', 'closed'];

const normalize = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
export const searchable = normalize;

export const kindOf = (type?: string | null): RefugeKind => KIND_BY_TYPE[typeof type === 'string' ? normalize(type) : ''] ?? 'open';

export const conditionOf = (refuge: Pick<Location, 'condition'>): ConditionLevel | null =>
  typeof refuge.condition === 'number' ? (Math.min(3, Math.max(0, Math.round(refuge.condition))) as ConditionLevel) : null;

export const placeOf = (refuge: Partial<Pick<Location, 'departement' | 'region'>>) => [refuge.region, refuge.departement].filter(Boolean).join(', ');

const TYPE_IMAGES: Record<RefugeKind, number> = {
  open: require('../../assets/images/refuge-types/open.jpg'),
  shepherd: require('../../assets/images/refuge-types/shepherd.jpg'),
  emergency: require('../../assets/images/refuge-types/emergency.jpg'),
  closed: require('../../assets/images/refuge-types/closed.jpg'),
  orri: require('../../assets/images/refuge-types/orri.jpg'),
};
export const kindImage = (kind: RefugeKind) => TYPE_IMAGES[kind];

export const fullSource = (media: ImageMetadata): PhotoFile => ({ uri: media.url, cacheKey: media.key });

export function mediaSource(media: ImageMetadata): PhotoSource {
  const full = fullSource(media);
  if (!media.thumb_url) return { ...full, blurhash: media.blurhash };
  return { uri: media.thumb_url, cacheKey: `${media.key}#thumb`, blurhash: media.blurhash, large: isVideo(media) ? undefined : full };
}

const VIDEO_EXTENSIONS = /\.(mp4|mov|avi|webm|m4v)$/;
export const isVideo = (media: Pick<ImageMetadata, 'url' | 'media_type'>) =>
  media.media_type ? media.media_type === 'video' : VIDEO_EXTENSIONS.test((media.url ?? '').toLowerCase().split('?')[0]);

export const isHidden = (media: Pick<ImageMetadata, 'key' | 'experience_id'>, hidden: ReadonlySet<string>) =>
  hidden.has(media.key) || (!!media.experience_id && hidden.has(media.experience_id));

export function coverOf(refuge: Pick<Location, 'images_metadata' | 'type'>, hidden: ReadonlySet<string> = new Set()): PhotoSource | number {
  const media = refuge.images_metadata?.find((item) => !isHidden(item, hidden) && (!isVideo(item) || item.thumb_url));
  return media ? mediaSource(media) : kindImage(kindOf(refuge.type));
}

export type AmenityKey = keyof InfoComp;
export const AMENITIES: readonly { key: AmenityKey; icon: IconName }[] = [
  { key: 'cheminee', icon: 'chimney' },
  { key: 'poele', icon: 'stove' },
  { key: 'eau', icon: 'water' },
  { key: 'bois', icon: 'wood' },
  { key: 'matelas', icon: 'mattress' },
  { key: 'couvertures', icon: 'blanket' },
  { key: 'bas_flancs', icon: 'bunk' },
  { key: 'lits', icon: 'bed' },
  { key: 'couchage', icon: 'sleepZone' },
  { key: 'mezzanine_etage', icon: 'loft' },
  { key: 'latrines', icon: 'latrine' },
];

const EARTH_KM = 6371;
const radians = (degrees: number) => (degrees * Math.PI) / 180;
export function distanceKm(from: { latitude: number; longitude: number }, to: Location['coord']): number {
  const dLat = radians(to.lat - from.latitude);
  const dLng = radians(to.long - from.longitude);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(radians(from.latitude)) * Math.cos(radians(to.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.sqrt(a));
}
