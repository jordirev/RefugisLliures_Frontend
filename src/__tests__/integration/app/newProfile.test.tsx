import { mockNavigation, renderScreen } from '../../testHelpers/renderScreen';
import { t } from '../../testHelpers/realCatalan';
import { isolateTests, press, WAIT } from '../../testHelpers/actions';
import { act, screen, waitFor } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ProfileScreen } from '../../../features/profile';
import { enqueue } from '../../../features/shared/outbox';
import type { User } from '../../../models';
import { moderationRepository, proposalRepository, renovationRepository, userRepository } from '../../../repositories';
import * as seed from '../../../repositories/mock/seed';

isolateTests();

const me = seed.users.find((user) => user.uid === seed.ME)!;
const emptyUser: User = { ...me, favourite_refuges: [], visited_refuges: [], uploaded_photos_keys: [], num_shared_experiences: 0, num_renovated_refuges: 0 };
const reform = { ...seed.renovations[0], creator_uid: 'pau', participants_uids: [] as string[] };
const failure = () => Promise.reject(new Error('x'));
const never = () => new Promise<never>(() => undefined);

const newProfile = (changes: Partial<User> = {}) => ({
  user: jest.spyOn(userRepository, 'getById').mockResolvedValue({ ...emptyUser, ...changes }),
  visited: jest.spyOn(userRepository, 'listVisitedWithDates').mockResolvedValue([]),
  proposals: jest.spyOn(proposalRepository, 'listMine').mockResolvedValue([]),
  renovations: jest.spyOn(renovationRepository, 'list').mockResolvedValue([reform]),
  notices: jest.spyOn(moderationRepository, 'listNotices').mockResolvedValue([]),
});

const start = () => screen.findByTestId('first-steps', {}, WAIT);
const label = (testID: string) => screen.getByTestId(testID).props.accessibilityLabel;
const settle = async (spy: jest.SpyInstance) => {
  await screen.findByTestId('open-my-proposals', {}, WAIT);
  await waitFor(() => expect(spy).toHaveBeenCalled(), WAIT);
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 100)); });
};

beforeEach(() => AsyncStorage.clear());

describe('Un perfil nou', () => {
  it('anima a començar i cada pas porta al seu lloc', async () => {
    newProfile();
    await renderScreen(ProfileScreen);
    expect(await start()).toBeTruthy();
    expect(screen.getByText(t('firstSteps.title'))).toBeTruthy();
    for (const [step, ...target] of [
      ['first-step-save', 'Tabs', { screen: 'Map' }],
      ['first-step-tell', 'Search'],
      ['first-step-reform', 'Tabs', { screen: 'Renovations', params: { list: 'all' } }],
    ] as const) {
      await press(step);
      expect(mockNavigation.navigate).toHaveBeenLastCalledWith(...target);
      expect(label(step)).not.toContain(t('firstSteps.done'));
    }
  });

  it('amb un preferit, el pas queda fet i porta als desats', async () => {
    newProfile({ favourite_refuges: ['armena'] });
    await renderScreen(ProfileScreen);
    await start();
    expect(label('first-step-save')).toContain(t('firstSteps.done'));
    expect(label('first-step-reform')).not.toContain(t('firstSteps.done'));
    await press('first-step-save');
    expect(mockNavigation.navigate).toHaveBeenLastCalledWith('Tabs', { screen: 'Saved', params: { list: 'favourites' } });
  });

  it.each([['s\'hi ha apuntat', { participants_uids: [seed.ME] }], ['l\'organitza', { creator_uid: seed.ME }]])('amb una reforma pendent on %s, el pas queda fet i porta a les seves', async (_name, mine) => {
    newProfile().renovations.mockResolvedValue([{ ...reform, ...mine }]);
    await renderScreen(ProfileScreen);
    await start();
    expect(label('first-step-reform')).toContain(t('firstSteps.done'));
    await press('first-step-reform');
    expect(mockNavigation.navigate).toHaveBeenLastCalledWith('Tabs', { screen: 'Renovations', params: { list: 'mine' } });
  });

  it('un preferit que espera connexió no amaga els passos', async () => {
    newProfile();
    await enqueue({ kind: 'favourite', refugeId: 'armena', on: true });
    await renderScreen(ProfileScreen);
    expect(await screen.findByTestId('open-unsent', {}, WAIT)).toBeTruthy();
    expect(await start()).toBeTruthy();
  });
});

describe('Els primers passos no surten', () => {
  it.each<[string, Partial<User>]>([
    ['un refugi visitat', { visited_refuges: ['armena'] }],
    ['una experiència', { num_shared_experiences: 1 }],
    ['una foto', { uploaded_photos_keys: ['k'] }],
    ['una reforma feta', { num_renovated_refuges: 1 }],
  ])('amb %s', async (_name, changes) => {
    const { visited } = newProfile(changes);
    await renderScreen(ProfileScreen);
    await settle(visited);
    expect(screen.queryByTestId('first-steps')).toBeNull();
  });

  it('amb una proposta enviada, encara que ja estigui aprovada', async () => {
    const { proposals } = newProfile();
    proposals.mockResolvedValue([{ ...seed.proposals[0], status: 'approved' }]);
    await renderScreen(ProfileScreen);
    await settle(proposals);
    expect(screen.queryByTestId('first-steps')).toBeNull();
  });

  it('amb un avís de moderació', async () => {
    const { notices } = newProfile();
    notices.mockResolvedValue(seed.notices);
    await renderScreen(ProfileScreen);
    expect(await screen.findByTestId('open-notices', {}, WAIT)).toBeTruthy();
    await settle(notices);
    expect(screen.queryByTestId('first-steps')).toBeNull();
  });

  it('amb una visita que espera connexió', async () => {
    const { visited } = newProfile();
    await enqueue({ kind: 'visited', refugeId: 'armena', date: '2026-12-01' });
    await renderScreen(ProfileScreen);
    expect(await screen.findByTestId('open-unsent', {}, WAIT)).toBeTruthy();
    await settle(visited);
    expect(screen.queryByTestId('first-steps')).toBeNull();
  });

  it.each([['visited'], ['proposals'], ['renovations'], ['notices']] as const)('mentre es carrega o si falla: %s', async (part) => {
    for (const answer of [never, failure]) {
      const spies = newProfile();
      (spies[part] as jest.SpyInstance).mockImplementation(answer);
      const { unmount } = await renderScreen(ProfileScreen);
      await settle(spies[part]);
      expect(screen.queryByTestId('first-steps')).toBeNull();
      await unmount();
    }
  });
});
