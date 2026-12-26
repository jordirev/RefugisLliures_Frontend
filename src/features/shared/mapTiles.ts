/** Peces de mapa al voltant d'un punt, per dibuixar un mapa quiet sense cap WebView. */
export const TILE_SIZE = 256;
export const TILE_ZOOM = 14;
const MAX_LATITUDE = 85;

const project = (lat: number, lng: number) => {
  const scale = TILE_SIZE * 2 ** TILE_ZOOM;
  const sin = Math.sin((lat * Math.PI) / 180);
  return { x: ((lng + 180) / 360) * scale, y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * scale };
};

export interface PlacedTile { id: string; x: number; y: number; url: string; left: number; top: number }

/** Les peces que omplen un requadre amb el punt al mig, i on va cadascuna. */
export function tilesAround(lat: number, lng: number, width: number, height: number): PlacedTile[] {
  const centre = project(lat, lng);
  const left = centre.x - width / 2;
  const top = centre.y - height / 2;
  const tiles: PlacedTile[] = [];
  // Més enllà d'aquí no hi ha mapa, i unes coordenades absurdes farien un bucle sense fi
  if (!width || !(Math.abs(lat) <= MAX_LATITUDE && Math.abs(lng) <= 180)) return tiles;
  for (let x = Math.floor(left / TILE_SIZE); x * TILE_SIZE < left + width; x += 1) {
    for (let y = Math.floor(top / TILE_SIZE); y * TILE_SIZE < top + height; y += 1) {
      tiles.push({ id: `${x}-${y}`, x, y, url: `https://a.tile.opentopomap.org/${TILE_ZOOM}/${x}/${y}.png`, left: Math.round(x * TILE_SIZE - left), top: Math.round(y * TILE_SIZE - top) });
    }
  }
  return tiles;
}
