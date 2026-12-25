import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { discard, enqueue, flush, forgetAccount, onOutboxFlushed, pendingCount, retry, startOutbox, unsent } from '../../../features/shared/outbox';
import { sendOrQueue } from '../../../features/shared/sendOrQueue';
import { EMPTY_DRAFT } from '../../../features/proposals/refugeDraft';
import { doubtRepository, proposalRepository, sessionRepository, userRepository, visitRepository } from '../../../repositories';

jest.mock('../../../repositories', () => ({ NO_NETWORK_CODE: 'network', doubtRepository: { create: jest.fn(), answer: jest.fn() }, experienceRepository: {}, proposalRepository: { proposeCreate: jest.fn() }, visitRepository: { create: jest.fn().mockResolvedValue({}), update: jest.fn().mockResolvedValue({}) }, userRepository: { addVisited: jest.fn().mockResolvedValue({}), addFavourite: jest.fn().mockResolvedValue({}), removeFavourite: jest.fn().mockResolvedValue(true) }, sessionRepository: { currentUser: jest.fn(), onChange: jest.fn() } }));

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
    it('un rebuig del servidor és un error i no es desa; amb fotos, un tall també', async () => {
      await expect(sendOrQueue(doubt('1'), () => Promise.reject(Object.assign(new Error('x'), { status: 400 })))).rejects.toThrow('x');
      await expect(sendOrQueue(doubt('1'), () => Promise.reject(noNetwork()), { orFail: true })).rejects.toThrow();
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
      expect(propose).toHaveBeenCalledWith(payload, 'Hi vaig dormir.');
      expect(await queuedRefuges()).toEqual([]);
    });
    it.each([['rebutjat', 409, 1], ['amb el servidor caigut', 500, 5]])('%s, no es perd: es queda per revisar i no es torna a enviar sol', async (_case, status, attempts) => {
      propose.mockRejectedValue(Object.assign(new Error('x'), { status }));
      await enqueue(refuge);
      for (let attempt = 0; attempt < attempts; attempt += 1) await flush(client);
      expect(await queuedRefuges()).toEqual([expect.objectContaining({ failed: true, form: refuge.form })]);
      await flush(client);
      expect(propose).toHaveBeenCalledTimes(attempts);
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
