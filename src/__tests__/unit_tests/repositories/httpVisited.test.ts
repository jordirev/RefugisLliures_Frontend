import { httpRepositories } from '../../../repositories/http';
import { UsersService } from '../../../services/UsersService';

afterEach(() => jest.restoreAllMocks());

it('desmarcar un refugi visitat llança si el servidor no ho ha fet', async () => {
  const remove = jest.spyOn(UsersService, 'removeVisitedRefuge').mockResolvedValue(true);
  await expect(httpRepositories.users.removeVisited('u', 'r')).resolves.toBe(true);
  expect(remove).toHaveBeenCalledWith('u', 'r');
  remove.mockResolvedValue(false);
  await expect(httpRepositories.users.removeVisited('u', 'r')).rejects.toThrow();
});
