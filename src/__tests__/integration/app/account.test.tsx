import { mockControl, mockNavigation, mockPreventRemove, renderScreen } from '../../testHelpers/renderScreen';
import { t } from '../../testHelpers/realCatalan';
import { hasIcon, isolateTests, press, seeText, type, WAIT } from '../../testHelpers/actions';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react-native';
import { Linking } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { printToFileAsync } from 'expo-print';
import * as Sharing from 'expo-sharing';
import NetInfo from '@react-native-community/netinfo';
import { AgeGateScreen, ResetPasswordScreen, SignUpScreen, TermsScreen, VerifyEmailScreen } from '../../../features/entry';
import { ChangeEmailScreen, ChangePasswordScreen, DeleteAccountScreen, EditProfileScreen, HelpScreen, LanguageScreen, MyDataScreen, NoticesScreen, ProfilePhotoScreen, ProfileScreen, SettingsScreen } from '../../../features/profile';
import { PROTECTED_ACCOUNT_UIDS } from '../../../config/protectedAccounts';
import { serverStatus } from '../../../services/serverStatus';
import { applyAccountLanguage, changeLanguage } from '../../../i18n';
import { MIN_AGE } from '../../../utils/ageUtils';
import { mediaRepository, sessionRepository, userRepository, moderationRepository } from '../../../repositories';

isolateTests();
const PASSWORD = 'Refugi24!';
const failure = (code: string) => Object.assign(new Error(code), { code });

describe('Canviar el correu', () => {
  it('demana un correu nou i la contrasenya, i avisa si no és bona', async () => {
    const change = jest.spyOn(sessionRepository, 'changeEmail');
    await renderScreen(ChangeEmailScreen);
    await type('new-email', 'MARTA@exemple.com');
    await press('change-email-submit');
    expect(await seeText(t('changeMail.same'))).toBeTruthy();
    expect(screen.getByText(t('changeMail.passwordRequired'))).toBeTruthy();
    expect(change).not.toHaveBeenCalled();
    await type('new-email', 'marta.nova@exemple.com');
    await type('email-password', 'dolenta');
    await press('change-email-submit');
    expect(await seeText(t('changeMail.wrongPassword'))).toBeTruthy();
    await type('email-password', PASSWORD);
    await press('change-email-submit');
    await waitFor(() => expect(mockNavigation.goBack).toHaveBeenCalled(), WAIT);
    expect(change).toHaveBeenLastCalledWith(PASSWORD, 'marta.nova@exemple.com');
  });
});

describe('Canviar la contrasenya', () => {
  it('amb el servidor caigut es pot canviar igualment, i una contrasenya dolenta ho diu', async () => {
    const down = jest.spyOn(serverStatus, 'isUnreachable').mockResolvedValue(true);
    await renderScreen(ChangePasswordScreen);
    await type('current-password', 'dolenta');
    await type('new-password', 'NovaClau25!');
    await press('change-password-submit');
    expect(await seeText(t('changeMail.wrongPassword'))).toBeTruthy();
    await type('current-password', PASSWORD);
    await press('change-password-submit');
    expect(await seeText(t('changePass.saved'))).toBeTruthy();
    down.mockRestore();
  });

  it('no accepta la mateixa, avisa si l\'actual no és bona i la desa', async () => {
    const change = jest.spyOn(sessionRepository, 'changePassword');
    await renderScreen(ChangePasswordScreen);
    await press('change-password-submit');
    expect(await seeText(t('changeMail.passwordRequired'))).toBeTruthy();
    await type('current-password', PASSWORD);
    await type('new-password', PASSWORD);
    await press('change-password-submit');
    expect(await seeText(t('changePass.same'))).toBeTruthy();
    expect(change).not.toHaveBeenCalled();
    await type('current-password', 'dolenta');
    await type('new-password', 'NovaClau25!');
    await press('change-password-submit');
    expect(await seeText(t('changeMail.wrongPassword'))).toBeTruthy();
    await type('current-password', PASSWORD);
    await press('change-password-submit');
    expect(await seeText(t('changePass.saved'))).toBeTruthy();
    expect(change).toHaveBeenLastCalledWith(PASSWORD, 'NovaClau25!');
  });
});

describe('Un idioma que el servidor encara no coneix', () => {
  afterEach(() => changeLanguage('ca'));
  it.each(['eu', 'gl', 'oc', 'pt'] as const)('%s es queda al telèfon, i mana per sobre del que digui el compte', async (language) => {
    const update = jest.spyOn(userRepository, 'update').mockResolvedValue(null as any);
    await renderScreen(LanguageScreen);
    await press(`language-${language}`);
    await waitFor(() => expect(update).toHaveBeenCalledWith('marta', { language }), WAIT);
    expect(await applyAccountLanguage('ca')).toBe(language);
    expect(await applyAccountLanguage(language)).toBeNull();
    expect(await applyAccountLanguage('ca')).toBeNull();
    update.mockRestore();
  });
});

describe('Editar el perfil', () => {
  const back = async (action = { type: 'GO_BACK' }) => {
    const [, onBack] = mockPreventRemove.mock.calls.filter(([active]) => active).at(-1)!;
    await act(async () => { onBack({ data: { action } }); });
  };
  const guarded = () => mockPreventRemove.mock.calls.slice(-2).some(([active]) => active);

  it('desa el nom nou, i cap de buit', async () => {
    const update = jest.spyOn(userRepository, 'update');
    await renderScreen(EditProfileScreen);
    await type('edit-username', '');
    await press('save-profile');
    expect(update).not.toHaveBeenCalled();
    await type('edit-username', 'Marta S.');
    await press('save-profile');
    await waitFor(() => expect(mockNavigation.goBack).toHaveBeenCalled(), WAIT);
    expect(update).toHaveBeenCalledWith('marta', { username: 'Marta S.' });
  });

  it('tocar la foto l\'amplia, sense desplegar res', async () => {
    await renderScreen(EditProfileScreen);
    await press('avatar-button');
    expect(mockNavigation.navigate).toHaveBeenCalledWith('ProfilePhoto');
    expect(screen.queryByTestId('avatar-choose')).toBeNull();
  });

  it('sense canvis es pot tirar enrere, i un espai de més no és cap canvi', async () => {
    await renderScreen(EditProfileScreen);
    const name = (await screen.findByTestId('edit-username', {}, WAIT)).props.value;
    expect(guarded()).toBe(false);
    await type('edit-username', `${name} `);
    expect(guarded()).toBe(false);
  });

  it('amb canvis, tirar enrere s\'atura i avisa; només se surt dient-ho', async () => {
    await renderScreen(EditProfileScreen);
    await type('edit-username', 'Marta Nova');
    expect(screen.queryByTestId('leave-unsaved')).toBeNull();
    await back();
    expect(await seeText(t('editProfilePage.unsaved'))).toBeTruthy();
    await back({ type: 'POP_TO' });
    expect(mockNavigation.dispatch).not.toHaveBeenCalled();
    await press('leave-unsaved');
    expect(mockNavigation.dispatch).toHaveBeenCalledWith({ type: 'POP_TO' });
  });

  it('l\'avís marxa en continuar escrivint', async () => {
    await renderScreen(EditProfileScreen);
    await type('edit-username', 'Marta Nova');
    await back();
    await type('edit-username', 'Marta So');
    expect(screen.queryByTestId('leave-unsaved')).toBeNull();
    expect(guarded()).toBe(true);
  });

  it('en desar no surt cap avís, encara que la sortida arribi abans que el nom nou', async () => {
    await renderScreen(EditProfileScreen);
    await type('edit-username', 'Marta Roca');
    mockNavigation.goBack.mockImplementationOnce(() => {
      const [, onBack] = mockPreventRemove.mock.calls.filter(([active, callback]) => active && callback.length).at(-1)!;
      onBack({ data: { action: { type: 'GO_BACK' } } });
    });
    await press('save-profile');
    await waitFor(() => expect(mockNavigation.dispatch).toHaveBeenCalledWith({ type: 'GO_BACK' }), WAIT);
    expect(screen.queryByTestId('leave-unsaved')).toBeNull();
  });
});

describe('Configuració, idioma i ajuda', () => {
  it('cada fila porta a la seva pantalla', async () => {
    await renderScreen(SettingsScreen);
    for (const [row, target] of [['open-edit-profile', 'EditProfile'], ['open-email', 'ChangeEmail'], ['open-password', 'ChangePassword'], ['open-language', 'Language'], ['open-manage-proposals', 'ManageProposals'], ['open-reports', 'Reports'], ['open-help', 'Help'], ['open-about', 'About'], ['open-terms', 'Terms'], ['open-my-data', 'MyData'], ['open-delete-account', 'DeleteAccount']]) {
      await press(row);
      expect(mockNavigation.navigate).toHaveBeenLastCalledWith(target);
    }
  });

  it('les dades es baixen en PDF o en el fitxer de dades, i si falla ho diu', async () => {
    const copy = jest.spyOn(userRepository, 'exportData').mockRejectedValueOnce(new Error('x'));
    const print = jest.mocked(printToFileAsync);
    await renderScreen(MyDataScreen);
    expect(hasIcon('download-pdf', 'pdf')).toBe(true);
    await press('download-pdf');
    expect(await seeText(t('prefs.downloadDataFailed'))).toBeTruthy();
    expect(print).not.toHaveBeenCalled();
    await press('download-pdf');
    expect(await seeText(t('refugePage.fileSaved'))).toBeTruthy();
    expect(copy).toHaveBeenLastCalledWith('marta');
    expect(print.mock.calls[0][0]!.html).toContain('marta@exemple.com');
    expect(Sharing.shareAsync).toHaveBeenLastCalledWith(expect.stringMatching(/refugis-lliures-\d{4}-\d\d-\d\d\.pdf$/), { mimeType: 'application/pdf' });
    await press('download-json');
    await waitFor(() => expect(Sharing.shareAsync).toHaveBeenLastCalledWith(expect.stringMatching(/\.json$/), { mimeType: 'application/json' }), WAIT);
  });

  it('un compte protegit no veu el botó d\'eliminar-lo', async () => {
    const isProtected = jest.spyOn(PROTECTED_ACCOUNT_UIDS, 'has').mockImplementation((uid) => uid === 'marta');
    await renderScreen(SettingsScreen);
    expect(await screen.findByTestId('sign-out')).toBeTruthy();
    expect(screen.queryByTestId('open-delete-account')).toBeNull();
    isProtected.mockRestore();
  });

  it('si no es pot tancar la sessió, ho diu', async () => {
    jest.spyOn(sessionRepository, 'signOut').mockRejectedValue(new Error('x'));
    await renderScreen(SettingsScreen);
    await press('sign-out');
    expect(await seeText(t('ds.submitFailed'))).toBeTruthy();
  });

  it('l\'idioma també es desa al compte', async () => {
    const update = jest.spyOn(userRepository, 'update');
    await renderScreen(LanguageScreen);
    await press('language-fr');
    await waitFor(() => expect(update).toHaveBeenCalledWith('marta', { language: 'fr' }), WAIT);
  });

  it('l\'ajuda desplega respostes, truca i escriu; si no hi ha correu, diu l\'adreça', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await renderScreen(HelpScreen);
    await press('question-1');
    expect(await seeText(t('helpPage.a1'))).toBeTruthy();
    const opened = () => [1, 2, 3, 4].filter((number) => screen.getByTestId(`question-${number}`).props.accessibilityState.expanded);
    await press('question-3');
    expect(opened()).toEqual([3]);
    await press('question-3');
    expect(opened()).toEqual([]);
    await press('help-112');
    expect(openURL).toHaveBeenCalledWith('tel:112');
    openURL.mockRejectedValue(new Error('x'));
    await press('help-mail');
    expect(openURL).toHaveBeenLastCalledWith(expect.stringMatching(/^mailto:refugislliuresapp@gmail\.com\?subject=/));
    expect(await seeText(/@/)).toBeTruthy();
  });

  it.each([['la foto', { key: 'avatar/marta', url: 'https://exemple.cat/marta.jpg', uploaded_at: '2026-01-01' }], ['les inicials, si no hi ha foto', null]])('en ampliar el perfil es veu %s', async (_title, avatar) => {
    const marta = await userRepository.getById('marta');
    jest.spyOn(userRepository, 'getById').mockResolvedValue({ ...marta!, avatar_metadata: avatar } as any);
    await renderScreen(ProfilePhotoScreen);
    const photo = await screen.findByLabelText(t('profilePage.photoOf', { name: marta!.username }), {}, WAIT);
    const initials = within(photo).queryByText(/^[A-Z]{1,2}$/);
    if (avatar) expect(initials).toBeNull();
    else expect(initials).toBeTruthy();
  });

  it('un compte de Google també veu el correu i la contrasenya, i se\'n pot crear una', async () => {
    jest.spyOn(sessionRepository, 'usesPassword').mockReturnValue(false);
    const create = jest.spyOn(sessionRepository, 'createPassword');
    const settings = await renderScreen(SettingsScreen);
    await press('open-email');
    expect(mockNavigation.navigate).toHaveBeenLastCalledWith('ChangeEmail');
    await press('open-password');
    expect(mockNavigation.navigate).toHaveBeenLastCalledWith('ChangePassword');
    await settings.unmount();
    const email = await renderScreen(ChangeEmailScreen);
    await press('email-create-password');
    expect(mockNavigation.replace).toHaveBeenCalledWith('ChangePassword');
    await email.unmount();
    await renderScreen(ChangePasswordScreen);
    await type('new-password', 'curta');
    await press('create-password-submit');
    expect(create).not.toHaveBeenCalled();
    const down = jest.spyOn(serverStatus, 'isUnreachable').mockResolvedValue(true);
    create.mockRejectedValueOnce(new Error('LOGIN_CANCELLED'));
    await type('new-password', 'NovaClau25!');
    await press('create-password-submit');
    await waitFor(() => expect(create).toHaveBeenCalledTimes(1), WAIT);
    expect(mockNavigation.goBack).not.toHaveBeenCalled();
    expect(screen.queryByText(t('state.errorOffline'))).toBeNull();
    down.mockRestore();
    await press('create-password-submit');
    expect(await seeText(t('newPass.saved'))).toBeTruthy();
    expect(create).toHaveBeenLastCalledWith('NovaClau25!');
  });

  it('proposar un canvi obre un correu amb l\'assumpte propi i diu quin compte té la sessió', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await renderScreen(SettingsScreen);
    await press('suggest-change');
    expect(openURL).toHaveBeenCalledWith(`mailto:refugislliuresapp@gmail.com?subject=${encodeURIComponent(t('prefs.suggestSubject'))}&body=${encodeURIComponent(`\n\n${t('helpPage.mailAccount', { email: 'marta@exemple.com' })}`)}`);
  });

  it('el perfil i els avisos es pinten amb les dades del compte', async () => {
    await renderScreen(ProfileScreen);
    expect(await screen.findByTestId('profile-screen', {}, WAIT)).toBeTruthy();
    await press('open-profile-photo');
    expect(mockNavigation.navigate).toHaveBeenCalledWith('ProfilePhoto');
    await screen.unmount();
    await renderScreen(NoticesScreen);
    expect(await screen.findByTestId('notices-screen', {}, WAIT)).toBeTruthy();
  });

  it('sense connexió el perfil ensenya les mateixes xifres i refugis de l\'última vegada', async () => {
    const figures = () => screen.getAllByText(/^\d+$/).map((item) => item.props.children);
    const { unmount } = await renderScreen(ProfileScreen);
    expect(await seeText(t('profilePage.lastRefuges'))).toBeTruthy();
    await waitFor(async () => expect(await AsyncStorage.getItem('@refugis_profile_extras')).toBeTruthy(), WAIT);
    const before = figures();
    const name = screen.getByTestId('profile-name').props.children;
    await unmount();

    mockControl.offline = true;
    const network = jest.spyOn(NetInfo, 'addEventListener').mockImplementation((listener) => { listener({ isConnected: false } as any); return () => undefined; });
    await renderScreen(ProfileScreen);
    expect(await seeText(name)).toBeTruthy();
    expect(await seeText(t('profilePage.lastRefuges'))).toBeTruthy();
    expect(figures()).toEqual(before);
    network.mockRestore();
  });

  it('el desacord amb un avís s\'envia al correu de l\'app, i si no hi ha correu l\'ensenya', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    const [notice] = await moderationRepository.listNotices('');
    await renderScreen(NoticesScreen);
    await screen.findByTestId(`appeal-${notice.id}`, {}, WAIT);
    await press(`appeal-${notice.id}`);
    expect(openURL).toHaveBeenCalledWith(expect.stringMatching(/^mailto:refugislliuresapp@gmail\.com\?subject=/));
    openURL.mockRejectedValue(new Error('x'));
    await press(`appeal-${notice.id}`);
    expect(await seeText(t('helpPage.mailFailed', { email: 'refugislliuresapp@gmail.com' }))).toBeTruthy();
  });

  it('els avisos de moderació només surten al perfil si n\'hi ha algun', async () => {
    const list = jest.spyOn(moderationRepository, 'listNotices');
    const { unmount } = await renderScreen(ProfileScreen);
    expect(await screen.findByTestId('open-notices', {}, WAIT)).toBeTruthy();
    await unmount();
    list.mockClear();
    list.mockResolvedValue([]);
    await renderScreen(ProfileScreen);
    await waitFor(() => expect(list).toHaveBeenCalled(), WAIT);
    await screen.findByTestId('open-my-proposals', {}, WAIT);
    await act(async () => undefined);
    expect(screen.queryByTestId('open-notices')).toBeNull();
  });
});

describe('Verificar el correu en un altre telèfon', () => {
  it('sense registre pendent només ofereix entrar o canviar el correu', async () => {
    await renderScreen(VerifyEmailScreen, { email: 'nova@exemple.com' });
    await press('verify-login');
    expect(mockNavigation.navigate).toHaveBeenCalledWith('Login');
    expect(screen.queryByTestId('verify-confirm')).toBeNull();
    await press('verify-change');
    expect(mockNavigation.navigate).toHaveBeenCalledWith('SignUp', { step: '2' });
  });
});

describe('Registrar-se', () => {
  const fillFirst = async (birth = '01/02/1990') => {
    await type('signup-username', 'Marta Soler');
    await type('signup-birthdate', birth);
    await press('signup-next');
  };

  it('comprova cada pas abans de continuar i porta a verificar el correu', async () => {
    const signUp = jest.spyOn(sessionRepository, 'signUp');
    await renderScreen(SignUpScreen);
    await press('signup-next');
    expect(screen.queryByTestId('signup-email')).toBeNull();
    await fillFirst();
    await type('signup-email', 'dolent');
    await type('signup-password', 'curta');
    await press('signup-submit');
    expect(signUp).not.toHaveBeenCalled();
    await type('signup-email', ' nova@exemple.com ');
    await type('signup-password', 'NovaClau25!');
    await press('signup-submit');
    await waitFor(() => expect(mockNavigation.navigate).toHaveBeenCalledWith('VerifyEmail', { email: 'nova@exemple.com' }), WAIT);
    expect(signUp).toHaveBeenCalledWith(expect.objectContaining({ email: 'nova@exemple.com', username: 'Marta Soler' }));
  });

  it('si s\'obre directament pel segon pas, torna al primer a demanar el que falta', async () => {
    const signUp = jest.spyOn(sessionRepository, 'signUp');
    await renderScreen(SignUpScreen, { step: '2' });
    await type('signup-email', 'nova@exemple.com');
    await type('signup-password', 'NovaClau25!');
    await press('signup-submit');
    expect(await screen.findByTestId('signup-username', {}, WAIT)).toBeTruthy();
    expect(signUp).not.toHaveBeenCalled();
    await fillFirst();
    expect(screen.getByTestId('signup-email').props.value).toBe('nova@exemple.com');
  });

  it('explica els errors del servidor sense perdre el formulari', async () => {
    const signUp = jest.spyOn(sessionRepository, 'signUp').mockRejectedValue(failure('underage'));
    await renderScreen(SignUpScreen);
    await fillFirst();
    await type('signup-email', 'nova@exemple.com');
    await type('signup-password', 'NovaClau25!');
    await press('signup-submit');
    expect(await seeText(t('entry.errors.underage', { age: MIN_AGE }))).toBeTruthy();
    signUp.mockRejectedValue(failure('auth/email-already-in-use'));
    await press('signup-submit');
    await waitFor(() => expect(signUp).toHaveBeenCalledTimes(2), WAIT);
    expect(screen.getByTestId('signup-email').props.value).toBe('nova@exemple.com');
  });
});

describe('Verificar el correu, recuperar la contrasenya i l\'edat', () => {
  it('després de registrar-se reenvia el correu i entra quan està verificat', async () => {
    const resend = jest.spyOn(sessionRepository, 'resendVerification');
    const signIn = jest.spyOn(sessionRepository, 'signIn');
    await renderScreen(SignUpScreen);
    await type('signup-username', 'Marta Soler');
    await type('signup-birthdate', '01/02/1990');
    await press('signup-next');
    await type('signup-email', 'nova@exemple.com');
    await type('signup-password', 'NovaClau25!');
    await press('signup-submit');
    await waitFor(() => expect(mockNavigation.navigate).toHaveBeenCalled(), WAIT);
    await screen.unmount();
    await renderScreen(VerifyEmailScreen, { email: 'nova@exemple.com' });
    await press('verify-resend');
    expect(await seeText(t('entry.verify.resent', { email: 'nova@exemple.com' }))).toBeTruthy();
    expect(resend).toHaveBeenCalled();
    await press('verify-confirm');
    await waitFor(() => expect(signIn).toHaveBeenCalledWith({ email: 'nova@exemple.com', password: 'NovaClau25!' }), WAIT);
  });

  it('envia l\'enllaç per canviar la contrasenya', async () => {
    const send = jest.spyOn(sessionRepository, 'sendPasswordReset');
    await renderScreen(ResetPasswordScreen, { email: 'dolent' });
    await press('reset-submit');
    expect(send).not.toHaveBeenCalled();
    await type('reset-email', 'marta@exemple.com');
    await press('reset-submit');
    expect(await seeText(t('entry.reset.sent', { email: 'marta@exemple.com' }))).toBeTruthy();
  });

  it('l\'edat es confirma amb una data bona, i un menor no pot entrar', async () => {
    const confirm = jest.spyOn(userRepository, 'confirmAge').mockRejectedValue(failure('underage'));
    await renderScreen(AgeGateScreen);
    await type('agegate-date', '99999999');
    await press('agegate-submit');
    expect(confirm).not.toHaveBeenCalled();
    await type('agegate-date', '01021990');
    expect(screen.getByTestId('agegate-date').props.value).toBe('01/02/1990');
    await press('agegate-submit');
    await waitFor(() => expect(confirm).toHaveBeenCalled(), WAIT);
    expect(await seeText(t('entry.errors.underage', { age: MIN_AGE }))).toBeTruthy();
    await press('agegate-delete');
    expect(mockNavigation.navigate).toHaveBeenCalledWith('DeleteAccount', { confirm: true });
  });
});

describe('Una sola opció oberta', () => {
  it('a termes i privacitat, obrir-ne una tanca la d\'abans, encara que sigui d\'una altra targeta', async () => {
    await renderScreen(TermsScreen);
    const rows = () => screen.getAllByTestId(/^legal-/).map((row) => row.props.accessibilityState.expanded);
    const ids = (await screen.findAllByTestId(/^legal-/, {}, WAIT)).map((row) => row.props.testID);
    await press(ids[0]);
    await press(ids.at(-1)!);
    expect(rows().filter(Boolean)).toHaveLength(1);
    expect(rows().at(-1)).toBe(true);
  });
});

describe('Recompte de fotos', () => {
  it('és el del servidor, no el de quan es va entrar', async () => {
    const me = (await userRepository.getById('marta'))!;
    const get = jest.spyOn(userRepository, 'getById').mockResolvedValue({ ...me, uploaded_photos_keys: ['una'] } as any);
    await renderScreen(DeleteAccountScreen);
    expect(await seeText(t('removeAccount.photos', { count: 1 }))).toBeTruthy();
    get.mockRestore();
  });
});

describe('Eliminar el compte', () => {
  it('abans ensenya què s\'hi perd i ofereix només tancar la sessió', async () => {
    await renderScreen(DeleteAccountScreen);
    expect(await seeText(t('removeAccount.beforeTitle'))).toBeTruthy();
    await press('delete-continue');
    expect(mockNavigation.push).toHaveBeenCalledWith('DeleteAccount', { confirm: true });
  });

  it('demana la contrasenya bona', async () => {
    const remove = jest.spyOn(sessionRepository, 'deleteAccount');
    await renderScreen(DeleteAccountScreen, { confirm: true });
    await press('delete-submit');
    expect(remove).not.toHaveBeenCalled();
    await type('delete-password', 'dolenta');
    await press('delete-submit');
    expect(await seeText(t('changeMail.wrongPassword'))).toBeTruthy();
    remove.mockResolvedValue(undefined);
    await type('delete-password', PASSWORD);
    await press('delete-submit');
    await waitFor(() => expect(remove).toHaveBeenLastCalledWith(PASSWORD), WAIT);
  });

  it('amb Google no demana cap contrasenya', async () => {
    jest.spyOn(sessionRepository, 'usesPassword').mockReturnValue(false);
    await renderScreen(DeleteAccountScreen, { confirm: true });
    expect(await seeText(t('removeAccount.google'))).toBeTruthy();
    expect(screen.queryByTestId('delete-password')).toBeNull();
  });
});
