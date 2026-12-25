import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRoute, type RouteProp } from '@react-navigation/native';
import type { RootStackParamList } from '../../../shell/navigation/types';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import { Avatar, Body, BusyIcon, Card, Column, Field, Fold, Footer, Header, ListRow, Note, Press, Rows, Screen, SubmitButton, SubmitError, Text, spacing, useSnackbar, themed, useColors, useThemed } from '../../../design-system';
import { useAuth } from '../../../contexts/AuthContext';
import { getFailureReasonKey, getUploadErrorKey, UPLOAD_TIMEOUT_MS, useMediaUpload } from '../../../hooks/useMediaUpload';
import { useTranslation } from '../../../hooks/useTranslation';
import { useDeleteAvatar } from '../../../hooks/useUsersQuery';
import type { PreparedMediaFile } from '../../../repositories';
import { getContentErrorMessage } from '../../../utils/apiErrorMessage';
import { usernameError } from '../../shared/validation';

/** Nom i foto. Res no s'envia fins que es desa, també la foto. */
export function EditProfileScreen() {
  const colors = useColors();
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  const navigation = useAppNavigation();
  const { params } = useRoute<RouteProp<RootStackParamList, 'EditProfile'>>();
  const { show } = useSnackbar();
  const { firebaseUser, backendUser, updateUsername, refreshUserData } = useAuth();
  const { pick, upload, isPreparing } = useMediaUpload();
  const { mutateAsync: deleteAvatar } = useDeleteAvatar();
  const uid = firebaseUser!.uid;
  const current = backendUser?.avatar_metadata;
  const [name, setName] = useState(backendUser?.username ?? '');
  const [nameError, setNameError] = useState<string | null>(null);
  /** `undefined`: la foto no canvia. `null`: es treu. */
  const [photo, setPhoto] = useState<PreparedMediaFile | null | undefined>(undefined);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(!!params?.photo && !!current);
  const hasPhoto = photo ? true : photo === undefined && !!current;

  const choose = async () => {
    setMenuOpen(false);
    setPhotoError(null);
    const result = await pick({ avatar: true });
    if (result.status !== 'picked') return;
    if (result.files.length) setPhoto(result.files[0]);
    else setPhotoError(t(getUploadErrorKey(result.rejected[0]?.code)));
  };
  const validate = () => {
    const error = usernameError(name, t);
    setNameError(error);
    return !error;
  };
  const save = async () => {
    if (photo) {
      const { failed } = await upload({ target: 'avatar', uid, files: [photo] });
      if (failed.length) throw Object.assign(new Error('upload'), { text: t(getFailureReasonKey(failed[0].reason)) });
    } else if (photo === null && current) await deleteAvatar(uid);
    if (name.trim() !== backendUser?.username) await updateUsername(name.trim());
    await refreshUserData();
  };

  return (
    <Screen testID="edit-profile">
      <Header title={t('editProfilePage.title')} />
      <Body aboveFooter padding={styles.body}>
        <Column gap={spacing.s12} align="center" style={styles.photo}>
          <Press testID="avatar-button" accessibilityLabel={t('editProfilePage.photo')} accessibilityState={{ expanded: menuOpen }} onPress={hasPhoto ? () => setMenuOpen(!menuOpen) : choose} disabled={isPreparing}>
            <Avatar name={name} uri={photo ? photo.uri : photo === null ? null : current?.url} cacheKey={photo === undefined ? current?.key : undefined} size={132} />
            <View style={styles.camera}><BusyIcon busy={isPreparing} name="camera" size={19} color={colors.textOnBrand} /></View>
          </Press>
          <Text variant="small" tone="soft">{t('editProfilePage.photoHint')}</Text>
        </Column>
        <Fold open={menuOpen} gap={spacing.s24}>
          <Card>
            <Rows>
              <ListRow testID="avatar-choose" icon="camera" title={t('editProfilePage.choose')} right={null} onPress={choose} />
              <ListRow testID="avatar-remove" icon="trash" tone="danger" title={t('editProfilePage.removePhoto')} right={null} onPress={() => { setPhoto(null); setMenuOpen(false); }} />
            </Rows>
          </Card>
        </Fold>
        {photoError ? <Note kind="warning" text={photoError} /> : null}
        <Field testID="edit-username" label={t('editProfilePage.name')} value={name} onChangeText={setName} error={nameError} hint={t('editProfilePage.nameHint')} autoComplete="username-new" autoCorrect={false} />
        <SubmitError />
      </Body>
      <Footer vertical note={photo ? t('experience.form.rights') : undefined}>
        <SubmitButton testID="save-profile" label={t('editProfilePage.save')} validate={validate} action={save} timeoutMs={photo ? UPLOAD_TIMEOUT_MS : undefined} errorText={(error) => error?.text ?? getContentErrorMessage(error, t, 'ds.submitFailed').message} onDone={() => { show(t('editProfilePage.saved')); navigation.goBack(); }} />
      </Footer>
    </Screen>
  );
}

const sheet = themed((colors) => StyleSheet.create({
  body: { paddingTop: spacing.s12 },
  photo: { paddingTop: spacing.s14, paddingBottom: spacing.s10 },
  camera: { position: 'absolute', right: 2, bottom: 2, width: 40, height: 40, borderRadius: 20, borderWidth: 3, borderColor: colors.background, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
}));
