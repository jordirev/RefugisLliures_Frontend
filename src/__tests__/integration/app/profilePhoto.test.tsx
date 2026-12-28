import { mockNavigation, renderScreen } from '../../testHelpers/renderScreen';
import { t } from '../../testHelpers/realCatalan';
import { gone, isolateTests, press, seeText, wait, WAIT } from '../../testHelpers/actions';
import React from 'react';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { EditProfileScreen, ProfilePhotoScreen, ProfileScreen } from '../../../features/profile';
import { UNDO_MS } from '../../../features/shared/useUndoableRemoval';
import { mediaRepository, userRepository } from '../../../repositories';

isolateTests();

const failure = (code: string) => Object.assign(new Error(code), { code });
const avatar = (key: string) => ({ key, url: `https://exemple.cat/${key}.jpg`, uploaded_at: '2026-01-01' });
const withPhoto = async (key: string | null) => {
  const marta = await userRepository.getById('marta');
  const server = { photo: key ? avatar(key) : null };
  jest.spyOn(userRepository, 'getById').mockImplementation(async () => ({ ...marta!, avatar_metadata: server.photo }) as any);
  const remove = jest.spyOn(userRepository, 'deleteAvatar').mockImplementation(async () => { server.photo = null; return true; });
  const upload = jest.spyOn(mediaRepository, 'upload').mockImplementation(async () => { server.photo = avatar('nova'); return { uploaded: [server.photo], failed: [] } as any; });
  return { remove, upload };
};
const initials = (inside: string) => within(screen.getByTestId(inside)).queryByText(/^[A-Z]{1,2}$/);
const tapNow = (testID: string) => act(async () => { fireEvent.press(screen.getByTestId(testID)); });
const removePhoto = async () => {
  await press('photo-edit');
  await screen.findByTestId('avatar-remove', {}, WAIT);
  jest.useFakeTimers();
  await tapNow('avatar-remove');
};

describe('La foto de perfil ampliada', () => {
  it.each(['photo-edit', 'photo-large'])('%s ensenya les dues opcions allà mateix, sense canviar de pantalla', async (target) => {
    await withPhoto('vella');
    await renderScreen(ProfilePhotoScreen);
    await press(target);
    expect(await seeText(t('editProfilePage.choose'))).toBeTruthy();
    expect(screen.getByText(t('editProfilePage.removePhoto'))).toBeTruthy();
    expect(screen.getByText(t('experience.form.rights'))).toBeTruthy();
    await press(target);
    expect(screen.queryByTestId('avatar-choose')).toBeNull();
    expect(mockNavigation.navigate).not.toHaveBeenCalled();
    expect(mockNavigation.replace).not.toHaveBeenCalled();
  });

  it('tocar fora tanca primer les opcions i després la foto', async () => {
    await withPhoto('vella');
    await renderScreen(ProfilePhotoScreen);
    await press('photo-edit');
    await press('photo-close');
    expect(screen.queryByTestId('avatar-choose')).toBeNull();
    expect(mockNavigation.goBack).not.toHaveBeenCalled();
    await press('photo-close');
    expect(mockNavigation.goBack).toHaveBeenCalled();
  });

  it('sense foto només en deixa triar una', async () => {
    await withPhoto(null);
    await renderScreen(ProfilePhotoScreen);
    await press('photo-edit');
    expect(await seeText(t('editProfilePage.chooseFirst'))).toBeTruthy();
    expect(screen.queryByTestId('avatar-remove')).toBeNull();
  });

  it('la foto triada es puja a l\'instant i es queda a la pantalla', async () => {
    const { upload } = await withPhoto(null);
    await renderScreen(ProfilePhotoScreen);
    await press('photo-edit');
    await press('avatar-choose');
    expect(await seeText(t('editProfilePage.photoSaved'))).toBeTruthy();
    expect(upload).toHaveBeenCalledTimes(1);
    expect(upload.mock.calls[0][0]).toMatchObject({ target: 'avatar', files: [expect.any(Object)] });
    expect(initials('photo-large')).toBeNull();
    expect(mockNavigation.goBack).not.toHaveBeenCalled();
    await press('photo-edit');
    expect(screen.queryByText(t('editProfilePage.photoSaved'))).toBeNull();
  });

  it('si se surt del selector sense triar, no passa res', async () => {
    const { upload } = await withPhoto('vella');
    jest.spyOn(mediaRepository, 'pick').mockResolvedValue(null);
    await renderScreen(ProfilePhotoScreen);
    await press('photo-edit');
    await press('avatar-choose');
    expect(upload).not.toHaveBeenCalled();
    expect(initials('photo-large')).toBeNull();
  });

  it('explica per què no es pot fer servir una foto, i l\'avís marxa en tornar-hi', async () => {
    const { upload } = await withPhoto('vella');
    jest.spyOn(mediaRepository, 'prepare').mockRejectedValueOnce(failure('invalid_type'));
    await renderScreen(ProfilePhotoScreen);
    await press('photo-edit');
    await press('avatar-choose');
    expect(await seeText(t('media.errors.invalidType'))).toBeTruthy();
    expect(upload).not.toHaveBeenCalled();
    await press('photo-edit');
    expect(screen.queryByText(t('media.errors.invalidType'))).toBeNull();
  });

  it('si el servidor la rebutja ho diu i torna la que hi havia', async () => {
    const { upload } = await withPhoto(null);
    upload.mockResolvedValue({ uploaded: [], failed: [{ reason: 'moderation_blocked' }] } as any);
    await renderScreen(ProfilePhotoScreen);
    await press('photo-edit');
    await press('avatar-choose');
    expect(await seeText(t('media.failureReasons.moderation_blocked'))).toBeTruthy();
    expect(initials('photo-large')).toBeTruthy();
    expect(screen.queryByText(t('editProfilePage.photoSaved'))).toBeNull();
  });
});

describe('Treure la foto de perfil', () => {
  const Everywhere = () => <><ProfileScreen /><EditProfileScreen /><ProfilePhotoScreen /></>;

  it('desapareix a l\'instant de tot arreu, i «Desfer» la torna sense esborrar res', async () => {
    const { remove } = await withPhoto('vella');
    await renderScreen(Everywhere);
    await removePhoto();
    for (const place of ['open-profile-photo', 'avatar-button', 'photo-large']) expect(initials(place)).toBeTruthy();
    await tapNow('snackbar-action');
    for (const place of ['open-profile-photo', 'avatar-button', 'photo-large']) expect(initials(place)).toBeNull();
    await wait(UNDO_MS * 2);
    expect(remove).not.toHaveBeenCalled();
  });

  it('passat el temps s\'esborra al servidor i no reapareix', async () => {
    const { remove } = await withPhoto('vella');
    await renderScreen(ProfilePhotoScreen);
    await removePhoto();
    await wait(UNDO_MS + 100);
    expect(remove).toHaveBeenCalledWith('marta');
    expect(initials('photo-large')).toBeTruthy();
  });

  it('si el servidor no l\'esborra, torna a sortir i s\'avisa', async () => {
    const { remove } = await withPhoto('vella');
    remove.mockRejectedValue(new Error('500'));
    await renderScreen(ProfilePhotoScreen);
    await removePhoto();
    await wait(UNDO_MS + 100);
    expect(screen.getByText(t('ds.submitFailed'))).toBeTruthy();
    expect(initials('photo-large')).toBeNull();
  });

  it('triar-ne una altra abans que caduqui no esborra la nova', async () => {
    const { remove, upload } = await withPhoto('vella');
    await renderScreen(ProfilePhotoScreen);
    await removePhoto();
    await tapNow('photo-edit');
    await tapNow('avatar-choose');
    await wait(500);
    expect(upload).toHaveBeenCalled();
    await wait(UNDO_MS * 2);
    expect(remove).not.toHaveBeenCalled();
    expect(initials('photo-large')).toBeNull();
    jest.useRealTimers();
    await gone('avatar-choose');
    await waitFor(() => expect(screen.getByTestId('photo-edit')).toBeEnabled(), WAIT);
  });
});
