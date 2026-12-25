import type { AvalancheLevel, AvalancheProblem, AvalancheZone } from '../../models';
import type { AvalancheZoneDTO } from '../dto/AvalancheDTO';

const PROBLEMS: readonly string[] = ['new_snow', 'wind_slab', 'persistent_weak_layers', 'wet_snow', 'gliding_snow'];

/** Un número que no sigui de l'escala no és cap perill conegut: val més dir que no se sap. */
const levelOf = (value: number | null | undefined) => (Number.isInteger(value) && value! >= 1 && value! <= 5 ? (value as AvalancheLevel) : null);
const webLink = (url: string | null | undefined) => (url && /^https?:\/\//i.test(url) ? url : null);

export function mapAvalancheZoneFromDTO(dto: AvalancheZoneDTO): AvalancheZone {
  const above = levelOf(dto.level_above);
  const below = levelOf(dto.level_below);
  const limit = dto.altitude_limit;
  return {
    id: dto.id,
    name: dto.name,
    provider: { name: dto.provider.name, url: webLink(dto.provider.url) ?? '' },
    level: levelOf(dto.level),
    byAltitude: typeof limit === 'number' && above && below && above !== below ? { limit, above, below } : null,
    problems: (dto.problems ?? []).filter((problem): problem is AvalancheProblem => PROBLEMS.includes(problem)),
    valid_to: dto.valid_to,
    bulletin_url: webLink(dto.bulletin_url),
    geometry: dto.geometry as AvalancheZone['geometry'],
  };
}
