import { mockNavigation, renderScreen } from '../../testHelpers/renderScreen';
import { t } from '../../testHelpers/realCatalan';
import { isolateTests, press, seeText, WAIT } from '../../testHelpers/actions';
import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { act, screen, waitFor } from '@testing-library/react-native';
import { UnsentScreen } from '../../../features/profile';
import * as outbox from '../../../features/shared/outbox';
import { UploadCard } from '../../../features/shared/UploadCard';
import { useUploadCard } from '../../../features/shared/useUploadCard';
import { doubtRepository, mediaRepository } from '../../../repositories';

isolateTests();
const client = { invalidateQueries: jest.fn() } as any;
const open = jest.fn();
function Card() {
  const state = useUploadCard();
  return state ? <UploadCard state={state} onPress={open} /> : null;
}
const file = (name: string) => ({ uri: `mock://${name}.webp`, contentType: 'image/webp', size: 1, mediaType: 'image' as const });
const photos = (...names: string[]) => ({ kind: 'media' as const, refugeId: 'armena', files: names.map(file) });
const doubt = { kind: 'doubt' as const, refugeId: 'armena', message: 'Hi ha aigua?' };

function heldUpload() {
  const held: { finish: () => void; progress: (value: number) => void }[] = [];
  jest.spyOn(mediaRepository, 'upload').mockImplementation(({ onProgress }) => new Promise((resolve) => {
    held.push({ finish: () => resolve({ uploaded: [{ key: 'k' } as any], failed: [] }), progress: (value) => onProgress?.(value) });
  }));
  const at = (index: number) => waitFor(() => { expect(held.length).toBeGreaterThan(index); return held[index]; }, WAIT);
  return { at };
}
beforeEach(() => AsyncStorage.removeItem('@refugis_outbox'));

describe('Targeta flotant', () => {
  it('diu per on va i avança; tocar-la obre la cua, i en acabar ho diu i marxa', async () => {
    const { at } = heldUpload();
    await outbox.enqueue(photos('1', '2'));
    await renderScreen(Card);
    expect(screen.queryByTestId('upload-card')).toBeNull();
    let sending!: Promise<number>;
    await act(async () => { sending = outbox.flush(client); });
    expect(await seeText(t('unsent.progress', { current: 1, total: 2 }))).toBeTruthy();
    const first = await at(0);
    await act(async () => first.progress(0.5));
    expect(screen.getByTestId('upload-card').props.accessibilityValue).toMatchObject({ min: 0, max: 100, now: 24 });
    await press('upload-card');
    expect(open).toHaveBeenCalledTimes(1);
    await act(async () => first.finish());
    expect(await seeText(t('unsent.progress', { current: 2, total: 2 }))).toBeTruthy();
    const second = await at(1);
    await act(async () => { second.finish(); await sending; });
    expect(await seeText(t('unsent.allSent'))).toBeTruthy();
    await waitFor(() => expect(screen.queryByTestId('upload-card')).toBeNull(), { timeout: 6000 });
  }, 15_000);

  it('sense connexió no diu que puja res', async () => {
    const { at } = heldUpload();
    jest.spyOn(NetInfo, 'addEventListener').mockImplementation((listener) => { listener({ isConnected: false } as any); return () => undefined; });
    await outbox.enqueue(photos('1'));
    await renderScreen(Card);
    let sending!: Promise<number>;
    await act(async () => { sending = outbox.flush(client); await new Promise((resolve) => setTimeout(resolve, 600)); });
    expect(outbox.uploading()).not.toBeNull();
    expect(screen.queryByTestId('upload-card')).toBeNull();
    const first = await at(0);
    await act(async () => { first.finish(); await sending; });
  });

  it('si alguna cosa no s\'ha pogut enviar, no diu que tot està pujat', async () => {
    jest.spyOn(doubtRepository, 'create').mockRejectedValueOnce(Object.assign(new Error('x'), { status: 400 })).mockResolvedValue({} as any);
    await outbox.enqueue(doubt);
    await outbox.enqueue({ ...doubt, message: 'Una altra' });
    await renderScreen(Card);
    await act(async () => { await outbox.flush(client); });
    expect(screen.queryByText(t('unsent.allSent'))).toBeNull();
  });
});

describe('Pantalla de la cua', () => {
  it('separa el que es puja ara del que espera, en l\'ordre en què s\'enviarà, i del que ha fallat', async () => {
    const { at } = heldUpload();
    jest.spyOn(doubtRepository, 'create').mockRejectedValueOnce(Object.assign(new Error('x'), { status: 400 })).mockResolvedValue({} as any);
    await outbox.enqueue({ ...doubt, message: 'Rebutjat' });
    await outbox.flush(client);
    await outbox.enqueue(photos('1', '2'));
    await outbox.enqueue({ ...doubt, message: 'Primer' });
    await outbox.enqueue({ ...doubt, message: 'Segon' });
    await renderScreen(UnsentScreen);
    let sending!: Promise<number>;
    await act(async () => { sending = outbox.flush(client); });
    const first = await at(0);
    await act(async () => first.progress(1));
    expect(await seeText(t('unsent.uploading'))).toBeTruthy();
    expect(screen.getByText(t('unsent.fileProgress', { current: 1, total: 2 }))).toBeTruthy();
    expect(screen.getByTestId('unsent-progress').props.accessibilityValue).toMatchObject({ now: 48 });
    expect(screen.getByText(t('unsent.queueTitle'))).toBeTruthy();
    expect(screen.getByText(t('unsent.failed'))).toBeTruthy();
    const texts = screen.getAllByText(/^(Primer|Segon|Rebutjat)$/).map((node) => node.props.children);
    expect(texts).toEqual(['Primer', 'Segon', 'Rebutjat']);
    await act(async () => first.finish());
    const second = await at(1);
    await act(async () => { second.finish(); await sending; });
  });

  it('tocar un element porta a la pantalla on surt', async () => {
    await outbox.enqueue(doubt);
    const [{ id }] = await outbox.unsent();
    await renderScreen(UnsentScreen);
    await press(`unsent-open-${id}`);
    expect(mockNavigation.navigate).toHaveBeenCalledWith('Refuge', { id: 'armena', section: 'doubts' });
  });
});
