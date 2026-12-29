import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { discard, enqueue, flush, forgetAccount, onOutboxFlushed, onUploading, pendingCount, retry, startOutbox, unsent, uploading, type Uploading } from '../../../features/shared/outbox';
import { sendOrQueue } from '../../../features/shared/sendOrQueue';
import { serverStatus } from '../../../services/serverStatus';
import { EMPTY_DRAFT } from '../../../features/proposals/refugeDraft';
import { doubtRepository, experienceRepository, mediaRepository, proposalRepository, sessionRepository, userRepository, visitRepository } from '../../../repositories';

jest.mock('../../../repositories', () => ({ NO_NETWORK_CODE: 'network', doubtRepository: { create: jest.fn(), answer: jest.fn() }, experienceRepository: { create: jest.fn() }, mediaRepository: { upload: jest.fn(), keep: jest.fn(async (files) => files.map((file: any) => ({ ...file, uri: file.uri.replace('cache', 'desat') }))), locate: jest.fn((file) => file), release: jest.fn(), sweep: jest.fn() }, proposalRepository: { proposeCreate: jest.fn() }, visitRepository: { create: jest.fn().mockResolvedValue({}), update: jest.fn().mockResolvedValue({}) }, userRepository: { addVisited: jest.fn().mockResolvedValue({}), removeVisited: jest.fn().mockResolvedValue(true), addFavourite: jest.fn().mockResolvedValue({}), removeFavourite: jest.fn().mockResolvedValue(true) }, sessionRepository: { currentUser: jest.fn(), onChange: jest.fn() } }));

const create = doubtRepository.create as jest.Mock;
const as = (uid: string | null) => (sessionRepository.currentUser as jest.Mock).mockReturnValue(uid ? { uid } : null);
const client = { invalidateQueries: jest.fn() } as any;
const noNetwork = () => Object.assign(new Error('Network request failed'), { code: 'network', status: 0 });
const queuedRefuges = async () => (await unsent()).map(({ id, failed, job }) => ({ id, failed, form: (job as any).form }));
const doubt = (message: string) => ({ kind: 'doubt' as const, refugeId: 'a', message });

describe('Bústia de sortida', () => {
  beforeEach(async () => { await AsyncStorage.clear(); create.mockReset().mockResolvedValue({}); as('marta'); });

  it('sense cobertura desa, i en tenir-ne envia i ho treu de la llista', async () => {
    (NetInfo.fetch as jest.Mock).mockResolvedValueOnce({ isConnected: false });
    const send = jest.fn();
    expect(await sendOrQueue(doubt('Hi ha aigua?'), send)).toBe('queued');
    expect(send).not.toHaveBeenCalled();
    expect(await flush(client)).toBe(1);
    expect(create).toHaveBeenCalledWith({ refuge_id: 'a', message: 'Hi ha aigua?' });
    expect(await pendingCount()).toBe(0);
  });
  it('marcar com a visitat sense cobertura s\'envia després, amb el dia de la visita', async () => {
    await enqueue({ kind: 'visited', refugeId: 'a', date: '2026-12-20' });
    expect(await flush(client)).toBe(1);
    expect(userRepository.addVisited).toHaveBeenCalledWith('marta', 'a', '2026-12-20');
  });
  it('desmarcar un refugi visitat substitueix la marca que encara esperava', async () => {
    (userRepository.addVisited as jest.Mock).mockClear();
    await enqueue({ kind: 'visited', refugeId: 'a', date: '2026-12-20' });
    await enqueue({ kind: 'visited', refugeId: 'a', date: null });
    expect(await flush(client)).toBe(1);
    expect(userRepository.addVisited).not.toHaveBeenCalled();
    expect(userRepository.removeVisited).toHaveBeenCalledWith('marta', 'a');
  });
  it('dues escriptures alhora no se\'n perd cap', async () => {
    await Promise.all([enqueue(doubt('1')), enqueue(doubt('2')), enqueue(doubt('3'))]);
    expect(await pendingCount()).toBe(3);
  });
  it('el que va escriure un altre compte no s\'envia amb aquest', async () => {
    await enqueue(doubt('de la Marta'));
    as('pau');
    expect(await flush(client)).toBe(0);
    expect(create).not.toHaveBeenCalled();
    as(null);
    await flush(client);
    expect(await pendingCount()).toBe(1);
  });
  it('si el compte canvia a mig enviar, la resta espera', async () => {
    await enqueue(doubt('1'));
    await enqueue(doubt('2'));
    create.mockImplementationOnce(async () => { as('pau'); return {}; });
    expect(await flush(client)).toBe(1);
    expect(create).toHaveBeenCalledTimes(1);
    as('marta');
    expect(await pendingCount()).toBe(1);
  });
  it('en esborrar un compte només se\'n va el seu', async () => {
    await enqueue(doubt('de la Marta'));
    as('pau');
    await enqueue(doubt('d\'en Pau'));
    await forgetAccount('marta');
    expect(await flush(client)).toBe(1);
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ message: 'd\'en Pau' }));
    expect(await pendingCount()).toBe(0);
  });
  it('un error del servidor es reintenta fins a cinc vegades; un rebuig, cap. En tots dos casos es queda, marcat, i es pot tornar a enviar', async () => {
    const news = jest.fn();
    const stop = onOutboxFlushed(news);
    create.mockRejectedValue(Object.assign(new Error('500'), { status: 500 }));
    await enqueue(doubt('1'));
    for (let attempt = 1; attempt < 5; attempt += 1) await flush(client);
    expect(await unsent()).toEqual([expect.objectContaining({ failed: false })]);
    await flush(client);
    create.mockRejectedValue(Object.assign(new Error('No es pot publicar'), { status: 400, code: 'user_blocked' }));
    await enqueue(doubt('2'));
    await flush(client);
    expect(await unsent()).toEqual([expect.objectContaining({ failed: true }), expect.objectContaining({ failed: true, error: { code: 'user_blocked', message: 'No es pot publicar' } })]);
    expect(news).toHaveBeenLastCalledWith({ sent: 0, failed: 1 });
    stop();
    create.mockClear().mockResolvedValue({});
    await flush(client);
    expect(create).not.toHaveBeenCalled();
    const [first] = await unsent();
    await retry(first.id);
    expect(await flush(client)).toBe(1);
    expect((await unsent()).map((item) => (item.job as any).message)).toEqual(['2']);
  });
  it('una connexió tallada no compta com a intent, i no es prova la resta fins a la propera', async () => {
    create.mockRejectedValue(noNetwork());
    await enqueue(doubt('1'));
    await enqueue(doubt('2'));
    for (let attempt = 0; attempt < 8; attempt += 1) await flush(client);
    expect(create).toHaveBeenCalledTimes(8);
    expect((await unsent()).map((item) => item.failed)).toEqual([false, false]);
  });
  it('si l\'app es tanca a mitges, el que ja s\'ha enviat no hi torna a ser', async () => {
    await enqueue(doubt('1'));
    await enqueue(doubt('2'));
    let left: unknown[] = [];
    create.mockResolvedValueOnce({}).mockImplementationOnce(async () => { left = JSON.parse((await AsyncStorage.getItem('@refugis_outbox'))!); });
    await flush(client);
    expect(left).toHaveLength(1);
  });

  describe('Amb mala cobertura: el telèfon diu que té connexió', () => {
    it('si la petició no arriba, es desa en lloc de donar un error', async () => {
      expect(await sendOrQueue(doubt('1'), () => Promise.reject(noNetwork()))).toBe('queued');
      expect(await pendingCount()).toBe(1);
    });
    it('un rebuig del servidor és un error i no es desa', async () => {
      await expect(sendOrQueue(doubt('1'), () => Promise.reject(Object.assign(new Error('x'), { status: 400 })))).rejects.toThrow('x');
      expect(await pendingCount()).toBe(0);
    });
    it('si el servidor no contesta es desa, i si al final contesta es treu', async () => {
      jest.useFakeTimers();
      let answer: (value: unknown) => void = () => undefined;
      const result = sendOrQueue(doubt('1'), () => new Promise((resolve) => { answer = resolve; }));
      await jest.advanceTimersByTimeAsync(12_000);
      expect(await result).toBe('queued');
      expect(await pendingCount()).toBe(1);
      answer({});
      await jest.advanceTimersByTimeAsync(0);
      expect(await pendingCount()).toBe(0);
      jest.useRealTimers();
    });
    it('mentre l\'app és oberta es torna a provar sol', async () => {
      jest.useFakeTimers();
      (NetInfo.addEventListener as jest.Mock).mockReturnValueOnce(jest.fn());
      (sessionRepository.onChange as jest.Mock).mockReturnValueOnce(jest.fn());
      const stop = startOutbox(client);
      await sendOrQueue(doubt('1'), () => Promise.reject(noNetwork()));
      await jest.advanceTimersByTimeAsync(61_000);
      expect(create).toHaveBeenCalledTimes(1);
      expect(await pendingCount()).toBe(0);
      stop();
      jest.useRealTimers();
    });
  });

  describe('Amb el servidor caigut', () => {
    const broken = () => Object.assign(new Error('503'), { status: 503 });
    let isUp: jest.Mock;
    let stopWatching: () => void;
    /** Com `apiClient`: cada resposta passa per `serverStatus`. */
    const answerWith = (error: Error) => async () => {
      await serverStatus.watch(Promise.resolve(), () => true);
      throw error;
    };
    beforeEach(() => { isUp = jest.fn().mockResolvedValue(false); stopWatching = serverStatus.start(isUp); });
    afterEach(() => stopWatching());

    it('el que s\'escriu es desa en lloc de donar un error, i la segona vegada ni es prova', async () => {
      const send = jest.fn(answerWith(broken()));
      expect(await sendOrQueue(doubt('1'), send)).toBe('queued');
      expect(await sendOrQueue(doubt('2'), send)).toBe('queued');
      expect(send).toHaveBeenCalledTimes(1);
      expect(await pendingCount()).toBe(2);
    });
    it('si el servidor està bé i només ha fallat això, és un error', async () => {
      isUp.mockResolvedValue(true);
      await expect(sendOrQueue(doubt('1'), answerWith(broken()))).rejects.toThrow('503');
      expect(await pendingCount()).toBe(0);
    });
    it('per molt que duri, res no es dona per perdut; quan torna, s\'envia tot sol', async () => {
      (NetInfo.addEventListener as jest.Mock).mockReturnValueOnce(jest.fn());
      (sessionRepository.onChange as jest.Mock).mockReturnValueOnce(jest.fn());
      create.mockImplementation(answerWith(broken()));
      await enqueue(doubt('1'));
      const stop = startOutbox(client);
      for (let attempt = 0; attempt < 8; attempt += 1) await flush(client);
      expect(await unsent()).toEqual([expect.objectContaining({ failed: false })]);
      create.mockResolvedValue({});
      const news = new Promise((resolve) => { onOutboxFlushed(resolve); });
      await serverStatus.watch(Promise.resolve());
      expect(await news).toEqual({ sent: 1, failed: 0 });
      expect(await pendingCount()).toBe(0);
      stop();
    });
  });

  describe('Preferits i visites', () => {
    const favourite = (on: boolean) => ({ kind: 'favourite' as const, refugeId: 'a', on });
    beforeEach(() => { (userRepository.addFavourite as jest.Mock).mockClear(); (userRepository.removeFavourite as jest.Mock).mockClear(); });
    it('desar un refugi s\'envia després; desar-lo i treure\'l abans d\'enviar-ho no deixa res pendent', async () => {
      await enqueue(favourite(true));
      expect(await flush(client)).toBe(1);
      expect(userRepository.addFavourite).toHaveBeenCalledWith('marta', 'a');
      await enqueue(favourite(true));
      await enqueue(favourite(false));
      expect(await pendingCount()).toBe(0);
    });
    it('si el primer potser ja havia arribat, s\'envia el segon', async () => {
      await enqueue(favourite(true), true);
      await enqueue(favourite(false));
      expect(await flush(client)).toBe(1);
      expect(userRepository.addFavourite).not.toHaveBeenCalled();
      expect(userRepository.removeFavourite).toHaveBeenCalledWith('marta', 'a');
    });
    it('un canvi enviat directament treu el que hi havia pendent del mateix refugi', async () => {
      await enqueue(favourite(true));
      await sendOrQueue(favourite(false), jest.fn().mockResolvedValue(true));
      expect(await pendingCount()).toBe(0);
    });
    it('canviar quants hi van modifica la visita en lloc de crear-ne una altra', async () => {
      await enqueue({ kind: 'visit', refugeId: 'a', date: '2026-12-30', people: 2, change: true });
      await enqueue({ kind: 'visit', refugeId: 'a', date: '2026-12-30', people: 3, change: true });
      expect(await flush(client)).toBe(1);
      expect(visitRepository.update).toHaveBeenCalledWith('a', '2026-12-30', 3);
      expect(visitRepository.create).not.toHaveBeenCalled();
    });
  });

  describe('Fotos i vídeos', () => {
    const photo = (name: string) => ({ uri: `cache/${name}`, contentType: 'image/webp', size: 1, mediaType: 'image' as const });
    const media = (...names: string[]) => ({ kind: 'media' as const, refugeId: 'a', files: names.map(photo) });
    const upload = mediaRepository.upload as jest.Mock;
    const arrives = { uploaded: [{ key: 'k' }], failed: [] };
    const sentNames = () => upload.mock.calls.map(([{ files }]) => files.map((file: any) => file.uri.split('/')[1]).join());
    const left = async () => (await unsent()).map(({ job, failed, error }) => ({ files: (job as any).files.map((file: any) => file.uri.split('/')[1]), failed, code: error?.code }));
    beforeEach(() => { upload.mockReset().mockResolvedValue(arrives); (mediaRepository.release as jest.Mock).mockClear(); });

    it('en fa una còpia, les puja d\'una en una perquè la primera surti la primera, i n\'esborra la còpia', async () => {
      await enqueue(media('1', '2', '3'));
      expect((await unsent())[0].job).toMatchObject({ files: [{ uri: 'desat/1' }, { uri: 'desat/2' }, { uri: 'desat/3' }] });
      expect(await flush(client)).toBe(1);
      expect(sentNames()).toEqual(['3', '2', '1']);
      expect((mediaRepository.release as jest.Mock).mock.calls.flat(2).map((file: any) => file.uri)).toEqual(['desat/3', 'desat/2', 'desat/1']);
      expect(await pendingCount()).toBe(0);
    });
    it('si la connexió cau a mitges continua pel que faltava, sense repetir les que ja hi són', async () => {
      const [half] = [{ ...photo('2'), uri: 'desat/2', uploadId: 'u2' }];
      upload.mockResolvedValueOnce(arrives).mockResolvedValueOnce({ uploaded: [], failed: [{ reason: 'put_failed' }], unsent: [half], isCut: true });
      await enqueue(media('1', '2', '3'));
      expect(await flush(client)).toBe(0);
      expect(await left()).toEqual([{ files: ['1', '2'], failed: false, code: undefined }]);
      await flush(client);
      expect(upload.mock.calls[2][0].files).toEqual([half]);
      expect(sentNames()).toEqual(['3', '2', '2', '1']);
    });
    it('una foto rebutjada es queda marcada amb el motiu i no atura les altres', async () => {
      upload.mockResolvedValueOnce({ uploaded: [], failed: [{ reason: 'moderation_blocked' }] });
      await enqueue(media('1', '2'));
      await flush(client);
      expect(sentNames()).toEqual(['2', '1']);
      expect(await left()).toEqual([{ files: ['2'], failed: true, code: 'moderation_blocked' }]);
    });
    it('mentre es puja un vídeo es pot continuar escrivint', async () => {
      let finish: (value: unknown) => void = () => undefined;
      upload.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
      await enqueue(media('1'));
      const sending = flush(client);
      while (!upload.mock.calls.length) await new Promise((resolve) => setTimeout(resolve, 0));
      expect((await unsent())[0].sending).toBe(true);
      await enqueue(doubt('mentrestant'));
      expect(await pendingCount()).toBe(2);
      finish(arrives);
      expect(await sending).toBe(2);
    });
    it('una experiència amb fotos: primer el text i després les fotos, sense tornar a crear-la si es talla entremig', async () => {
      const publish = (experienceRepository.create as jest.Mock).mockReset().mockResolvedValue({ experience: { id: 'e9' } });
      upload.mockRejectedValueOnce(noNetwork());
      await enqueue({ kind: 'experience', refugeId: 'a', input: { refuge_id: 'a', comment: 'Bé', condition: 3 }, files: [photo('1')] });
      await flush(client);
      expect(await left()).toEqual([{ files: ['1'], failed: false, code: undefined }]);
      expect(await flush(client)).toBe(1);
      expect(publish).toHaveBeenCalledTimes(1);
      expect(upload).toHaveBeenLastCalledWith(expect.objectContaining({ target: 'experience', refugeId: 'a', experienceId: 'e9' }));
    });
    it('si l\'experiència es desa per lentitud i al final arriba, només queden pendents les fotos', async () => {
      jest.useFakeTimers();
      let answer: (value: unknown) => void = () => undefined;
      const result = sendOrQueue({ kind: 'experience', refugeId: 'a', input: { refuge_id: 'a', comment: 'Bé', condition: 3 }, files: [photo('1')] }, () => new Promise((resolve) => { answer = resolve; }));
      await jest.advanceTimersByTimeAsync(12_000);
      expect(await result).toBe('queued');
      answer({ experience: { id: 'e7' } });
      await jest.advanceTimersByTimeAsync(0);
      expect((await unsent())[0].job).toMatchObject({ kind: 'media', experienceId: 'e7', files: [{ uri: 'desat/1' }] });
      jest.useRealTimers();
    });
    it('si no hi caben, no es desa res a mitges', async () => {
      (mediaRepository.keep as jest.Mock).mockRejectedValueOnce(Object.assign(new Error('ple'), { code: 'no_space' }));
      await expect(enqueue(media('1'))).rejects.toMatchObject({ code: 'no_space' });
      expect(await pendingCount()).toBe(0);
    });
  });

  describe('Progrés del que s\'està pujant', () => {
    const photo = (name: string) => ({ uri: `cache/${name}`, contentType: 'image/webp', size: 1, mediaType: 'image' as const });
    const upload = mediaRepository.upload as jest.Mock;
    const arrives = { uploaded: [{ key: 'k' }], failed: [] };
    let seen: (Uploading | null)[];
    let stop: () => void;
    const steps = () => seen.map((now) => now && `${now.current}/${now.total}`).filter((step, index, all) => step !== all[index - 1]);
    beforeEach(() => { upload.mockReset().mockResolvedValue(arrives); seen = []; stop = onUploading(() => seen.push(uploading())); });
    afterEach(() => stop());

    it('compta cada cosa i cada foto, i en acabar no queda res', async () => {
      expect(uploading()).toBeNull();
      await enqueue(doubt('1'));
      await enqueue({ kind: 'media', refugeId: 'a', files: ['1', '2'].map(photo) });
      await flush(client);
      expect(steps()).toEqual(['1/3', '2/3', '3/3', null]);
      expect(uploading()).toBeNull();
    });
    it('avança amb els bytes, no torna mai enrere i no arriba al final fins que el servidor ho confirma', async () => {
      upload.mockImplementation(async ({ onProgress }) => { [0, 0.5, 0.501, 1].forEach(onProgress); return arrives; });
      await enqueue({ kind: 'media', refugeId: 'a', files: ['1', '2'].map(photo) });
      await flush(client);
      const progress = seen.flatMap((now) => (now ? [now.progress] : []));
      expect(progress).toEqual([...progress].sort((a, b) => a - b));
      expect(new Set(progress.map((value) => Math.round(value * 100))).size).toBe(progress.length);
      expect(Math.max(...progress)).toBeLessThan(1);
      expect(seen.find((now) => now?.current === 2)).toMatchObject({ job: { kind: 'media' }, file: { current: 2, total: 2 } });
    });
    it('una experiència amb fotos compta el text i cada foto', async () => {
      (experienceRepository.create as jest.Mock).mockReset().mockResolvedValue({ experience: { id: 'e9' } });
      await enqueue({ kind: 'experience', refugeId: 'a', input: { refuge_id: 'a', comment: 'Bé', condition: 3 }, files: ['1', '2'].map(photo) });
      await flush(client);
      expect(steps()).toEqual(['1/3', '2/3', '3/3', null]);
    });
    it('el que ha fallat i el que és d\'un altre compte no hi compten', async () => {
      await enqueue(doubt('de la Marta'));
      as('pau');
      create.mockRejectedValueOnce(Object.assign(new Error('x'), { status: 400 }));
      await enqueue(doubt('rebutjat'));
      await flush(client);
      seen.length = 0;
      await enqueue(doubt('bo'));
      await flush(client);
      expect(steps()).toEqual(['1/1', null]);
    });
    it('una foto que falla no fa recular el progrés ni descompta els fitxers de la següent', async () => {
      upload.mockResolvedValueOnce({ uploaded: [], failed: [{ reason: 'moderation_blocked' }] }).mockRejectedValueOnce(Object.assign(new Error('x'), { status: 500 }));
      await enqueue({ kind: 'media', refugeId: 'a', files: ['1', '2'].map(photo) });
      await enqueue({ kind: 'media', refugeId: 'b', files: [photo('3')] });
      await flush(client);
      expect(steps()).toEqual(['1/3', '2/3', '3/3', null]);
      expect(seen.filter(Boolean).at(-1)).toMatchObject({ file: { current: 1, total: 1 } });
    });
    it('si la connexió cau, deixa de dir que puja i la feina torna a esperar', async () => {
      create.mockRejectedValue(noNetwork());
      await enqueue(doubt('1'));
      await flush(client);
      expect(uploading()).toBeNull();
      expect((await unsent())[0].sending).toBe(false);
    });
    it('si el telèfon no pot desar, tampoc no es queda dient que puja', async () => {
      await enqueue(doubt('1'));
      jest.mocked(AsyncStorage.setItem).mockRejectedValueOnce(new Error('ple'));
      await flush(client).catch(() => undefined);
      expect(uploading()).toBeNull();
    });
    it('també diu quin dubte s\'està enviant', async () => {
      let during: boolean | undefined;
      create.mockImplementationOnce(async () => { during = (await unsent())[0].sending; return {}; });
      await enqueue(doubt('1'));
      await flush(client);
      expect(during).toBe(true);
    });
  });

  describe('Sense sessió', () => {
    const signIn = (uid: string) => { const listener = (sessionRepository.onChange as jest.Mock).mock.calls.at(-1)![0]; as(uid); listener({ uid }); };
    let stop: () => void;
    beforeEach(async () => {
      await forgetAccount('ningú');
      as(null);
      (NetInfo.addEventListener as jest.Mock).mockReturnValueOnce(jest.fn());
      (sessionRepository.onChange as jest.Mock).mockReturnValueOnce(jest.fn());
      stop = startOutbox(client);
    });
    afterEach(() => stop());

    it('el que s\'escriu és de l\'últim compte que hi havia: un altre no ho envia', async () => {
      signIn('marta');
      await flush(client);
      as(null);
      await enqueue(doubt('sense sessió'));
      expect(await unsent()).toHaveLength(1);
      signIn('pau');
      await flush(client);
      expect(create).not.toHaveBeenCalled();
      expect(await unsent()).toHaveLength(0);
      signIn('marta');
      await flush(client);
      expect(create).toHaveBeenCalledTimes(1);
      expect(await pendingCount()).toBe(0);
    });
    it('si no hi havia entrat mai ningú, ho envia el primer compte que entra', async () => {
      await enqueue(doubt('primer dia'));
      signIn('pau');
      await flush(client);
      expect(create).toHaveBeenCalledTimes(1);
    });
    it('en eliminar el compte no en queda res', async () => {
      signIn('marta');
      await flush(client);
      await enqueue(doubt('1'));
      await forgetAccount('marta');
      expect(await pendingCount()).toBe(0);
    });
  });

  describe('Refugi nou', () => {
    const propose = proposalRepository.proposeCreate as jest.Mock;
    const payload = { name: 'Cabana' } as any;
    const refuge = { kind: 'refuge' as const, payload, comment: 'Hi vaig dormir.', form: { draft: { ...EMPTY_DRAFT, name: 'Cabana' }, comment: 'Hi vaig dormir.', approximate: false, approximateAltitude: false, dismissedIds: [] } };
    beforeEach(() => { propose.mockReset().mockResolvedValue({}); });

    it('s\'envia en tornar la connexió i deixa d\'estar pendent', async () => {
      await enqueue(refuge);
      expect(await queuedRefuges()).toEqual([expect.objectContaining({ failed: false, form: refuge.form })]);
      expect(await flush(client)).toBe(1);
      expect(propose).toHaveBeenCalledWith(payload, 'Hi vaig dormir.', undefined);
      expect(await queuedRefuges()).toEqual([]);
    });
    it('demana al servidor que ompli el que falta només si es va fer sense connexió', async () => {
      await enqueue({ ...refuge, completeMissing: true });
      await flush(client);
      expect(propose).toHaveBeenCalledWith(payload, 'Hi vaig dormir.', true);
    });
    it.each([['rebutjat', 409, 1], ['amb el servidor caigut', 500, 5]])('%s, no es perd: es queda per revisar i no es torna a enviar sol', async (_case, status, attempts) => {
      propose.mockRejectedValue(Object.assign(new Error('x'), { status }));
      await enqueue(refuge);
      for (let attempt = 0; attempt < attempts; attempt += 1) await flush(client);
      expect(await queuedRefuges()).toEqual([expect.objectContaining({ failed: true, form: refuge.form })]);
      await flush(client);
      expect(propose).toHaveBeenCalledTimes(attempts);
    });
    it.each([['el límit de peticions', 429, 'rate_limited'], ['el bloqueig automàtic', 403, 'temporarily_blocked']])('%s no el dona per perdut, per molts cops que hi torni', async (_case, status, code) => {
      propose.mockRejectedValue(Object.assign(new Error('x'), { status, code }));
      await enqueue(refuge);
      await enqueue({ ...refuge, payload: { ...payload, name: 'Un altre' } });
      for (let attempt = 0; attempt < 8; attempt += 1) await flush(client);
      expect((await queuedRefuges()).map(({ failed }) => failed)).toEqual([false, false]);
      expect(propose).toHaveBeenCalledTimes(8);
    });
    it('descartar-lo es pot desfer', async () => {
      await enqueue(refuge);
      const [{ id }] = await queuedRefuges();
      const restore = await discard(id);
      expect(await queuedRefuges()).toEqual([]);
      await restore();
      expect(await queuedRefuges()).toHaveLength(1);
    });
    it('un altre compte no el veu', async () => {
      await enqueue(refuge);
      as('pau');
      expect(await queuedRefuges()).toEqual([]);
    });
  });
});
