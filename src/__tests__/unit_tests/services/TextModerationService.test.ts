/** El contracte amb el backend de les denúncies de textos i de la data de la visita. */
import { ExperienceService } from '../../../services/ExperienceService';
import { TextModerationService } from '../../../services/TextModerationService';
import { UsersService } from '../../../services/UsersService';
import { apiGet, apiPatch, apiPost } from '../../../services/apiClient';
import { httpRepositories } from '../../../repositories/http';

jest.mock('../../../services/apiClient', () => ({ apiGet: jest.fn(), apiPost: jest.fn(), apiPatch: jest.fn(), apiDelete: jest.fn(), apiClient: jest.fn() }));

const answer = (status: number, body: unknown) => ({ ok: status < 300, status, json: async () => body });
const [get, post, patch] = [apiGet, apiPost, apiPatch] as unknown as jest.Mock[];
const lastBody = (mock: jest.Mock) => mock.mock.calls.at(-1)![1];
const lastUrl = (mock: jest.Mock) => String(mock.mock.calls.at(-1)![0]);

beforeEach(() => { jest.clearAllMocks(); jest.spyOn(console, 'error').mockImplementation(() => undefined); jest.spyOn(console, 'log').mockImplementation(() => undefined); });

describe('Denunciar un text', () => {
  it('envia el tipus, l\'id i el motiu, i els detalls només si n\'hi ha', async () => {
    post.mockResolvedValue(answer(201, { id: 'x' }));
    await httpRepositories.moderation.reportText({ kind: 'answer', id: 'a1', reason: 'other', details: ' Molesta ' });
    expect(lastUrl(post)).toMatch(/\/text-reports\/$/);
    expect(lastBody(post)).toEqual({ content_type: 'answer', content_id: 'a1', reason: 'other', details: 'Molesta' });
    await TextModerationService.reportText({ content_type: 'doubt', content_id: 'd1', reason: 'hate_speech', details: '  ' });
    expect(lastBody(post)).toEqual({ content_type: 'doubt', content_id: 'd1', reason: 'hate_speech' });
  });
  it.each([[403, 'own_content'], [403, 'user_blocked'], [409, 'already_reported'], [404, 'not_found']])('%i %s arriba amb el seu codi', async (status, code) => {
    post.mockResolvedValue(answer(status, { error: 'x', code }));
    await expect(TextModerationService.reportText({ content_type: 'doubt', content_id: 'd', reason: 'other' })).rejects.toMatchObject({ code, status });
  });
});

describe('Revisar textos', () => {
  it('llegeix la llista i en fa models', async () => {
    get.mockResolvedValue(answer(200, { count: 1, reports: [{ id: '1', content_type: 'doubt', content_id: 'd', text: 'Hola', current_text: null, refuge_id: null, reason: 'other', status: 'pending' }] }));
    expect(await httpRepositories.moderation.listTextReports('pending')).toEqual([expect.objectContaining({ id: '1', text: 'Hola', current_text: null, refuge_name: null })]);
    expect(lastUrl(get)).toMatch(/\/admin\/text-reports\/\?status=pending$/);
  });
  it('un 404 sense codi i una foto pendent es distingeixen', async () => {
    patch.mockResolvedValueOnce(answer(404, { error: 'Report not found' })).mockResolvedValueOnce(answer(409, { error: 'x', code: 'media_review_pending' }));
    const resolve = () => TextModerationService.resolveTextReport('1', { action: 'remove', statement: ' Motiu ' });
    await expect(resolve()).rejects.toMatchObject({ code: 'not_found' });
    await expect(resolve()).rejects.toMatchObject({ code: 'media_review_pending' });
    expect(lastBody(patch)).toEqual({ action: 'remove', statement: 'Motiu' });
  });
});

describe('Data de la visita', () => {
  it('s\'envia amb l\'experiència i en editar-la, i no hi va si no se sap', async () => {
    post.mockResolvedValue(answer(201, { experience: {} }));
    patch.mockResolvedValue(answer(200, { experience: {} }));
    await ExperienceService.createExperience({ refuge_id: 'r', comment: 'c', condition: 2, visited_on: '2026-12-20' });
    expect(lastBody(post)).toEqual({ refuge_id: 'r', comment: 'c', condition: 2, visited_on: '2026-12-20' });
    await ExperienceService.updateExperience('e', { condition: 0 });
    expect(lastBody(patch)).toEqual({ condition: 0 });
  });
  it('els refugis visitats porten la data, o null si el servidor no la sap', async () => {
    const refuge = { id: 'r', name: 'Refugi', coord: { lat: 1, long: 2 } };
    get.mockResolvedValue(answer(200, { count: 2, results: [{ ...refuge, visited_on: '2026-08-08' }, { ...refuge, id: 's', visited_on: null }] }));
    const items = await httpRepositories.users.listVisitedWithDates('marta');
    expect(items.map((item) => [item.refuge.id, item.visited_on])).toEqual([['r', '2026-08-08'], ['s', null]]);
    expect(items[0].refuge).not.toHaveProperty('visited_on');
    post.mockResolvedValue(answer(200, refuge));
    await UsersService.addVisitedRefuge('marta', 'r', '2026-12-20');
    expect(lastBody(post)).toEqual({ refuge_id: 'r', visited_on: '2026-12-20' });
  });
});
