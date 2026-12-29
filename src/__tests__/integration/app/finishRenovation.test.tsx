/** Donar una reforma per acabada, i les fotos de com ha quedat. */
import { mockControl, mockNavigation, renderScreen } from '../../testHelpers/renderScreen';
import { t } from '../../testHelpers/realCatalan';
import { gone, isolateTests, press, ready, seeText, type, wait, WAIT } from '../../testHelpers/actions';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { queryClient } from '../../../config/queryClient';
import { PhotoViewerScreen, RefugeScreen, UploadPhotosScreen } from '../../../features/refuge';
import { RenovationResultScreen, RenovationScreen } from '../../../features/renovations';
import * as outbox from '../../../features/shared/outbox';
import { EXPLAINED_MS, READ_MS } from '../../../features/shared/useTwoTaps';
import type { ImageMetadata, Renovation } from '../../../models';
import { mediaRepository, renovationRepository } from '../../../repositories';
import { addDays } from '../../../utils/dates';
import { getTodayMadridDateString } from '../../../utils/visitLimits';

isolateTests();
const today = getTodayMadridDateString();
const base: Renovation = { id: 'rx', creator_uid: 'marta', refuge_id: 'armena', ini_date: addDays(today, -2), fin_date: addDays(today, 2), description: 'Canviar la porta', materials_needed: null, group_link: 'https://t.me/+x', participants_uids: ['pau'], finished_at: null };
const ended = { finished_at: `${today}T10:00:00+01:00`, fin_date: today };
const photo = (key: string, renovation_id: string | null, extra: Partial<ImageMetadata> = {}): ImageMetadata => ({ key, url: `https://media.test/${key}.jpg`, uploaded_at: `${today}T09:00:00Z`, creator_uid: 'pau', media_type: 'image', renovation_id, ...extra });

const open = async (change: Partial<Renovation>, testID: string, photos: ImageMetadata[] = []) => {
  jest.spyOn(renovationRepository, 'getById').mockResolvedValue({ ...base, ...change });
  jest.spyOn(mediaRepository, 'listByRefuge').mockResolvedValue(photos);
  await renderScreen(RenovationScreen, { id: 'rx' });
  await screen.findByTestId(testID, {}, WAIT);
};
const confirmFinish = async () => {
  const clock = jest.spyOn(Date, 'now');
  const start = Date.now();
  clock.mockReturnValue(start);
  await press('finish-renovation');
  clock.mockReturnValue(start + READ_MS + 1);
  await press('finish-renovation');
  clock.mockRestore();
};

describe('Donar-la per acabada', () => {
  it('el que passarà es diu en prémer el botó, no abans, i marxa quan ja no es pot confirmar', async () => {
    await open({}, 'renovation-organiser');
    const text = t('reform.finishText', { count: 1 });
    jest.useFakeTimers();
    expect(screen.queryByText(text)).toBeNull();
    await press('finish-renovation');
    expect(screen.getByText(text)).toBeTruthy();
    await wait(EXPLAINED_MS - 100);
    expect(screen.getByText(text)).toBeTruthy();
    expect(screen.getByTestId('finish-renovation').props.accessibilityLabel).toBe(t('reform.tapToConfirm'));
    await wait(200);
    expect(screen.queryByText(text)).toBeNull();
    expect(screen.getByTestId('finish-renovation').props.accessibilityLabel).toBe(t('reform.finish'));
  });

  it('passar d\'un botó a l\'altre canvia l\'avís: mai n\'hi ha dos', async () => {
    await open({}, 'renovation-organiser');
    await press('finish-renovation');
    await press('cancel-renovation');
    expect(screen.getByText(t('reform.cancelText', { count: 1 }))).toBeTruthy();
    expect(screen.queryByText(t('reform.finishText', { count: 1 }))).toBeNull();
  });

  it('demana dos tocs, i després porta a explicar com ha anat', async () => {
    const finish = jest.spyOn(renovationRepository, 'finish').mockResolvedValue({ ...base, ...ended });
    await open({}, 'renovation-organiser');
    await press('finish-renovation');
    expect(finish).not.toHaveBeenCalled();
    expect(screen.getByText(t('reform.finishText', { count: 1 }))).toBeTruthy();
    jest.mocked(renovationRepository.getById).mockResolvedValue({ ...base, ...ended });
    await confirmFinish();
    await screen.findByTestId('renovation-over', {}, WAIT);
    expect(finish.mock.calls).toEqual([['rx']]);
    expect(screen.getByTestId('add-renovation-photos')).toBeTruthy();
    expect(mockNavigation.navigate).toHaveBeenCalledWith('RenovationResult', { id: 'rx' });
    expect(screen.queryByText(t('reform.finishText', { count: 1 }))).toBeNull();
  });

  it('l\'últim dia i el primer també es pot', async () => {
    await open({ ini_date: today, fin_date: today }, 'renovation-organiser');
    expect(screen.getByTestId('finish-renovation')).toBeTruthy();
  });

  it('abans de començar no surt el botó', async () => {
    await open({ ini_date: addDays(today, 1) }, 'renovation-organiser');
    expect(screen.queryByTestId('finish-renovation')).toBeNull();
    expect(screen.getByTestId('cancel-renovation')).toBeTruthy();
  });

  it('qui només hi participa no el té', async () => {
    await open({ creator_uid: 'pau', participants_uids: ['marta'] }, 'renovation-joined');
    expect(screen.queryByTestId('finish-renovation')).toBeNull();
  });

  it('si falla ho diu i la reforma segueix oberta', async () => {
    jest.spyOn(renovationRepository, 'finish').mockRejectedValue(Object.assign(new Error('x'), { code: 'renovation_not_started' }));
    await open({}, 'renovation-organiser');
    await confirmFinish();
    await seeText(t('contentErrors.renovationNotStarted'));
    expect(screen.getByTestId('renovation-organiser')).toBeTruthy();
  });

  it('acabada abans de la data prevista ja no es pot editar ni cancel·lar', async () => {
    await open({ ...ended, fin_date: addDays(today, 3) }, 'renovation-over');
    for (const testID of ['edit-renovation', 'cancel-renovation', 'finish-renovation']) expect(screen.queryByTestId(testID)).toBeNull();
  });
});

describe('Què es va fer i fotos, en acabar-la', () => {
  const openResult = async (change: Partial<Renovation> = {}) => {
    jest.spyOn(renovationRepository, 'getById').mockResolvedValue({ ...base, ...ended, ...change });
    await renderScreen(RenovationResultScreen, { id: 'rx' });
  };
  const update = () => jest.spyOn(renovationRepository, 'update').mockResolvedValue({ ...base, ...ended });
  const toPhotos = async () => { await press('result-next'); await screen.findByTestId('add-media', {}, WAIT); };

  it('es pot passar de llarg de tot sense enviar res', async () => {
    const save = update();
    const upload = jest.spyOn(mediaRepository, 'upload');
    await openResult();
    await toPhotos();
    await press('result-done');
    await waitFor(() => expect(mockNavigation.popTo).toHaveBeenCalledWith('Renovation', { id: 'rx' }), WAIT);
    expect(save).not.toHaveBeenCalled();
    expect(upload).not.toHaveBeenCalled();
  });

  it('surt el text que hi havia, i el nou es desa en passar a les fotos', async () => {
    const save = update();
    await openResult();
    expect((await screen.findByTestId('result-what', {}, WAIT)).props.value).toBe('Canviar la porta');
    await type('result-what', '  Porta i teulada ');
    await toPhotos();
    expect(save.mock.calls).toEqual([['rx', { description: 'Porta i teulada' }]]);
  });

  it('deixar-lo buit manté el que hi havia', async () => {
    const save = update();
    await openResult();
    await type('result-what', '  ');
    await toPhotos();
    expect(save).not.toHaveBeenCalled();
  });

  it('si el text no es pot desar, ho diu i no el perd', async () => {
    update().mockRejectedValueOnce(Object.assign(new Error('x'), { code: 'user_blocked' }));
    await openResult();
    await type('result-what', 'Teulada');
    await press('result-next');
    await seeText(t('contentErrors.userBlocked'));
    expect(screen.queryByTestId('add-media')).toBeNull();
    expect(screen.getByTestId('result-what').props.value).toBe('Teulada');
  });

  it('les fotos van a la reforma, sense cap avís de fotos publicades', async () => {
    const upload = jest.spyOn(mediaRepository, 'upload').mockResolvedValue({ uploaded: [photo('n', 'rx')], failed: [] });
    await openResult();
    await toPhotos();
    await press('add-media');
    await ready('result-done');
    await press('result-done');
    await waitFor(() => expect(mockNavigation.popTo).toHaveBeenCalledWith('Renovation', { id: 'rx' }), WAIT);
    expect(upload.mock.calls[0][0]).toMatchObject({ target: 'renovation', refugeId: 'armena', renovationId: 'rx' });
    expect(screen.queryByTestId('snackbar-action')).toBeNull();
  });

  it.each([['no l\'organitza', { creator_uid: 'pau', participants_uids: ['marta'] }], ['encara dura', { finished_at: null, fin_date: addDays(today, 2) }]])('si %s, porta a la fitxa', async (_why, change) => {
    await openResult(change);
    await waitFor(() => expect(mockNavigation.replace).toHaveBeenCalledWith('Renovation', { id: 'rx' }), WAIT);
    expect(screen.queryByTestId('result-what')).toBeNull();
  });

  it('més tard s\'hi torna des de la fitxa, també si s\'ha acabat sola', async () => {
    await open({ fin_date: addDays(today, -1) }, 'renovation-over');
    await press('edit-result');
    expect(mockNavigation.navigate).toHaveBeenCalledWith('RenovationResult', { id: 'rx' });
  });

  it('qui només hi va anar no té el llapis', async () => {
    await open({ ...ended, creator_uid: 'pau', participants_uids: ['marta'] }, 'renovation-over');
    expect(screen.queryByTestId('edit-result')).toBeNull();
  });
});

describe('Fotos de com ha quedat', () => {
  it('només hi surten les d\'aquesta reforma, i s\'obren entre elles', async () => {
    await open(ended, 'renovation-over', [photo('a', 'rx'), photo('b', null), photo('c', 'altra')]);
    await press('photo-a');
    expect(mockNavigation.navigate).toHaveBeenCalledWith('PhotoViewer', { refugeId: 'armena', photoKey: 'a', renovationId: 'rx' });
    expect(screen.queryByTestId('photo-b')).toBeNull();
    expect(screen.queryByTestId('photo-c')).toBeNull();
    expect(screen.queryByTestId('photo-renovation')).toBeNull();
  });

  it('sense cap, qui hi va anar veu la invitació i en pot penjar', async () => {
    await open({ ...ended, creator_uid: 'pau', participants_uids: ['marta'] }, 'renovation-over');
    await seeText(t('reform.photosAsk'));
    await press('add-renovation-photos');
    expect(mockNavigation.navigate).toHaveBeenCalledWith('UploadPhotos', { refugeId: 'armena', renovationId: 'rx' });
  });

  it.each([['qui l\'organitza', {}], ['qui hi va anar', { creator_uid: 'pau', participants_uids: ['marta'] }]])('quan ja n\'hi ha, %s encara en pot penjar més', async (_who, change) => {
    await open({ ...ended, ...change }, 'renovation-over', [photo('a', 'rx')]);
    await screen.findByTestId('photo-a', {}, WAIT);
    await press('add-renovation-photos');
    expect(mockNavigation.navigate).toHaveBeenCalledWith('UploadPhotos', { refugeId: 'armena', renovationId: 'rx' });
  });

  const stranger = { ...ended, creator_uid: 'pau', participants_uids: ['julia'], group_link: undefined };
  it('qui no hi era les veu però no en pot penjar', async () => {
    await open(stranger, 'renovation-over', [photo('a', 'rx')]);
    await screen.findByTestId('photo-a', {}, WAIT);
    expect(screen.queryByTestId('add-renovation-photos')).toBeNull();
  });

  it('sense cap foto, qui no hi era no en veu ni el títol', async () => {
    await open(stranger, 'renovation-over', [photo('b', null)]);
    await waitFor(() => expect(screen.queryByText(t('reform.photos'))).toBeNull(), WAIT);
  });

  it('si no es poden carregar, ho diu i deixa tornar-ho a provar', async () => {
    jest.spyOn(renovationRepository, 'getById').mockResolvedValue({ ...base, ...ended });
    const list = jest.spyOn(mediaRepository, 'listByRefuge').mockRejectedValueOnce(new Error('x')).mockResolvedValue([photo('a', 'rx')]);
    await renderScreen(RenovationScreen, { id: 'rx' });
    await press('error-retry');
    await screen.findByTestId('photo-a', {}, WAIT);
    expect(list).toHaveBeenCalledTimes(2);
  });
});

describe('Penjar-les', () => {
  beforeEach(() => AsyncStorage.removeItem('@refugis_outbox'));
  const publish = async () => {
    await renderScreen(UploadPhotosScreen, { refugeId: 'armena', renovationId: 'rx' });
    await press('add-media');
    await ready('upload-submit');
    await press('upload-submit');
  };

  it('van a la reforma, i en acabar hi torna', async () => {
    const upload = jest.spyOn(mediaRepository, 'upload');
    await publish();
    await waitFor(() => expect(mockNavigation.popTo).toHaveBeenCalledWith('Renovation', { id: 'rx' }), WAIT);
    expect(upload.mock.calls[0][0]).toMatchObject({ target: 'renovation', refugeId: 'armena', renovationId: 'rx' });
  });

  it('si el servidor diu que no hi va participar, ho explica', async () => {
    jest.spyOn(mediaRepository, 'upload').mockRejectedValue(Object.assign(new Error('x'), { status: 403, code: 'not_participant' }));
    await publish();
    await seeText(t('media.errors.notParticipant'));
  });

  it('sense connexió s\'envien després, també a la reforma', async () => {
    mockControl.offline = true;
    await publish();
    await waitFor(async () => expect(await outbox.unsent()).toHaveLength(1), WAIT);
    const [{ job }] = await outbox.unsent();
    expect(job).toMatchObject({ kind: 'media', refugeId: 'armena', renovationId: 'rx' });
    mockControl.offline = false;
    const upload = jest.spyOn(mediaRepository, 'upload').mockResolvedValue({ uploaded: [photo('n', 'rx')], failed: [] });
    await outbox.flush(queryClient);
    expect(upload.mock.calls[0][0]).toMatchObject({ target: 'renovation', refugeId: 'armena', renovationId: 'rx' });
  });
});

describe('Des del refugi', () => {
  const list = (photos: ImageMetadata[]) => jest.spyOn(mediaRepository, 'listByRefuge').mockResolvedValue(photos);
  const height = async () => fireEvent(await screen.findByTestId('photo-area', {}, WAIT), 'layout', { nativeEvent: { layout: { height: 600 } } });

  it('la foto diu qui l\'ha feta i porta a la reforma', async () => {
    list([photo('a', 'rx'), photo('b', null)]);
    await renderScreen(PhotoViewerScreen, { refugeId: 'armena', photoKey: 'a' });
    await height();
    await seeText('Pau Ferrer');
    await press('photo-renovation');
    expect(mockNavigation.navigate).toHaveBeenCalledWith('Renovation', { id: 'rx' });
  });

  it('una foto que no és de cap reforma no té l\'enllaç', async () => {
    list([photo('b', null)]);
    await renderScreen(PhotoViewerScreen, { refugeId: 'armena', photoKey: 'b' });
    await height();
    await seeText('Pau Ferrer');
    expect(screen.queryByTestId('photo-renovation')).toBeNull();
  });

  it('l\'enllaç va fora del bloc de l\'autor, que queda igual amb reforma o sense', async () => {
    list([photo('a', 'rx'), photo('b', null)]);
    const look = async (key: string) => {
      await renderScreen(PhotoViewerScreen, { refugeId: 'armena', photoKey: key });
      await height();
      await seeText('Pau Ferrer');
      const links = within(screen.getByTestId('photo-author')).queryAllByTestId('photo-renovation').length;
      const styles = [screen.getByTestId('photo-caption').props.style, screen.getByTestId('photo-author').props.style];
      await screen.unmount();
      return { links, styles };
    };
    const withRenovation = await look('a');
    expect(withRenovation.links).toBe(0);
    expect(await look('b')).toEqual(withRenovation);
  });

  it('oberta des de la reforma, només passa per les seves i no hi torna a enllaçar', async () => {
    list([photo('a', 'rx'), photo('b', null), photo('c', 'rx')]);
    await renderScreen(PhotoViewerScreen, { refugeId: 'armena', photoKey: 'a', renovationId: 'rx' });
    await height();
    await waitFor(() => expect(screen.getByTestId('photo-count')).toHaveTextContent(t('photo.viewer.count', { index: 1, total: 2 })), WAIT);
    expect(screen.queryByTestId('photo-renovation')).toBeNull();
  });

  it('a la graella, la foto també porta a la reforma', async () => {
    list([photo('a', 'rx'), photo('b', null)]);
    await renderScreen(RefugeScreen, { id: 'armena', section: 'photos' });
    await screen.findByTestId('photo-b', {}, WAIT);
    expect(screen.getAllByTestId('photo-renovation')).toHaveLength(1);
    await press('photo-renovation');
    expect(mockNavigation.navigate).toHaveBeenCalledWith('Renovation', { id: 'rx' });
  });
});
