import type { OutboxJob } from '../../../features/shared/outbox';
import { kindKey, placeOfUnsent } from '../../../features/shared/unsentJobs';

const file = { uri: 'x', contentType: 'image/webp', size: 1, mediaType: 'image' as const };
const jobs: [string, OutboxJob, string, object | undefined][] = [
  ['un dubte', { kind: 'doubt', refugeId: 'a', message: 'x' }, 'Refuge', { id: 'a', section: 'doubts' }],
  ['una resposta', { kind: 'answer', refugeId: 'a', doubtId: 'd', message: 'x' }, 'Refuge', { id: 'a', section: 'doubts' }],
  ['una experiència', { kind: 'experience', refugeId: 'a', input: { refuge_id: 'a', comment: 'x', condition: 3 } }, 'Refuge', { id: 'a', section: 'experiences' }],
  ['les fotos d\'una experiència', { kind: 'media', refugeId: 'a', experienceId: 'e', files: [file] }, 'Refuge', { id: 'a', section: 'experiences' }],
  ['les fotos d\'un refugi', { kind: 'media', refugeId: 'a', files: [file] }, 'Refuge', { id: 'a', section: 'photos' }],
  ['les fotos d\'una reforma', { kind: 'media', refugeId: 'a', renovationId: 'r', files: [file] }, 'Renovation', { id: 'r' }],
  ['una nit', { kind: 'visit', refugeId: 'a', date: '2026-12-30', people: 2 }, 'RefugeVisits', { id: 'a', date: '2026-12-30' }],
  ['un refugi visitat', { kind: 'visited', refugeId: 'a', date: '2026-12-20' }, 'Refuge', { id: 'a' }],
  ['un refugi desmarcat', { kind: 'visited', refugeId: 'a', date: null }, 'Refuge', { id: 'a' }],
  ['un preferit', { kind: 'favourite', refugeId: 'a', on: true }, 'Refuge', { id: 'a' }],
  ['una correcció', { kind: 'correction', refugeId: 'a', payload: {}, comment: 'x' }, 'MyProposals', undefined],
  ['un refugi nou', { kind: 'refuge', payload: {} as never, form: {} as never }, 'MyProposals', undefined],
];

it.each(jobs)('%s és a la seva pantalla', (_what, job, name, params) => expect(placeOfUnsent(job)).toEqual({ name, params }));

it.each<[OutboxJob, string]>([
  [{ kind: 'visited', refugeId: 'a', date: '2026-12-20' }, 'visited'],
  [{ kind: 'visited', refugeId: 'a', date: null }, 'unvisited'],
  [{ kind: 'favourite', refugeId: 'a', on: true }, 'favourite'],
  [{ kind: 'favourite', refugeId: 'a', on: false }, 'unfavourite'],
])('%j es diu «%s» a la llista del que espera', (job, key) => expect(kindKey(job)).toBe(key));
