import React from 'react';
import { StyleSheet } from 'react-native';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import { Body, Card, Header, ListGroup, ListRow, Rows, Screen, spacing, useSnackbar } from '../../../design-system';
import { useAppearance } from '../../../contexts/AppearanceContext';
import { PROTECTED_ACCOUNT_UIDS } from '../../../config/protectedAccounts';
import { useAuth } from '../../../contexts/AuthContext';
import { useIsAdmin } from '../../../hooks/useIsAdmin';
import { useProposals } from '../../../hooks/useProposalsQuery';
import { useTranslation } from '../../../hooks/useTranslation';
import { useDataDownload } from '../useDataDownload';
import { useSupportMail } from '../useSupportMail';
import { LANGUAGES, type LanguageCode } from '../../../i18n';
import { pushRepository, sessionRepository } from '../../../repositories';
import { useReportQueue } from '../../moderation';

export function SettingsScreen() {
  const { t, i18n } = useTranslation();
  const writeMail = useSupportMail();
  const { download, isDownloading } = useDataDownload();
  const navigation = useAppNavigation();
  const { show } = useSnackbar();
  const { firebaseUser, logout } = useAuth();
  const { choice } = useAppearance();
  const isAdmin = useIsAdmin();
  const { data: proposals } = useProposals('pending', isAdmin);
  const { items: reports } = useReportQueue();
  const hasPassword = sessionRepository.usesPassword();
  const canDelete = !PROTECTED_ACCOUNT_UIDS.has(firebaseUser?.uid ?? '');
  const count = (list: readonly unknown[] | undefined) => (list?.length ? String(list.length) : undefined);
  return (
    <Screen testID="settings-screen">
      <Header title={t('profilePage.settings')} />
      <Body gap={spacing.s24} padding={styles.body}>
        <ListGroup title={t('prefs.account')}>
          <ListRow testID="open-edit-profile" icon="user" title={t('prefs.editProfile')} subtitle={t('prefs.editProfileText')} onPress={() => navigation.navigate('EditProfile')} />
          <ListRow testID="open-email" icon="mail" title={t('changeMail.title')} subtitle={firebaseUser?.email ?? undefined} onPress={() => navigation.navigate('ChangeEmail')} />
          <ListRow testID="open-password" icon="lock" title={t(hasPassword ? 'changePass.title' : 'newPass.title')} onPress={() => navigation.navigate('ChangePassword')} />
          <ListRow testID="open-language" icon="globe" title={t('prefs.language')} value={LANGUAGES[i18n.language as LanguageCode]?.nativeName} onPress={() => navigation.navigate('Language')} />
          <ListRow testID="open-appearance" icon="moon" title={t('prefs.appearance')} value={t(`appearance.${choice}`)} onPress={() => navigation.navigate('Appearance')} />
          {pushRepository.isSupported ? <ListRow testID="open-notifications" icon="bell" title={t('notifications.title')} onPress={() => navigation.navigate('Notifications')} /> : null}
        </ListGroup>
        {isAdmin ? (
          <ListGroup title={t('prefs.admin')}>
            <ListRow testID="open-manage-proposals" icon="edit" title={t('prefs.adminProposals')} value={count(proposals)} onPress={() => navigation.navigate('ManageProposals')} />
            <ListRow testID="open-reports" icon="flag" title={t('prefs.adminReports')} value={count(reports)} onPress={() => navigation.navigate('Reports')} />
          </ListGroup>
        ) : null}
        <ListGroup title={t('prefs.info')}>
          <ListRow testID="open-help" icon="help" title={t('prefs.help')} onPress={() => navigation.navigate('Help')} />
          <ListRow testID="suggest-change" icon="chat" title={t('prefs.suggest')} right="external" onPress={() => writeMail(t('prefs.suggestSubject'))} />
          <ListRow testID="open-about" icon="info" title={t('prefs.about')} onPress={() => navigation.navigate('About')} />
          <ListRow testID="open-terms" icon="shield" title={t('prefs.terms')} onPress={() => navigation.navigate('Terms')} />
        </ListGroup>
        <Card>
          <Rows>
            {firebaseUser ? <ListRow testID="download-data" icon="download" title={t('prefs.downloadData')} subtitle={t(isDownloading ? 'ds.loading' : 'prefs.downloadDataText')} right={null} onPress={() => download(firebaseUser.uid)} /> : null}
            <ListRow testID="sign-out" icon="logout" title={t('prefs.signOut')} right={null} onPress={() => logout().catch(() => show(t('ds.submitFailed'), undefined, 'warning'))} />
            {canDelete ? <ListRow testID="open-delete-account" icon="trash" tone="danger" title={t('prefs.deleteAccount')} onPress={() => navigation.navigate('DeleteAccount')} /> : null}
          </Rows>
        </Card>
      </Body>
    </Screen>
  );
}

const styles = StyleSheet.create({ body: { paddingTop: spacing.s12, paddingBottom: 28 } });
