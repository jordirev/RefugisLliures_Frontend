import { mockNavigation, mockPreventRemove, renderScreen } from '../../testHelpers/renderScreen';
import { t } from '../../testHelpers/realCatalan';
import { gone, hasIcon, isolateTests, press, ready, seeText, type, wait, WAIT } from '../../testHelpers/actions';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import * as Clipboard from 'expo-clipboard';
import { printToFileAsync } from 'expo-print';
import { Linking } from 'react-native';
import { EmergencyScreen, PhotoViewerScreen, RefugeScreen, RefugeVisitsScreen, UploadPhotosScreen } from '../../../features/refuge';
import { UNDO_MS } from '../../../features/shared/useUndoableRemoval';
import { doubtRepository, experienceRepository, locationRepository, mediaRepository, offlineMapRepository, visitRepository } from '../../../repositories';
import { addDays } from '../../../utils/dates';
import { getTodayMadridDateString } from '../../../utils/visitLimits';

isolateTests();
const open = (section?: string) => renderScreen(RefugeScreen, { id: 'armena', section });

it('mentre arriben les fotos, el comptador ho diu amb un loader', async () => {
  let arrive!: (photos: Awaited<ReturnType<typeof mediaRepository.listByRefuge>>) => void;
  jest.spyOn(mediaRepository, 'listByRefuge').mockReturnValue(new Promise((resolve) => { arrive = resolve; }));
  await open();
  const counter = await screen.findByTestId('refuge-photos', {}, WAIT);
  expect([counter.props.accessibilityState.busy, !!screen.getByText(t('refugePage.photosLoading'))]).toEqual([true, true]);
  await act(async () => { arrive([]); });
  expect(await seeText(t('refugePage.addFirstPhoto'))).toBeTruthy();
});

describe('Canviar de secció', () => {
  const back = () => screen.getAllByTestId('header-back').length;
  it('la informació es queda muntada a sota, sense que es pugui tocar ni llegir', async () => {
    await open('experiences');
    await screen.findByTestId('tell-experience', {}, WAIT);
    expect(screen.queryByTestId('refuge-going')).toBeNull();
    expect(screen.getByTestId('refuge-going', { includeHiddenElements: true })).toBeTruthy();
    expect(back()).toBe(1);
    await press('section-info');
    expect(mockNavigation.setParams).toHaveBeenCalledWith({ section: 'info' });
  });

  it('enrere torna primer a Informació, i des d\'allà surt de la fitxa', async () => {
    const guard = () => mockPreventRemove.mock.calls.filter(([, callback]) => String(callback).includes('GO_BACK')).at(-1)!;
    await open('doubts');
    await screen.findByTestId('doubt-list', {}, WAIT);
    const [active, leave] = guard();
    expect(active).toBe(true);
    leave({ data: { action: { type: 'GO_BACK' } } });
    expect(mockNavigation.setParams).toHaveBeenCalledWith({ section: 'info' });
    const elsewhere = { type: 'POP_TO' };
    leave({ data: { action: elsewhere } });
    expect(mockNavigation.dispatch).toHaveBeenCalledWith(elsewhere);
    await screen.unmount();
    await open('info');
    await screen.findByTestId('refuge-going', {}, WAIT);
    expect(guard()[0]).toBe(false);
  });

  it('en baixar, la capçalera amb el nom surt a sobre de les pestanyes', async () => {
    await open();
    await screen.findByTestId('refuge-going', {}, WAIT);
    const scrollTo = (y: number) => act(async () => { fireEvent.scroll(screen.getByTestId('refuge-info'), { nativeEvent: { contentOffset: { x: 0, y } } }); });
    await act(async () => { fireEvent(screen.getByTestId('refuge-hero'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 600 } } }); });
    await scrollTo(100);
    expect(back()).toBe(1);
    await scrollTo(600);
    expect(back()).toBe(2);
  });
});

describe('Experiències', () => {
  it('ensenya el resum i les targetes, i les fotos obren el visor', async () => {
    await open('experiences');
    expect(await screen.findByTestId('experience-list', {}, WAIT)).toBeTruthy();
    expect(screen.getByText(t('experience.summary', { count: 12 }))).toBeTruthy();
    expect(screen.getByText(t('experience.you', { name: 'Marta Soler' }))).toBeTruthy();
    await act(async () => { fireEvent.press(screen.getAllByLabelText(t('refugePage.openPhotos')).at(-1)!); });
    expect(mockNavigation.navigate).toHaveBeenCalledWith('PhotoViewer', expect.objectContaining({ refugeId: 'armena' }));
  });

  it('la meva es pot editar, i la d\'un altre es pot denunciar', async () => {
    await open('experiences');
    await press('more-marta');
    await press('edit-e1');
    expect(mockNavigation.navigate).toHaveBeenCalledWith('ExperienceForm', { refugeId: 'armena', experienceId: 'e1' });
    await press('more-pau');
    await press('report-e2');
    expect(mockNavigation.navigate).toHaveBeenCalledWith('Report', { target: 'experience', id: 'e2', refugeId: 'armena' });
  });

  it('eliminar-la es pot desfer; si no es desfà, s\'esborra al servidor', async () => {
    const remove = jest.spyOn(experienceRepository, 'remove').mockResolvedValue(undefined);
    await open('experiences');
    await press('more-marta');
    await screen.findByTestId('delete-e1', {}, WAIT);
    jest.useFakeTimers();
    await act(async () => { fireEvent.press(screen.getByTestId('delete-e1')); });
    expect(screen.queryByTestId('delete-e1')).toBeNull();
    await act(async () => { fireEvent.press(screen.getByTestId('snackbar-action')); });
    await wait(UNDO_MS + 100);
    expect(remove).not.toHaveBeenCalled();
    await act(async () => { fireEvent.press(screen.getByTestId('more-marta')); });
    await act(async () => { fireEvent.press(screen.getByTestId('delete-e1')); });
    await wait(UNDO_MS + 100);
    expect(remove).toHaveBeenCalledWith('e1');
  });

  it('si el servidor no l\'esborra, torna a sortir i s\'avisa', async () => {
    jest.spyOn(experienceRepository, 'remove').mockRejectedValue(new Error('500'));
    await open('experiences');
    await press('more-julia');
    await screen.findByTestId('delete-e3', {}, WAIT);
    jest.useFakeTimers();
    await act(async () => { fireEvent.press(screen.getByTestId('delete-e3')); });
    await wait(UNDO_MS + 100);
    expect(screen.getByText(t('ds.submitFailed'))).toBeTruthy();
    expect(screen.getByTestId('more-julia')).toBeTruthy();
  });

  it('sense cap experiència convida a explicar la primera, i un error es pot reintentar', async () => {
    const list = jest.spyOn(experienceRepository, 'listByRefuge').mockRejectedValue(new Error('500'));
    await open('experiences');
    expect(await seeText(t('state.errorGeneric'))).toBeTruthy();
    list.mockResolvedValue([]);
    await press('error-retry');
    expect(await seeText(t('experience.emptyTitle'))).toBeTruthy();
  });
});

describe('Fotos', () => {
  it('s\'agrupen per data i obren el visor', async () => {
    await open('photos');
    await press('photo-mock/ext');
    expect(mockNavigation.navigate).toHaveBeenCalledWith('PhotoViewer', { refugeId: 'armena', photoKey: 'mock/ext' });
  });

  it('sense cap foto ho diu, i un vídeo porta la marca de reproduir', async () => {
    const list = jest.spyOn(mediaRepository, 'listByRefuge').mockResolvedValue([]);
    const { unmount } = await open('photos');
    expect(await seeText(t('photo.emptyTitle'))).toBeTruthy();
    await unmount();
    list.mockResolvedValue([{ key: 'v1', url: 'https://x/v.mp4', uploaded_at: '2026-12-01', creator_uid: 'pau', media_type: 'video' }]);
    await open('photos');
    expect(await screen.findByLabelText(t('photo.altVideo', { name: 'Pau Ferrer' }), {}, WAIT)).toBeTruthy();
  });

  it('la importada porta una etiqueta que obre la seva pàgina, i ensenya el dia que es va fer', async () => {
    const source = 'https://www.pyrenees-refuges.com/cabane/x-1';
    const base = { url: 'https://x/a.webp', uploaded_at: '2026-12-25T10:00:00+01:00', creator_uid: 'pau', media_type: 'image' as const };
    jest.spyOn(mediaRepository, 'listByRefuge').mockResolvedValue([
      { ...base, key: 'a', taken_at: '2012-08-19T20:27:55+02:00', external_source_url: source },
      { ...base, key: 'b', external_source_url: 'https://example.com/x' },
    ]);
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    const { unmount } = await open('photos');
    expect(await screen.findAllByTestId('photo-source', {}, WAIT)).toHaveLength(1);
    await press('photo-source');
    expect(openURL).toHaveBeenCalledWith(source);
    await unmount();
    await renderScreen(PhotoViewerScreen, { refugeId: 'armena', photoKey: 'a' });
    expect(await screen.findByText('Pyrénées Refuges', {}, WAIT)).toBeTruthy();
    expect(await seeText('19 d’agost de 2012')).toBeTruthy();
    expect(screen.queryByText('Pau Ferrer')).toBeNull();
  });

  const openViewer = async (photoKey: string) => {
    await renderScreen(PhotoViewerScreen, { refugeId: 'armena', photoKey });
    await screen.findByTestId('photo-more', {}, WAIT);
  };
  it('el visor comença a la foto triada, i passar-les canvia el comptador', async () => {
    await openViewer('mock/ext');
    const area = screen.getByTestId('photo-area');
    await act(async () => { fireEvent(area, 'layout', { nativeEvent: { layout: { width: 750, height: 900 } } }); });
    const before = screen.getByTestId('photo-count').props.children;
    const list = screen.getByTestId('photo-pages');
    await act(async () => { fireEvent.scroll(list, { nativeEvent: { contentOffset: { x: before.startsWith('1 ') ? 750 : 0, y: 0 }, contentSize: { width: 4500, height: 900 }, layoutMeasurement: { width: 750, height: 900 } } }); });
    expect(screen.getByTestId('photo-count').props.children).not.toBe(before);
  });

  it('la d\'un altre es denuncia; la meva s\'elimina i es pot desfer', async () => {
    await openViewer('mock/mun');
    await press('photo-more');
    await press('photo-report');
    expect(mockNavigation.navigate).toHaveBeenCalledWith('Report', { target: 'media', id: 'mock/mun', refugeId: 'armena' });
    await screen.unmount();
    const remove = jest.spyOn(mediaRepository, 'remove');
    await openViewer('mock/int');
    await press('photo-more');
    expect(screen.queryByTestId('photo-report')).toBeNull();
    jest.useFakeTimers();
    await act(async () => { fireEvent.press(screen.getByTestId('photo-delete')); });
    expect(mockNavigation.goBack).toHaveBeenCalled();
    await wait(UNDO_MS + 100);
    expect(remove).toHaveBeenCalledWith('armena', 'mock/int');
  });
});

describe('Un vídeo es diu vídeo', () => {
  const clip = (creator_uid: string) => ({ key: 'v1', url: 'https://x/v.mp4', uploaded_at: '2026-12-01', creator_uid, media_type: 'video' as const });
  const openVideo = async (creator: string) => {
    jest.spyOn(mediaRepository, 'listByRefuge').mockResolvedValue([clip(creator)]);
    await renderScreen(PhotoViewerScreen, { refugeId: 'armena', photoKey: 'v1' });
    await act(async () => { fireEvent.press(await screen.findByLabelText(t('photo.viewer.video.more'), {}, WAIT)); });
  };

  it('el meu s\'elimina com a vídeo, i l\'avís també ho diu', async () => {
    await openVideo('marta');
    expect(screen.getByText(t('photo.viewer.video.delete'))).toBeTruthy();
    expect(screen.queryByText(t('photo.viewer.delete'))).toBeNull();
    jest.useFakeTimers();
    await act(async () => { fireEvent.press(screen.getByTestId('photo-delete')); });
    expect(screen.getByText(t('photo.viewer.video.deleted'))).toBeTruthy();
    await wait(UNDO_MS + 100);
  });

  it('el d\'un altre es denuncia com a vídeo', async () => {
    await openVideo('pau');
    expect(screen.getByText(t('photo.viewer.video.report'))).toBeTruthy();
    expect(screen.queryByText(t('photo.viewer.report'))).toBeNull();
  });
});

describe('Pujar fotos', () => {
  it('un vídeo triat ensenya la portada amb la marca de reproduir; sense portada, només la marca', async () => {
    jest.spyOn(mediaRepository, 'pick').mockResolvedValue([{ uri: 'a.mp4' }, { uri: 'b.mp4' }]);
    jest.spyOn(mediaRepository, 'prepare').mockImplementation(async ({ uri }) => ({ uri, contentType: 'video/mp4', size: 1, mediaType: 'video', poster: uri === 'a.mp4' ? 'file:///a.jpeg' : undefined }));
    await renderScreen(UploadPhotosScreen, { refugeId: 'armena' });
    await press('add-media');
    expect((await screen.findByTestId('poster-0', {}, WAIT)).props.source).toEqual({ uri: 'file:///a.jpeg' });
    expect(screen.queryByTestId('poster-1')).toBeNull();
    expect(screen.getByTestId('media-1')).toBeTruthy();
  });

  it('avisa del vídeo massa llarg, en deixa treure i publica la resta', async () => {
    const upload = jest.spyOn(mediaRepository, 'upload');
    // Jest resol totes les imatges a la mateixa adreça; al telèfon cada fitxer té la seva
    const prepare = mediaRepository.prepare;
    let count = 0;
    jest.spyOn(mediaRepository, 'prepare').mockImplementation(async (asset, options) => ({ ...(await prepare(asset, options)), uri: `file://${(count += 1)}.jpg` }));
    await renderScreen(UploadPhotosScreen, { refugeId: 'armena' });
    await press('add-media');
    expect(await seeText(t('photo.rejected.too_long', { name: 'IMG_2041' }))).toBeTruthy();
    const marks = screen.getAllByLabelText(t('photo.remove'));
    expect(marks).toHaveLength(3);
    await act(async () => { fireEvent.press(marks[0]); });
    await press('upload-submit');
    await waitFor(() => expect(mockNavigation.popTo).toHaveBeenCalledWith('Refuge', { id: 'armena', section: 'photos' }), WAIT);
    expect(upload.mock.calls[0][0].files).toHaveLength(1);
  });

  describe('els fitxers que no s\'enviaran', () => {
    const REJECTED: Record<string, string> = { 'llarg.mp4': 'too_long', 'pesat.mp4': 'too_large', 'estrany.gif': 'invalid_type', 'trencada.jpg': 'compression_failed' };
    const reason = (code: string, name: string) => t(`photo.rejected.${code}`, { name });
    const pick = async (...names: string[]) => {
      jest.spyOn(mediaRepository, 'pick').mockResolvedValue(names.map((name) => ({ uri: `file:///${name}`, fileName: name, type: name.endsWith('mp4') ? 'video' : 'image' })));
      await press('add-media');
    };
    beforeEach(async () => {
      jest.spyOn(mediaRepository, 'discard').mockImplementation(async ({ uri }) => (uri.includes('llarg') ? 'file:///llarg.jpeg' : undefined));
      jest.spyOn(mediaRepository, 'prepare').mockImplementation(async ({ uri, fileName }) => {
        const code = REJECTED[fileName!];
        if (code) throw Object.assign(new Error(code), { code });
        return { uri, contentType: 'image/webp', size: 1, mediaType: 'image' };
      });
      await renderScreen(UploadPhotosScreen, { refugeId: 'armena' });
    });

    it('surten després dels bons, cadascun amb el seu motiu, i no compten per a l\'ordre ni per publicar', async () => {
      const upload = jest.spyOn(mediaRepository, 'upload');
      await pick('llarg.mp4', 'bona.jpg', 'pesat.mp4', 'estrany.gif', 'trencada.jpg');
      expect((await screen.findByTestId('rejected-0', {}, WAIT)).props.accessibilityLabel).toBe(reason('too_long', 'llarg'));
      expect(screen.getByTestId('rejected-1').props.accessibilityLabel).toBe(reason('too_large', 'pesat'));
      expect(screen.getByTestId('rejected-2').props.accessibilityLabel).toBe(reason('invalid_type', 'estrany'));
      expect(screen.getByTestId('rejected-3').props.accessibilityLabel).toBe(reason('other', 'trencada'));
      expect(screen.getByTestId('rejected-image-0').props.source).toEqual({ uri: 'file:///llarg.jpeg' });
      expect(screen.queryByTestId('rejected-image-1')).toBeNull();
      expect(screen.queryByText('llarg')).toBeNull();
      expect(screen.getByLabelText(t('photo.position', { index: 1, total: 1 }))).toBeTruthy();
      expect(screen.queryByText(t('photo.orderHint'))).toBeNull();
      await press('upload-submit');
      await waitFor(() => expect(upload).toHaveBeenCalled(), WAIT);
      expect(upload.mock.calls[0][0].files.map(({ uri }) => uri)).toEqual(['file:///bona.jpg']);
    });

    it('treure\'n un en treu el missatge i deixa els altres', async () => {
      await pick('llarg.mp4', 'pesat.mp4');
      await screen.findByTestId('rejected-1', {}, WAIT);
      await press('remove-rejected-0');
      expect(screen.queryByText(reason('too_long', 'llarg'))).toBeNull();
      expect(screen.getByText(reason('too_large', 'pesat'))).toBeTruthy();
      expect(screen.getByTestId('rejected-0').props.accessibilityLabel).toBe(reason('too_large', 'pesat'));
    });

    it('si tots són rebutjats no es pot publicar, i tornar a triar els substitueix', async () => {
      await pick('llarg.mp4');
      await screen.findByTestId('rejected-0', {}, WAIT);
      expect(screen.getByTestId('upload-submit').props.accessibilityState.disabled).toBe(true);
      await pick('bona.jpg');
      await screen.findByTestId('media-0', {}, WAIT);
      expect(screen.queryByTestId('rejected-0')).toBeNull();
    });

    it('amb deu de bons, el que en sobra surt com a rebutjat', async () => {
      await pick(...Array.from({ length: 11 }, (_, index) => `foto${index}.jpg`));
      expect((await screen.findByTestId('rejected-0', {}, WAIT)).props.accessibilityLabel).toBe(reason('too_many_files', 'foto10'));
      expect(screen.getByTestId('media-9')).toBeTruthy();
      expect(screen.queryByTestId('add-media')).toBeNull();
    });
  });

  it('si no se\'n publica cap, diu per què i no surt de la pantalla', async () => {
    jest.spyOn(mediaRepository, 'upload').mockResolvedValue({ uploaded: [], failed: [{ reason: 'moderation_blocked' }] } as any);
    await renderScreen(UploadPhotosScreen, { refugeId: 'armena' });
    await press('add-media');
    await press('upload-submit');
    expect(await seeText(t('media.failureReasons.moderation_blocked').toLowerCase())).toBeTruthy();
    expect(mockNavigation.popTo).not.toHaveBeenCalled();
  });
});

describe('Ordenar les fotos abans de publicar', () => {
  const action = (index: number, actionName: string) => act(async () => { fireEvent(screen.getByTestId(`media-${index}`), 'accessibilityAction', { nativeEvent: { actionName } }); });
  it('l\'ordre triat és el que s\'envia', async () => {
    const asset = (uri: string) => ({ uri, fileName: uri, mimeType: 'image/jpeg' });
    jest.spyOn(mediaRepository, 'pick').mockResolvedValue([asset('a.jpg'), asset('b.jpg'), asset('c.jpg')] as any);
    const upload = jest.spyOn(mediaRepository, 'upload').mockResolvedValue({ uploaded: [], failed: [] });
    await renderScreen(UploadPhotosScreen, { refugeId: 'armena' });
    await press('add-media');
    expect(await seeText(t('photo.orderHint'))).toBeTruthy();
    await action(2, 'before');
    await action(1, 'before');
    await press('upload-submit');
    await waitFor(() => expect(upload).toHaveBeenCalled(), WAIT);
    expect(upload.mock.calls[0][0].files.map((file) => file.uri)).toEqual(['c.jpg', 'a.jpg', 'b.jpg']);
  });
});

describe('Condicions per publicar fotos', () => {
  it('surten plegades i es llegeixen en tocar-les', async () => {
    await renderScreen(UploadPhotosScreen, { refugeId: 'armena' });
    expect(await screen.findByText(t('photo.upload.rulesText'), {}, WAIT)).toBeTruthy();
    expect(screen.queryByText(t('photo.upload.rule3'))).toBeNull();
    await press('upload-rules');
    expect(screen.getByText(t('photo.upload.rule3'))).toBeTruthy();
  });
});

describe('Dubtes', () => {
  it('fa una pregunta i buida el camp quan s\'ha enviat', async () => {
    const create = jest.spyOn(doubtRepository, 'create');
    await open('doubts');
    await type('doubt-input', '  Hi ha llenya?  ');
    await press('doubt-send');
    expect(await seeText('Hi ha llenya?')).toBeTruthy();
    expect(create).toHaveBeenCalledWith({ refuge_id: 'armena', message: 'Hi ha llenya?' });
    await waitFor(() => expect(screen.getByTestId('doubt-input').props.value).toBe(''));
  });

  it('respon a algú, i es pot deixar de respondre', async () => {
    const answer = jest.spyOn(doubtRepository, 'answer');
    await open('doubts');
    await press('reply-d2');
    await waitFor(() => expect(screen.getByTestId('doubt-input').props.placeholder).toBe(t('doubt.replyTo', { name: 'Núria Camps' })), WAIT);
    await press('cancel-reply');
    expect(screen.getByTestId('doubt-input').props.placeholder).toBe(t('doubt.ask'));
    await press('reply-d2');
    await type('doubt-input', 'Amb raquetes n\'hi ha prou.');
    await press('doubt-send');
    await waitFor(() => expect(answer).toHaveBeenCalledWith('d2', 'Amb raquetes n\'hi ha prou.'), WAIT);
    await gone('cancel-reply');
  });

  it('si no es pot enviar, el text no es perd', async () => {
    jest.spyOn(doubtRepository, 'create').mockRejectedValue(Object.assign(new Error('x'), { code: 'user_blocked', status: 403 }));
    await open('doubts');
    await type('doubt-input', 'Una altra pregunta');
    await press('doubt-send');
    expect(await seeText(t('contentErrors.userBlocked'))).toBeTruthy();
    expect(screen.getByTestId('doubt-input').props.value).toBe('Una altra pregunta');
  });

  it('elimina una resposta i una pregunta passat el temps de desfer', async () => {
    const removeAnswer = jest.spyOn(doubtRepository, 'removeAnswer');
    const remove = jest.spyOn(doubtRepository, 'remove');
    await open('doubts');
    await press('answers-d1');
    await press('more-julia');
    jest.useFakeTimers();
    await act(async () => { fireEvent.press(screen.getByTestId('delete-a2')); fireEvent.press(screen.getByTestId('delete-d3')); });
    await wait(UNDO_MS + 200);
    expect(removeAnswer).toHaveBeenCalledWith('d1', 'a2');
    expect(remove).toHaveBeenCalledWith('d3');
  });
});

describe('Informació del refugi', () => {
  it('copia les coordenades i desa el punt per al GPS', async () => {
    await open();
    await press('copy-coordinates');
    expect(Clipboard.setStringAsync).toHaveBeenCalledWith(expect.stringMatching(/^42[.,]52408, 0[.,]34708$/));
    await press('refuge-more');
    await press('save-gpx');
    expect(await seeText(t('refugePage.fileSaved'))).toBeTruthy();
    await press('save-kml');
  });

  it('fa el full en PDF amb el que ha explicat la gent; si no ho pot saber, no en fa cap a mitges', async () => {
    const print = jest.mocked(printToFileAsync);
    await open();
    await press('refuge-more');
    expect(screen.getByRole('button', { name: `${t('pdf.save')}, ${t('pdf.saveText')}` })).toBe(screen.getByTestId('save-pdf'));
    expect(hasIcon('save-pdf', 'pdf')).toBe(true);
    await press('save-pdf');
    expect(await seeText(t('refugePage.fileSaved'))).toBeTruthy();
    const { html, width, height } = print.mock.calls[0][0]!;
    expect([width, height]).toEqual([595, 842]);
    const [first] = await experienceRepository.listByRefuge('armena');
    for (const text of ['Refuge de Armeña', first.comment.slice(0, 20), 'data:image/jpeg;base64,Zm90bw==']) expect(html).toContain(text);
    print.mockClear();
    await screen.unmount();
    jest.spyOn(experienceRepository, 'listByRefuge').mockRejectedValue(new Error('x'));
    await open();
    await press('refuge-more');
    await press('save-pdf');
    expect(await seeText(t('pdf.failed'))).toBeTruthy();
    expect(print).not.toHaveBeenCalled();
  });

  it('obre els webs de fora amb l\'adreça bona, i ho diu si no pot', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await open();
    await press('refuge-more');
    await press('open-wikiloc');
    expect(openURL).toHaveBeenCalledWith(expect.stringContaining(`q=${encodeURIComponent('Refuge de Armeña')}`));
    openURL.mockRejectedValue(new Error('x'));
    await press('open-windy');
    expect(await seeText(t('refugePage.linkFailed'))).toBeTruthy();
  });

  it('sense connexió, el mapa petit agafa les peces de la zona baixada', async () => {
    const readTile = jest.spyOn(offlineMapRepository, 'readTile').mockResolvedValue('data:image/png;base64,PEÇA');
    await open();
    await fireEvent(await screen.findByTestId('static-map', undefined, WAIT), 'layout', { nativeEvent: { layout: { width: 360, height: 168 } } });
    const [tile] = await screen.findAllByTestId('static-map-tile', undefined, WAIT);
    const [, z, x, y] = /org\/(\d+)\/(\d+)\/(\d+)\.png/.exec(tile.props.source.uri)!.map(Number);
    await fireEvent(tile, 'error', { error: 'sense connexió' });
    expect(readTile).toHaveBeenCalledWith(z, x, y);
    await waitFor(() => expect(screen.getAllByTestId('static-map-tile')[0].props.source.uri).toContain('PEÇA'), WAIT);
  });

  it('porta al mapa, a emergències, a corregir-lo i a desar-lo', async () => {
    await open();
    await press('static-map');
    expect(mockNavigation.popTo).toHaveBeenCalledWith('Tabs', { screen: 'Map', params: { mode: 'map' } });
    await press('open-emergency');
    await press('edit-refuge');
    await press('delete-refuge');
    expect(mockNavigation.navigate.mock.calls.map(([name]) => name)).toEqual(expect.arrayContaining(['Emergency', 'EditRefuge', 'DeleteRefuge']));
    await press('refuge-save');
    expect(await seeText(t('refugePage.unsaved'))).toBeTruthy();
    await press('snackbar-action');
  });
});

describe('Emergència', () => {
  it('truca al 112 i canvia les coordenades del refugi per les meves', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await renderScreen(EmergencyScreen, { refugeId: 'armena' });
    await press('call-112');
    expect(openURL).toHaveBeenCalledWith('tel:112');
    expect(await seeText(t('emergency.say'))).toBeTruthy();
    await press('emergency-location');
    expect(await seeText(t('emergency.sayMine'))).toBeTruthy();
    await press('emergency-location');
    expect(await seeText(t('emergency.say'))).toBeTruthy();
  });

  it('si el GPS falla ho diu i conserva les del refugi', async () => {
    jest.spyOn(locationRepository, 'getExact').mockRejectedValue(new Error('gps'));
    await renderScreen(EmergencyScreen, { refugeId: 'armena' });
    await press('emergency-location');
    expect(await seeText(t('emergency.noLocation'))).toBeTruthy();
    expect(await seeText(t('emergency.say'))).toBeTruthy();
  });

  it('des del mapa busca on soc sense que calgui tocar res, i ja es pot trucar', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    let answer: (position: any) => void = () => undefined;
    jest.spyOn(locationRepository, 'getExact').mockImplementation(() => new Promise((resolve) => { answer = resolve; }));
    await renderScreen(EmergencyScreen);
    expect(await screen.findByTestId('emergency-locating', {}, WAIT)).toBeTruthy();
    await press('call-112');
    expect(openURL).toHaveBeenCalledWith('tel:112');
    await act(async () => answer({ latitude: 42.6312, longitude: 0.6574, accuracy: 8.4, minutesOld: 0 }));
    expect(await seeText(t('emergency.sayMine'))).toBeTruthy();
    expect(screen.getByText('42.63120')).toBeTruthy();
    expect(screen.getByText(t('emergency.accuracy', { meters: 8 }))).toBeTruthy();
    expect(screen.queryByTestId('emergency-locating')).toBeNull();
  });

  it('avisa si la posició és antiga, en lloc de dir que és la d’ara', async () => {
    const exact = jest.spyOn(locationRepository, 'getExact').mockResolvedValue({ latitude: 42.6, longitude: 0.6, accuracy: 10, minutesOld: 14 });
    await renderScreen(EmergencyScreen);
    expect(await seeText(t('emergency.oldMinutes', { minutes: 14 }))).toBeTruthy();
    expect(screen.queryByText(t('emergency.accuracy', { meters: 10 }))).toBeNull();
    exact.mockResolvedValue({ latitude: 42.6, longitude: 0.6, accuracy: 10, minutesOld: 180 });
    await press('emergency-location');
    expect(await seeText(t('emergency.oldHours', { hours: 3 }))).toBeTruthy();
  });

  it('sense posició ni refugi, diu què s’ha d’explicar', async () => {
    jest.spyOn(locationRepository, 'getExact').mockResolvedValue(null);
    await renderScreen(EmergencyScreen);
    expect(await seeText(t('emergency.noLocationAlone'))).toBeTruthy();
    expect(screen.getByTestId('call-112')).toBeTruthy();
  });
});

describe('Apuntar-se una nit', () => {
  it('comença per una persona, que és el mínim, i ho diu en singular', async () => {
    const create = jest.spyOn(visitRepository, 'create');
    const freeNight = addDays(getTodayMadridDateString(), 70);
    await renderScreen(RefugeVisitsScreen, { id: 'armena', date: freeNight });
    await ready('visit-join');
    expect(screen.getByTestId('stepper-value')).toHaveTextContent('1');
    expect(screen.getByTestId('stepper-minus')).toBeDisabled();
    expect(screen.getByTestId('visit-join')).toHaveTextContent(t('visits.join', { count: 1 }));
    await press('visit-join');
    await screen.findByTestId('visit-done', {}, WAIT);
    expect(create).toHaveBeenCalledWith('armena', freeNight, 1);
    expect(screen.getByTestId('visit-done')).toHaveTextContent(/1 persona apuntada/);
    await press('visit-leave');
    await gone('visit-done');
  });

  it('s\'hi apunta, canvia quants són i se\'n desdiu', async () => {
    const update = jest.spyOn(visitRepository, 'update');
    const remove = jest.spyOn(visitRepository, 'remove');
    const today = getTodayMadridDateString();
    await renderScreen(RefugeVisitsScreen, { id: 'armena', date: today });
    await ready('visit-join');
    await press('stepper-plus');
    await press('stepper-plus');
    await press('visit-join');
    await screen.findByTestId('visit-done', {}, WAIT);
    await screen.unmount();
    await renderScreen(RefugeVisitsScreen, { id: 'armena', date: today });
    await press('visit-change');
    expect(screen.getByTestId('stepper-value')).toHaveTextContent('3');
    await press('stepper-plus');
    await press('visit-join');
    await screen.findByTestId('visit-done', {}, WAIT);
    expect(update).toHaveBeenCalledWith('armena', today, 4);
    await press('visit-leave');
    await waitFor(() => expect(remove).toHaveBeenCalledWith('armena', today), WAIT);
    await gone('visit-done');
  });

  it('una llista de visites que arriba tard no esborra que t\'hi has apuntat', async () => {
    const today = getTodayMadridDateString();
    const before = await visitRepository.listByRefuge('armena');
    let arrive!: (visits: typeof before) => void;
    jest.spyOn(visitRepository, 'listByRefuge').mockReturnValueOnce(new Promise((resolve) => { arrive = resolve; }));
    await renderScreen(RefugeVisitsScreen, { id: 'armena', date: today });
    await ready('visit-join');
    await press('visit-join');
    await screen.findByTestId('visit-done', {}, WAIT);
    await act(async () => { arrive(before); await new Promise((resolve) => setTimeout(resolve, 50)); });
    expect(screen.getByTestId('visit-done')).toBeTruthy();
    await press('visit-leave');
    await gone('visit-done');
  });
});
