import { groupPhotos, photoDate, photoRows } from '../../../features/refuge/photoGroups';
import { buildGpx, buildKml } from '../../../features/shared/exportPoint';
import { tilesAround } from '../../../features/shared/mapTiles';
import { fileNameOf } from '../../../features/shared/saveFile';
import { conditionOf, coverOf, distanceKm, kindOf, mediaSource, TYPE_BY_KIND } from '../../../features/shared/refugeView';
import type { ImageMetadata, Location } from '../../../models';

const photo = (key: string, uploaded_at: string): ImageMetadata => ({ key, url: `https://x/${key}?sig=1`, uploaded_at, creator_uid: 'u' });

describe('Com s\'ensenya un refugi', () => {
  it('el mapa quiet omple el requadre, i unes coordenades impossibles el deixen buit', () => {
    expect(tilesAround(42.6, 1.5, 360, 168).length).toBeGreaterThanOrEqual(2);
    [[1e9, 1.5], [90, 1.5], [42.6, 1e9], [NaN, 1.5], [42.6, Infinity]].forEach(([lat, lng]) => expect(tilesAround(lat, lng, 360, 168)).toEqual([]));
  });
  it('cada tipus que s\'envia al servidor es torna a llegir igual', () => {
    Object.entries(TYPE_BY_KIND).forEach(([kind, type]) => expect(kindOf(type)).toBe(kind));
    expect(kindOf('Fermée')).toBe('closed');
    expect(kindOf('desconegut')).toBe('open');
  });
  it('l\'estat s\'arrodoneix, el zero és un estat i sense valoracions no n\'hi ha', () => {
    expect([conditionOf({ condition: 0 }), conditionOf({ condition: 2.5 }), conditionOf({ condition: undefined })]).toEqual([0, 3, null]);
  });
  it('la memòria de les fotos no depèn de la signatura de l\'adreça', () => {
    expect(mediaSource(photo('a', '2026-01-01'))).toMatchObject({ cacheKey: 'a' });
    expect(mediaSource({ ...photo('a', '2026-01-01'), thumb_url: 'https://x/t' })).toMatchObject({ uri: 'https://x/t', cacheKey: 'a#thumb' });
    expect(coverOf({ type: 'orri', images_metadata: [photo('a', '2026-01-01')] })).toMatchObject({ cacheKey: 'a' });
  });
  it('una foto acabada d\'eliminar deixa de ser la portada mentre es pot desfer', () => {
    const refuge = { type: 'orri', images_metadata: [photo('a', '2026-01-02'), photo('b', '2026-01-01')] };
    expect(coverOf(refuge, new Set(['a']))).toMatchObject({ cacheKey: 'b' });
    expect(coverOf(refuge, new Set(['a', 'b']))).toBe(coverOf({ type: 'orri', images_metadata: [] }));
  });
  it('la distància és la de debò', () => {
    expect(distanceKm({ latitude: 42, longitude: 1 }, { lat: 43, long: 1 })).toBeCloseTo(111.2, 0);
  });
});

describe('Fotos per dates', () => {
  it('les recents per mesos, les antigues per estacions, i el desembre és hivern de l\'any següent', () => {
    const groups = groupPhotos([photo('a', '2026-12-12'), photo('b', '2026-12-02'), photo('c', '2026-07-03'), photo('d', '2025-12-20'), photo('e', '2026-01-10')], new Date('2026-12-20T10:00:00Z'));
    expect(groups.map((group) => [group.id, group.photos.length])).toEqual([['2026-12', 2], ['summer-2026', 1], ['winter-2026', 2]]);
  });
  it('una foto importada va al dia que es va fer, no al que va arribar a l\'app', () => {
    const imported = { ...photo('a', '2026-12-25T10:00:00+01:00'), taken_at: '2012-08-19T20:27:55+02:00' };
    expect(photoDate(imported)).toBe(imported.taken_at);
    expect(groupPhotos([imported], new Date('2026-12-25T12:00:00Z'))[0].id).toBe('summer-2012');
    // Un rellotge de càmera avançat no pot posar la foto al futur
    expect(photoDate({ ...imported, taken_at: '2031-01-01T00:00:00+01:00' })).toBe(imported.uploaded_at);
    expect(photoDate(photo('b', '2026-01-01'))).toBe('2026-01-01');
  });
  it('si són senars, la primera va sola', () => {
    expect(photoRows([1, 2, 3].map((n) => photo(String(n), '2026-01-01'))).map((row) => row.length)).toEqual([1, 2]);
    expect(photoRows([])).toEqual([]);
  });
});

describe('Exportar el punt', () => {
  const refuge = { name: 'Cabana <A> & B', description: 'Text amb ]]> dins', coord: { lat: 42.5, long: 0.3 }, altitude: 0 } as Location;
  it('els textos no trenquen el fitxer i l\'altitud zero hi és', () => {
    const gpx = buildGpx(refuge);
    expect(gpx).toContain('lat="42.5" lon="0.3"');
    expect(gpx).toContain('<ele>0</ele>');
    expect(gpx).toContain('<![CDATA[Cabana <A> & B]]>');
    expect(gpx).toContain(']]]]><![CDATA[>');
    expect(buildKml(refuge)).toContain('<coordinates>0.3,42.5,0</coordinates>');
  });
  it('el nom del fitxer és vàlid', () => expect(fileNameOf('Cabana: A/B', 'gpx')).toBe('Cabana__A_B.gpx'));
});
