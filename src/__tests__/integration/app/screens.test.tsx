import { mockControl, renderScreen } from '../../testHelpers/renderScreen';
import { missingKeys } from '../../testHelpers/realCatalan';
import { screen } from '@testing-library/react-native';
import * as Entry from '../../../features/entry';
import * as Map from '../../../features/map';
import * as Moderation from '../../../features/moderation';
import * as Profile from '../../../features/profile';
import * as Proposals from '../../../features/proposals';
import * as Refuge from '../../../features/refuge';
import * as Renovations from '../../../features/renovations';
import * as Saved from '../../../features/saved';

type Case = [name: string, Screen: React.ComponentType, params: Record<string, unknown> | undefined, testID: string];
const CASES: Case[] = [
  ['entrar', Entry.LoginScreen, undefined, 'login-screen'],
  ['registre', Entry.SignUpScreen, undefined, 'signup-screen'],
  ['verificar el correu', Entry.VerifyEmailScreen, { email: 'pol@exemple.com' }, 'verify-screen'],
  ['recuperar la contrasenya', Entry.ResetPasswordScreen, undefined, 'reset-screen'],
  ['termes', Entry.TermsScreen, undefined, 'terms-screen'],
  ['mapa', Map.ExplorerScreen, undefined, 'explorer-screen'],
  ['cerca', Map.SearchScreen, undefined, 'search-screen'],
  ['filtres', Map.FiltersScreen, undefined, 'filters-screen'],
  ['capes', Map.MapLayersScreen, undefined, 'layers-screen'],
  ['baixar el mapa per zones', Map.OfflineZonesScreen, undefined, 'offline-zones'],
  ['fitxa', Refuge.RefugeScreen, { id: 'armena' }, 'refuge-screen'],
  ['fitxa, dubtes', Refuge.RefugeScreen, { id: 'armena', section: 'doubts' }, 'doubt-list'],
  ['qui hi va', Refuge.RefugeVisitsScreen, { id: 'armena' }, 'visits-screen'],
  ['experiència', Refuge.ExperienceFormScreen, { refugeId: 'armena' }, 'experience-form'],
  ['ja hi he estat', Refuge.VisitReportScreen, { refugeId: 'armena' }, 'visit-report'],
  ['pujar fotos', Refuge.UploadPhotosScreen, { refugeId: 'armena' }, 'upload-screen'],
  ['visor', Refuge.PhotoViewerScreen, { refugeId: 'armena', photoKey: 'mock/ext' }, 'photo-viewer'],
  ['emergència', Refuge.EmergencyScreen, { refugeId: 'armena' }, 'emergency-screen'],
  ['emergència des del mapa', Refuge.EmergencyScreen, undefined, 'emergency-screen'],
  ['desats', Saved.SavedScreen, undefined, 'saved-screen'],
  ['reformes', Renovations.RenovationsScreen, undefined, 'renovations-screen'],
  ['reforma sense apuntar-s\'hi', Renovations.RenovationScreen, { id: 'r1' }, 'renovation-visitor'],
  ['reforma que organitzo', Renovations.RenovationScreen, { id: 'r4' }, 'renovation-organiser'],
  ['explicar com ha anat una reforma', Renovations.RenovationResultScreen, { id: 'r5' }, 'renovation-result'],
  ['organitzar una reforma', Renovations.RenovationFormScreen, undefined, 'renovation-form'],
  ['perfil', Profile.ProfileScreen, undefined, 'profile-screen'],
  ['avisos', Profile.NoticesScreen, undefined, 'notices-screen'],
  ['per enviar', Profile.UnsentScreen, undefined, 'unsent-screen'],
  ['configuració', Profile.SettingsScreen, undefined, 'settings-screen'],
  ['notificacions', Profile.NotificationsScreen, undefined, 'notifications-screen'],
  ['foto de perfil', Profile.ProfilePhotoScreen, undefined, 'profile-photo'],
  ['editar el perfil', Profile.EditProfileScreen, undefined, 'edit-profile'],
  ['canviar el correu', Profile.ChangeEmailScreen, undefined, 'change-email'],
  ['canviar la contrasenya', Profile.ChangePasswordScreen, undefined, 'change-password'],
  ['abans d\'eliminar el compte', Profile.DeleteAccountScreen, undefined, 'delete-before'],
  ['les meves dades', Profile.MyDataScreen, undefined, 'my-data-screen'],
  ['ajuda', Profile.HelpScreen, undefined, 'help-screen'],
  ['sobre l\'app', Profile.AboutScreen, undefined, 'about-screen'],
  ['les meves propostes', Proposals.MyProposalsScreen, undefined, 'my-proposals'],
  ['gestionar propostes', Proposals.ManageProposalsScreen, undefined, 'manage-proposals'],
  ['proposta', Proposals.ProposalScreen, { id: 'p2' }, 'proposal-screen'],
  ['revisar una proposta', Proposals.ProposalScreen, { id: 'p4', review: true }, 'review-proposal'],
  ['rebutjar una proposta', Proposals.RejectProposalScreen, { id: 'p4' }, 'reject-screen'],
  ['refugi nou', Proposals.RefugeFormScreen, undefined, 'refuge-form'],
  ['corregir un refugi', Proposals.EditRefugeScreen, { id: 'armena' }, 'edit-refuge'],
  ['triar al mapa on és un refugi proposat', Proposals.ProposalPointScreen, { id: 'p8', latitude: '42.52041', longitude: '0.36012' }, 'refuge-point'],
  ['triar al mapa on és un refugi', Proposals.RefugePointScreen, { id: 'armena', latitude: '42.52408', longitude: '0.34708' }, 'refuge-point'],
  ['proposar eliminar un refugi', Proposals.DeleteRefugeScreen, { id: 'armena' }, 'delete-refuge'],
  ['denunciar', Moderation.ReportScreen, { target: 'media', id: 'mock/ext', refugeId: 'armena' }, 'report-screen'],
  ['denúncies', Moderation.ReportsScreen, undefined, 'reports-screen'],
  ['revisar una denúncia', Moderation.ReviewReportScreen, { id: 'm1' }, 'review-report'],
  ['revisar un text denunciat', Moderation.ReviewTextScreen, { id: 't1' }, 'reported-text'],
];

describe('Pantalles', () => {
  beforeEach(() => { missingKeys.clear(); mockControl.offline = false; });

  it.each(CASES)('%s', async (_name, Screen, params, testID) => {
    await renderScreen(Screen, params);
    expect((await screen.findAllByTestId(testID, {}, { timeout: 4000 })).length).toBeGreaterThan(0);
    expect([...missingKeys]).toEqual([]);
  });
});
