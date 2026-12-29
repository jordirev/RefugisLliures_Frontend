import { mockNavigation, renderScreen } from '../../testHelpers/renderScreen';
import { t } from '../../testHelpers/realCatalan';
import { isolateTests, press, seeText, WAIT } from '../../testHelpers/actions';
import { act, screen, waitFor, within } from '@testing-library/react-native';
import { RefugeScreen } from '../../../features/refuge';
import { formatRange } from '../../../features/renovations/renovationView';
import { avalancheRepository, renovationRepository } from '../../../repositories';
import type { Renovation } from '../../../models';
import { addDays } from '../../../utils/dates';
import { getTodayMadridDateString } from '../../../utils/visitLimits';

isolateTests();
const REFUGE = 'armena';
const inDays = (days: number) => addDays(getTodayMadridDateString(), days);
const renovation = (id: string, from: number, to: number, refuge_id = REFUGE): Renovation =>
  ({ id, refuge_id, creator_uid: 'pau', ini_date: inDays(from), fin_date: inDays(to), description: 'Sostre', participants_uids: [] });
const rangeOf = (item: Renovation) => formatRange(item.ini_date, item.fin_date, 'ca', t);

async function openRefuge(items: Renovation[]) {
  const list = jest.spyOn(renovationRepository, 'list').mockResolvedValue(items);
  await renderScreen(RefugeScreen, { id: REFUGE });
  await screen.findByTestId('refuge-screen', {}, WAIT);
  await waitFor(() => expect(list).toHaveBeenCalled(), WAIT);
  await act(async () => { await Promise.resolve(); });
  return list;
}
const notices = () => screen.queryAllByTestId(/^renovation-notice-/).map(({ props }) => props.testID.replace('renovation-notice-', ''));

describe('Avís de reforma a la fitxa del refugi', () => {
  it('diu quins dies n\'hi haurà una, i en tocar-lo s\'obre', async () => {
    const soon = renovation('soon', 5, 7);
    await openRefuge([soon]);
    await seeText(t('reform.noticeSoon'));
    expect(screen.getByText(rangeOf(soon))).toBeTruthy();
    await press('open-renovation-soon');
    expect(mockNavigation.navigate).toHaveBeenCalledWith('Renovation', { id: 'soon' });
  });

  it('surt des de dues setmanes abans fins a l\'últim dia, de la més propera a la més llunyana', async () => {
    await openRefuge([renovation('day15', 15, 16), renovation('day14', 14, 30), renovation('tomorrow', 1, 1), renovation('lastDay', -2, 0), renovation('over', -3, -1)]);
    await seeText(t('reform.noticeNow'));
    expect(notices()).toEqual(['lastDay', 'tomorrow', 'day14']);
  });

  it('el mateix dia que comença ja diu que s\'està fent', async () => {
    await openRefuge([renovation('today', 0, 1)]);
    await seeText(t('reform.noticeNow'));
    expect(screen.queryByText(t('reform.noticeSoon'))).toBeNull();
  });

  it('comparteix un sol apartat amb el perill d\'allaus, que va primer', async () => {
    await openRefuge([renovation('soon', 5, 7)]);
    await seeText(t('reform.noticeSoon'));
    await screen.findByTestId('avalanche-bulletin', {}, WAIT);
    expect(screen.queryByText(t('refugePage.notices'))).toBeNull();
    expect(screen.getAllByLabelText(new RegExp(`^${t('refugePage.notices')}\\. `))).toHaveLength(1);
    const section = within(screen.getByTestId('refuge-notices')).getAllByTestId(/^(avalanche-bulletin|open-renovation-soon)$/);
    expect(section.map(({ props }) => props.testID)).toEqual(['avalanche-bulletin', 'open-renovation-soon']);
  });

  it('sense cap avís, l\'apartat no hi és', async () => {
    jest.spyOn(avalancheRepository, 'listZones').mockResolvedValue([]);
    await openRefuge([renovation('later', 20, 21)]);
    await seeText(t('refugePage.arrive'));
    expect(screen.queryByTestId('refuge-notices')).toBeNull();
  });

  it('no avisa de les d\'un altre refugi', async () => {
    await openRefuge([renovation('other', 3, 3, 'aula'), renovation('here', 4, 4)]);
    await seeText(t('reform.noticeSoon'));
    expect(notices()).toEqual(['here']);
  });

  it('si no es poden carregar, la fitxa surt igual', async () => {
    jest.spyOn(renovationRepository, 'list').mockRejectedValue(new Error('x'));
    await renderScreen(RefugeScreen, { id: REFUGE });
    await seeText(t('refugePage.arrive'));
    expect(notices()).toEqual([]);
  });
});
