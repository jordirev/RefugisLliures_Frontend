import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { mockControl } from './renderScreen';

export const WAIT = { timeout: 4000 };
export const press = async (testID: string) => { const target = await screen.findByTestId(testID, {}, WAIT); await act(async () => { fireEvent.press(target); }); };
export const type = async (testID: string, text: string) => { const target = await screen.findByTestId(testID, {}, WAIT); await act(async () => { fireEvent.changeText(target, text); }); };
export const seeText = (text: string | RegExp) => screen.findByText(text, {}, WAIT);
export const ready = (testID: string) => waitFor(() => expect(screen.getByTestId(testID)).toBeEnabled(), WAIT);
export const gone = (testID: string) => waitFor(() => expect(screen.queryByTestId(testID)).toBeNull(), WAIT);

export const wait = (ms: number) => act(async () => { await jest.advanceTimersByTimeAsync(ms); });

export const isolateTests = () => {
  beforeEach(() => { jest.clearAllMocks(); Object.assign(mockControl, { offline: false, hang: false }); });
  afterEach(() => { jest.useRealTimers(); jest.restoreAllMocks(); });
};
