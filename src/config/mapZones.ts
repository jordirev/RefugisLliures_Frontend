/** Un tros dels Pirineus que es pot baixar. Els noms són de lloc i no es tradueixen. */
export interface OfflineZone { id: string; name: string; bounds: MapBounds }
export interface MapBounds { west: number; east: number; south: number; north: number }

const zone = (id: string, name: string, west: number, east: number, south: number, north: number): OfflineZone => ({ id, name, bounds: { west, east, south, north } });

/**
 * D'oest a est, sense buits ni encavallaments: cada refugi cau en una zona i només en una.
 * Segueixen els massissos i els parcs. Un `id` no pot canviar: és el que recorda què hi ha baixat.
 */
export const MAP_ZONES: readonly OfflineZone[] = [
  zone('baztan', 'Baztan', -2, -1.45, 42.75, 43.4),
  zone('irati', 'Irati', -1.45, -0.95, 42.75, 43.4),
  zone('penya', 'San Juan de la Peña', -1.05, -0.4, 42.2, 42.6),
  zone('anso', 'Ansó, Aspe', -0.95, -0.5, 42.6, 43.15),
  zone('ossau', 'Ossau, Tena', -0.5, -0.1, 42.6, 43.15),
  zone('guara', 'Guara', -0.4, 0.2, 42.2, 42.6),
  zone('ordesa', 'Ordesa, Gavarnie', -0.1, 0.3, 42.6, 43.15),
  zone('cotiella', 'Cotiella, Turbón', 0.2, 0.75, 42.2, 42.6),
  zone('posets', 'Posets, Louron', 0.3, 0.6, 42.6, 43.15),
  zone('maladeta', 'Maladeta, Aran', 0.6, 0.95, 42.6, 43.15),
  zone('aiguestortes', 'Aigüestortes', 0.75, 1.35, 42.2, 42.6),
  zone('valier', 'Mont Valier', 0.95, 1.35, 42.6, 43.15),
  zone('montcalm', 'Pica d’Estats', 1.35, 1.75, 42.65, 43.15),
  zone('andorra', 'Andorra', 1.35, 1.8, 42.42, 42.65),
  zone('cadi', 'Cadí-Moixeró', 1.35, 2, 42.2, 42.42),
  zone('orlu', 'Orlu', 1.75, 2.15, 42.65, 43.15),
  zone('carlit', 'Carlit, Cerdanya', 1.8, 2.15, 42.42, 42.65),
  zone('nuria', 'Núria, Ulldeter', 2, 2.45, 42.2, 42.42),
  zone('donezan', 'Donezan', 2.15, 2.6, 42.65, 43.15),
  zone('canigo', 'Canigó', 2.15, 2.9, 42.42, 42.65),
  zone('garrotxa', 'Alta Garrotxa', 2.45, 2.9, 42.2, 42.42),
  zone('albera', 'Albera', 2.9, 3.35, 42.2, 42.65),
];
/** Totes les zones. Es baixa de lluny amb qualsevol d'elles perquè el mapa no comenci en blanc. */
export const WHOLE_MAP: MapBounds = {
  west: Math.min(...MAP_ZONES.map(({ bounds }) => bounds.west)),
  east: Math.max(...MAP_ZONES.map(({ bounds }) => bounds.east)),
  south: Math.min(...MAP_ZONES.map(({ bounds }) => bounds.south)),
  north: Math.max(...MAP_ZONES.map(({ bounds }) => bounds.north)),
};

export const contains = ({ west, east, south, north }: MapBounds, lat: number, lng: number) => lng >= west && lng < east && lat >= south && lat < north;
export const zoneAt = (lat: number, lng: number) => MAP_ZONES.find(({ bounds }) => contains(bounds, lat, lng));
