import { API_BASE_URL } from '../config/api';
import type { RefugiDTO, RefugisResponseDTO } from './dto/RefugiDTO';

const LIST = `${API_BASE_URL}/refuges/`;
const DETAILED = `${LIST}?altitude_min=0`;

async function resultsOf(response: Response): Promise<RefugiDTO[]> {
  if (!response.ok) throw new Error(`Error ${response.status}: ${response.statusText}`);
  const data: RefugisResponseDTO | null = await response.json();
  if (!Array.isArray(data?.results)) throw new Error('Llista de refugis no vàlida');
  return data.results;
}

export async function fetchAllRefuges(get: (url: string) => Promise<Response>): Promise<RefugiDTO[]> {
  const [points, detailed] = await Promise.all([get(LIST).then(resultsOf), get(DETAILED).then(resultsOf)]);
  const byId = new Map(detailed.map((refuge) => [refuge.id, refuge]));
  return points.map((point) => ({ ...point, ...byId.get(point.id) }));
}
