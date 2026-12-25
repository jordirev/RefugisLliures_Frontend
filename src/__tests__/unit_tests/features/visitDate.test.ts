/** El dia de la visita que s'escriu en una experiència ha d'arribar al servidor. */
import { httpRepositories } from '../../../repositories/http';
import { ExperienceService } from '../../../services/ExperienceService';

afterEach(() => jest.restoreAllMocks());
const dto = { id: 'e', refuge_id: 'r', creator_uid: 'u', modified_at: '2026-12-24', comment: 'c', condition: 2 };

it('en crear-la i en corregir-la', async () => {
  const create = jest.spyOn(ExperienceService, 'createExperience').mockResolvedValue({ experience: dto } as any);
  const update = jest.spyOn(ExperienceService, 'updateExperience').mockResolvedValue({ experience: dto } as any);
  await httpRepositories.experiences.create({ refuge_id: 'r', comment: 'c', condition: 2, visited_on: '2026-12-20' });
  await httpRepositories.experiences.update('e', { comment: 'c', condition: 2, visited_on: '2026-12-21' });
  expect(create.mock.calls[0][0]).toMatchObject({ visited_on: '2026-12-20' });
  expect(update.mock.calls[0][1]).toMatchObject({ visited_on: '2026-12-21' });
});
