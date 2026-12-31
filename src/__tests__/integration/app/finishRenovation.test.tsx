/** Donar una reforma per acabada, i les fotos de com ha quedat. */
import { mockControl, mockNavigation, renderScreen } from '../../testHelpers/renderScreen';
import { t } from '../../testHelpers/realCatalan';
import { gone, isolateTests, press, ready, seeText, type, WAIT } from '../../testHelpers/actions';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Dimensions, StyleSheet } from 'react-native';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { queryClient } from '../../../config/queryClient';
import { PhotoViewerScreen, RefugeScreen, UploadPhotosScreen } from '../../../features/refuge';
import { RenovationResultScreen, RenovationScreen } from '../../../features/renovations';
import * as outbox from '../../../features/shared/outbox';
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
describe('Donar-la per acabada', () => {
  it('un sol toc porta a la pantalla nova, sense tancar res ni treure cap avís', async () => {
    const finish = jest.spyOn(renovationRepository, 'finish');
    await open({}, 'renovation-organiser');
    await press('finish-renovation');
    expect(mockNavigation.navigate).toHaveBeenCalledWith('RenovationResult', { id: 'rx' });
    expect(finish).not.toHaveBeenCalled();
    expect(screen.queryByText(t('reform.tapToConfirm'))).toBeNull();
    expect(screen.queryByText(t('reform.finished', { count: 1 }))).toBeNull();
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

  it('acabada abans de la data prevista ja no es pot editar ni cancel·lar', async () => {
    await open({ ...ended, fin_date: addDays(today, 3) }, 'renovation-over');
    for (const testID of ['edit-renovation', 'cancel-renovation', 'finish-renovation']) expect(screen.queryByTestId(testID)).toBeNull();
  });
});

describe('Què es va fer i fotos, en acabar-la', () => {
  const calls: string[] = [];
  const openResult = async (change: Partial<Renovation> = {}) => {
    calls.length = 0;
    let current: Renovation = { ...base, ...change };
    jest.spyOn(renovationRepository, 'getById').mockImplementation(async () => current);
    const save = jest.spyOn(renovationRepository, 'update').mockImplementation(async (_id, input) => { calls.push('text'); return (current = { ...current, ...input } as Renovation); });
    const finish = jest.spyOn(renovationRepository, 'finish').mockImplementation(async () => { calls.push('finish'); return (current = { ...current, ...ended }); });
    const upload = jest.spyOn(mediaRepository, 'upload').mockImplementation(async () => { calls.push('photos'); return { uploaded: [photo('n', 'rx')], failed: [] }; });
    await renderScreen(RenovationResultScreen, { id: 'rx' });
    return { save, finish, upload };
  };
  const toPhotos = async () => { await press('result-next'); await screen.findByTestId('add-media', {}, WAIT); };
  const addPhoto = async () => { await press('add-media'); await ready('result-done'); };
  const isBack = () => waitFor(() => expect(mockNavigation.popTo).toHaveBeenCalledWith('Renovation', { id: 'rx' }), WAIT);

  const said = (count = 1) => screen.queryByText(t('reform.finished', { count }));

  it('no es tanca fins al botó final, i un cop tancada un toast diu que s\'avisa els apuntats', async () => {
    const { finish } = await openResult();
    await toPhotos();
    await addPhoto();
    expect(finish).not.toHaveBeenCalled();
    expect(said()).toBeNull();
    await press('result-done');
    await isBack();
    expect(calls).toEqual(['finish', 'photos']);
    expect(said()).toBeTruthy();
  });

  it('els drets de les fotos són en un requadre que s\'obre i es tanca en tocar-lo', async () => {
    await openResult();
    await toPhotos();
    expect(screen.queryByTestId('rights-note')).toBeNull();
    await addPhoto();
    const rights = t('experience.form.rights');
    expect(screen.queryByText(rights)).toBeNull();
    expect(screen.getByLabelText(t('experience.form.rightsLabel'))).toBeTruthy();
    await press('rights-note');
    expect(screen.getByText(rights)).toBeTruthy();
    expect(screen.getByTestId('rights-note').props.accessibilityState).toMatchObject({ expanded: true });
    await press('rights-note');
    expect(screen.queryByText(rights)).toBeNull();
  });

  it('sense ningú apuntat, el toast només diu que és acabada', async () => {
    await openResult({ participants_uids: [] });
    await toPhotos();
    await press('result-done');
    await isBack();
    expect(said(0)).toBeTruthy();
  });

  it('si falla alguna foto, el toast és el de les fotos', async () => {
    const { upload } = await openResult();
    upload.mockResolvedValueOnce({ uploaded: [photo('n', 'rx')], failed: [{ reason: 'too_large' }] } as any);
    await toPhotos();
    await addPhoto();
    await press('result-done');
    await isBack();
    expect(said()).toBeNull();
    expect(screen.getByText(new RegExp(t('media.failureReasons.too_large').toLowerCase()))).toBeTruthy();
  });

  it('sortir amb la creu, fins i tot amb text nou, no tanca ni desa res', async () => {
    await openResult();
    await type('result-what', 'Teulada');
    await toPhotos();
    await press('header-back');
    expect(mockNavigation.goBack).toHaveBeenCalled();
    expect(calls).toEqual([]);
  });

  it('desa el text, la tanca i llavors penja les fotos, i ho diu un cop', async () => {
    const { save, upload } = await openResult();
    expect((await screen.findByTestId('result-what', {}, WAIT)).props.value).toBe('Canviar la porta');
    await type('result-what', '  Porta i teulada ');
    await toPhotos();
    await addPhoto();
    await press('result-done');
    await isBack();
    expect(calls).toEqual(['text', 'finish', 'photos']);
    expect(save).toHaveBeenCalledWith('rx', { description: 'Porta i teulada' });
    expect(upload.mock.calls[0][0]).toMatchObject({ target: 'renovation', refugeId: 'armena', renovationId: 'rx' });
  });

  it('deixar el text buit manté el que hi havia', async () => {
    await openResult();
    await type('result-what', '  ');
    await toPhotos();
    await press('result-done');
    await isBack();
    expect(calls).toEqual(['finish']);
  });

  it('si no es pot tancar, ho diu, i tornar-hi no repeteix el text', async () => {
    const { finish } = await openResult();
    finish.mockRejectedValueOnce(Object.assign(new Error('x'), { code: 'user_blocked' }));
    await type('result-what', 'Teulada');
    await toPhotos();
    await addPhoto();
    await press('result-done');
    await seeText(t('contentErrors.userBlocked'));
    expect(said()).toBeNull();
    expect(calls).toEqual(['text']);
    await press('result-done');
    await isBack();
    expect(calls).toEqual(['text', 'finish', 'photos']);
  });

  it('si fallen les fotos, la reforma queda tancada i tornar-hi només envia les fotos', async () => {
    const { finish, upload } = await openResult();
    upload.mockRejectedValueOnce(Object.assign(new Error('x'), { status: 403, code: 'not_participant' }));
    await toPhotos();
    await addPhoto();
    await press('result-done');
    await seeText(t('media.errors.notParticipant'));
    expect(screen.getByText(t('reform.finishDone'))).toBeTruthy();
    await press('result-done');
    await isBack();
    expect(finish).toHaveBeenCalledTimes(1);
    expect(calls).toEqual(['finish', 'photos']);
  });

  it('una que ja és acabada no es torna a tancar ni ho anuncia', async () => {
    await openResult({ fin_date: addDays(today, -1) });
    await screen.findByTestId('result-what', {}, WAIT);
    await toPhotos();
    await press('result-done');
    await isBack();
    expect(calls).toEqual([]);
    expect(said()).toBeNull();
  });

  it.each([['no l\'organitza', { creator_uid: 'pau', participants_uids: ['marta'] }], ['encara no ha començat', { ini_date: addDays(today, 1) }]])('si %s, porta a la fitxa', async (_why, change) => {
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

  it('l\'enllaç va just a sota de la foto; si la foto omple l\'alçada, a la franja que té reservada', async () => {
    const wide = { ...photo('ampla', 'rx'), width: 2000, height: 1000 };
    const tall = { ...photo('alta', 'rx'), width: 1000, height: 4000 };
    const video = { ...photo('video', 'rx'), width: 2000, height: 1000, media_type: 'video' as const };
    list([wide, tall, video]);
    const topOf = async (key: string) => {
      await renderScreen(PhotoViewerScreen, { refugeId: 'armena', photoKey: key });
      await height();
      const { top } = StyleSheet.flatten((await screen.findByTestId(`photo-tag-${key}`, {}, WAIT)).props.style);
      await screen.unmount();
      return top as number;
    };
    const strip = await topOf('alta');
    expect(strip).toBeLessThan(600);
    expect(await topOf('ampla')).toBe((strip + Dimensions.get('window').width / 2) / 2);
    expect(await topOf('video')).toBe(strip);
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
