/** La llista sencera de refugis: dues respostes del backend en una. */
import { fetchAllRefuges } from '../../../services/allRefuges';

const point = (id: string) => ({ id, name: `Refugi ${id}`, coord: { lat: 42, long: 1 }, geohash: 'sp' });
const answer = (results: unknown, ok = true) => ({ ok, status: ok ? 200 : 500, statusText: '', json: async () => ({ results }) }) as Response;
const server = (points: unknown, detailed: unknown, ok = true) => jest.fn(async (url: string) => (url.includes('altitude_min=0') ? answer(detailed, ok) : answer(points)));

it('hi són tots, amb totes les dades dels que en tenen', async () => {
  const refuges = await fetchAllRefuges(server([point('a'), point('b')], [{ ...point('a'), type: 'orri', altitude: 2100, condition: 0 }]));
  expect(refuges).toEqual([{ ...point('a'), type: 'orri', altitude: 2100, condition: 0 }, point('b')]);
});

it('si una de les dues falla o no és una llista, és un error: mai una llista a mitges', async () => {
  await expect(fetchAllRefuges(server([point('a')], [], false))).rejects.toThrow('500');
  await expect(fetchAllRefuges(server(undefined, []))).rejects.toThrow('no vàlida');
});
