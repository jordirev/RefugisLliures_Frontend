/** Gestos dels tests de pantalla: esperen que l'element hi sigui abans de tocar-lo. */
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import NetInfo from '@react-native-community/netinfo';
import { mockControl } from './renderScreen';

export const WAIT = { timeout: 4000 };
export const press = async (testID: string) => { const target = await screen.findByTestId(testID, {}, WAIT); await act(async () => { fireEvent.press(target); }); };
export const type = async (testID: string, text: string) => { const target = await screen.findByTestId(testID, {}, WAIT); await act(async () => { fireEvent.changeText(target, text); }); };
export const seeText = (text: string | RegExp) => screen.findByText(text, {}, WAIT);
/** Espera que el botó estigui actiu: el que es prem mentre encara carrega es perd. */
export const ready = (testID: string) => waitFor(() => expect(screen.getByTestId(testID)).toBeEnabled(), WAIT);
export const gone = (testID: string) => waitFor(() => expect(screen.queryByTestId(testID)).toBeNull(), WAIT);

/** Deixa passar temps sense esperar-lo. S'ha de cridar amb els rellotges simulats. */
export const wait = (ms: number) => act(async () => { await jest.advanceTimersByTimeAsync(ms); });

export const isolateTests = () => {
  beforeEach(() => {
    jest.clearAllMocks();
    Object.assign(mockControl, { offline: false, hang: false });
    // `restoreAllMocks` no torna un `jest.fn` com era: una prova sense connexió hi deixaria les següents
    jest.mocked(NetInfo.addEventListener).mockImplementation(() => () => undefined);
  });
  afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks(); });
};
