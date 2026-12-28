import { mockNavigation, renderScreen } from '../../testHelpers/renderScreen';
import { t } from '../../testHelpers/realCatalan';
import { gone, isolateTests, press, wait, WAIT } from '../../testHelpers/actions';
import React from 'react';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { PhotoViewerScreen, RefugeScreen } from '../../../features/refuge';
import { UNDO_MS } from '../../../features/shared/useUndoableRemoval';
import { experienceRepository, mediaRepository } from '../../../repositories';

isolateTests();

const RefugeUnderViewer = () => <><RefugeScreen /><PhotoViewerScreen /></>;
const inExperience = (key: string) => screen.queryByTestId(`experience-photo-${key}`);
const inGallery = (key: string) => screen.queryByTestId(`photo-${key}`);

const deletePhoto = async (section: 'experiences' | 'photos', key: string) => {
  await renderScreen(RefugeUnderViewer, { id: 'armena', section, refugeId: 'armena', photoKey: key });
  await screen.findByTestId(section === 'experiences' ? `experience-photo-${key}` : `photo-${key}`, {}, WAIT);
  await press('photo-more');
  await screen.findByTestId('photo-delete', {}, WAIT);
  jest.useFakeTimers();
  await act(async () => { fireEvent.press(screen.getByTestId('photo-delete')); });
};
const undo = () => act(async () => { fireEvent.press(screen.getByTestId('snackbar-action')); });

describe('Eliminar una foto d\'una experiència', () => {
  it('desapareix de l\'experiència a l\'instant, sense tocar les altres ni enviar res', async () => {
    const remove = jest.spyOn(mediaRepository, 'remove');
    await deletePhoto('experiences', 'mock/int');
    expect(mockNavigation.goBack).toHaveBeenCalled();
    expect(inExperience('mock/int')).toBeNull();
    expect(inExperience('mock/cui')).toBeTruthy();
    expect(remove).not.toHaveBeenCalled();
    await undo();
  });

  it('«Desfer» la torna a l\'experiència i no s\'esborra mai', async () => {
    const remove = jest.spyOn(mediaRepository, 'remove');
    await deletePhoto('experiences', 'mock/int');
    await undo();
    expect(inExperience('mock/int')).toBeTruthy();
    await wait(UNDO_MS * 2);
    expect(remove).not.toHaveBeenCalled();
    expect(inExperience('mock/int')).toBeTruthy();
  });

  it('també desapareix de les fotos del refugi, i «Desfer» l\'hi torna', async () => {
    await deletePhoto('photos', 'mock/int');
    expect(inGallery('mock/int')).toBeNull();
    expect(inGallery('mock/cui')).toBeTruthy();
    await undo();
    expect(inGallery('mock/int')).toBeTruthy();
  });

  it('si el servidor no l\'esborra, torna a sortir i s\'avisa', async () => {
    jest.spyOn(mediaRepository, 'remove').mockRejectedValue(new Error('500'));
    await deletePhoto('experiences', 'mock/int');
    await wait(UNDO_MS + 100);
    expect(screen.getByText(t('ds.submitFailed'))).toBeTruthy();
    expect(inExperience('mock/int')).toBeTruthy();
  });

  it('un cop esborrada no reapareix mentre es tornen a demanar les experiències', async () => {
    const remove = jest.spyOn(mediaRepository, 'remove');
    await deletePhoto('experiences', 'mock/int');
    jest.spyOn(experienceRepository, 'listByRefuge').mockReturnValue(new Promise(() => undefined));
    await wait(UNDO_MS + 100);
    expect(remove).toHaveBeenCalledTimes(1);
    expect(remove).toHaveBeenCalledWith('armena', 'mock/int');
    expect(inExperience('mock/int')).toBeNull();
    expect(inExperience('mock/cui')).toBeTruthy();
  });

  it('quan les experiències tornen a arribar, continua sense ser-hi', async () => {
    await deletePhoto('experiences', 'mock/cui');
    await wait(UNDO_MS + 500);
    jest.useRealTimers();
    await gone('experience-photo-mock/cui');
  });
});
