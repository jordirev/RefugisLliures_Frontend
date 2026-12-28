import { mockNavigation, renderScreen } from '../../testHelpers/renderScreen';
import { t } from '../../testHelpers/realCatalan';
import { gone, isolateTests, press, wait, WAIT } from '../../testHelpers/actions';
import React from 'react';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { PhotoViewerScreen, RefugeScreen } from '../../../features/refuge';
import { ExperiencesSection } from '../../../features/refuge/components/ExperiencesSection';
import { PhotosSection } from '../../../features/refuge/components/PhotosSection';
import { coverOf } from '../../../features/shared/refugeView';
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

describe('Eliminar una experiència amb fotos', () => {
  const OWN_EXPERIENCE = [{ id: 'own', refuge_id: 'armena', creator_uid: 'marta', modified_at: '2026-12-20', visited_on: '2026-12-20', condition: 2, comment: 'Neu fins a la porta.', images_metadata: [] }];
  const base = { url: 'https://x/a.webp', uploaded_at: '2026-12-20T10:00:00+01:00', media_type: 'image' as const };
  const MEDIA = [{ ...base, key: 'seva', creator_uid: 'marta', experience_id: 'own' }, { ...base, key: 'altra', creator_uid: 'pau', experience_id: null }];
  const TwoSections = () => <><ExperiencesSection refuge={{ id: 'armena', name: 'Armeña', type: 'orri', coord: { lat: 42, long: 0 } } as never} /><PhotosSection refugeId="armena" /></>;

  const deleteExperience = async () => {
    jest.spyOn(experienceRepository, 'listByRefuge').mockResolvedValue(OWN_EXPERIENCE);
    jest.spyOn(mediaRepository, 'listByRefuge').mockResolvedValue(MEDIA);
    await renderScreen(TwoSections);
    await screen.findByTestId('photo-seva', {}, WAIT);
    await press('more-marta');
    await screen.findByTestId('delete-own', {}, WAIT);
    jest.useFakeTimers();
    await act(async () => { fireEvent.press(screen.getByTestId('delete-own')); });
  };

  it('les seves fotos marxen de la galeria a l\'instant i «Desfer» les hi torna', async () => {
    const remove = jest.spyOn(experienceRepository, 'remove');
    await deleteExperience();
    expect(inGallery('seva')).toBeNull();
    expect(inGallery('altra')).toBeTruthy();
    await undo();
    expect(inGallery('seva')).toBeTruthy();
    await wait(UNDO_MS * 2);
    expect(remove).not.toHaveBeenCalled();
  });

  it('un cop esborrada, les fotos no reapareixen mentre es tornen a demanar', async () => {
    jest.spyOn(experienceRepository, 'remove').mockResolvedValue(true as never);
    await deleteExperience();
    jest.spyOn(mediaRepository, 'listByRefuge').mockReturnValue(new Promise(() => undefined));
    await wait(UNDO_MS + 100);
    expect(inGallery('seva')).toBeNull();
    expect(inGallery('altra')).toBeTruthy();
  });

  it('si el servidor falla, les fotos tornen amb l\'experiència', async () => {
    jest.spyOn(experienceRepository, 'remove').mockRejectedValue(new Error('500'));
    await deleteExperience();
    await wait(UNDO_MS + 100);
    expect(inGallery('seva')).toBeTruthy();
    expect(screen.getByTestId('more-marta')).toBeTruthy();
  });

  it('tampoc no surten a la portada del refugi', () => {
    const refuge = { type: 'orri', images_metadata: MEDIA };
    expect(coverOf(refuge)).toMatchObject({ cacheKey: 'seva' });
    expect(coverOf(refuge, new Set(['own']))).toMatchObject({ cacheKey: 'altra' });
  });

  it('a les dades de prova, com al servidor, les fotos s\'esborren amb l\'experiència', async () => {
    const keys = async () => (await mediaRepository.listByRefuge('armena')).map(({ key }) => key);
    expect(await keys()).toContain('mock/mun');
    await experienceRepository.remove('e2');
    expect(await keys()).not.toContain('mock/mun');
    expect(await keys()).toContain('mock/ext');
  });
});
