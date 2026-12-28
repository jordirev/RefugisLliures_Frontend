import { mockNavigation, renderScreen } from '../../testHelpers/renderScreen';
import { t } from '../../testHelpers/realCatalan';
import { isolateTests, press, seeText, WAIT } from '../../testHelpers/actions';
import { screen, waitFor } from '@testing-library/react-native';
import { RenovationScreen, RenovationsScreen } from '../../../features/renovations';
import { renovationRepository } from '../../../repositories';
import { addDays } from '../../../utils/dates';
import { getTodayMadridDateString } from '../../../utils/visitLimits';

isolateTests();
const isOpen = () => screen.getByTestId('finished-renovations').props.accessibilityState.expanded;
const openMine = async () => {
  await renderScreen(RenovationsScreen, { list: 'mine' });
  return screen.findByTestId('finished-renovations', {}, WAIT);
};

describe('Reformes ja completades', () => {
  it('surten plegades en una sola línia amb quantes n\'hi ha, i es despleguen en tocar-la', async () => {
    const finished = await renovationRepository.listFinished();
    const row = await openMine();
    expect(row.props.accessibilityLabel).toBe(`${t('reform.finished')}, ${t('reform.finishedCount', { count: finished.length })}`);
    expect(isOpen()).toBe(false);
    await press('finished-renovations');
    expect(isOpen()).toBe(true);
    for (const { id } of finished) expect(screen.getByTestId(`renovation-${id}`)).toBeTruthy();
    await press(`renovation-${finished[0].id}`);
    expect(mockNavigation.navigate).toHaveBeenCalledWith('Renovation', { id: finished[0].id });
    await press('finished-renovations');
    expect(isOpen()).toBe(false);
  });

  it('plegades no carreguen cap foto', async () => {
    await openMine();
    const finished = await renovationRepository.listFinished();
    for (const { id } of finished) expect(screen.queryByTestId(`renovation-${id}`, { includeHiddenElements: true })).toBeNull();
  });

  it('només surten a «Les meves»', async () => {
    await openMine();
    expect(screen.getAllByTestId('finished-renovations')).toHaveLength(1);
  });

  it('sense cap d\'acabada, la línia no hi és', async () => {
    jest.spyOn(renovationRepository, 'listFinished').mockResolvedValue([]);
    await renderScreen(RenovationsScreen, { list: 'mine' });
    await seeText(t('reform.sectionOrganising'));
    expect(screen.queryByTestId('finished-renovations')).toBeNull();
  });

  it('sense cap de vigent, segueixen sortint sota el missatge', async () => {
    jest.spyOn(renovationRepository, 'list').mockResolvedValue([]);
    await openMine();
    expect(screen.getByText(t('reform.mineEmptyTitle'))).toBeTruthy();
  });

  it('si no es poden carregar, ho diu a dins i la resta de la llista hi és', async () => {
    const list = jest.spyOn(renovationRepository, 'listFinished').mockRejectedValueOnce(new Error('x'));
    await openMine();
    expect(screen.getByText(t('reform.sectionOrganising'))).toBeTruthy();
    await press('finished-renovations');
    expect(screen.getByText(t('state.errorRenovations'))).toBeTruthy();
    await press('error-retry');
    await waitFor(() => expect(list).toHaveBeenCalledTimes(2), WAIT);
    await waitFor(() => expect(screen.queryByText(t('state.errorRenovations'))).toBeNull(), WAIT);
  });
});

describe('La fitxa d\'una reforma acabada', () => {
  const today = getTodayMadridDateString();
  const open = async (id: string, testID: string, fin_date = addDays(today, -1)) => {
    const base = (await renovationRepository.list()).find((item) => item.id === id)!;
    jest.spyOn(renovationRepository, 'getById').mockResolvedValue({ ...base, ini_date: addDays(today, -3), fin_date });
    await renderScreen(RenovationScreen, { id });
    await screen.findByTestId(testID, {}, WAIT);
  };

  it('qui l\'organitzava la pot llegir però no canviar', async () => {
    await open('r4', 'renovation-over');
    for (const gone of ['edit-renovation', 'cancel-renovation', 'see-people']) expect(screen.queryByTestId(gone)).toBeNull();
    expect(screen.getByText(t('reform.whatDone'))).toBeTruthy();
    expect(screen.getByText(t('reform.whoDone'))).toBeTruthy();
    expect(screen.getByTestId('people-faces')).toBeTruthy();
    expect(screen.getByTestId('open-group')).toBeTruthy();
    expect(screen.queryByText(t('reform.bring'))).toBeNull();
  });

  it('qui no hi era no s\'hi pot apuntar', async () => {
    await open('r1', 'renovation-over');
    expect(screen.queryByTestId('join-renovation')).toBeNull();
    expect(screen.queryByTestId('open-group')).toBeNull();
  });

  it('l\'últim dia encara no s\'ha acabat', async () => {
    await open('r4', 'renovation-organiser', today);
    expect(screen.getByTestId('cancel-renovation')).toBeTruthy();
  });
});
