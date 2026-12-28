import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import { Avatar, Body, Button, Column, Field, Footer, Header, Icon, Press, Screen, SubmitButton, SubmitError, Text, spacing, useSnackbar, themed, useColors, useThemed } from '../../../design-system';
import { useAuth } from '../../../contexts/AuthContext';
import { useTranslation } from '../../../hooks/useTranslation';
import { submitErrorText } from '../../../utils/apiErrorMessage';
import { useUnsavedChanges } from '../../shared/useUnsavedChanges';
import { usernameError } from '../../shared/validation';
import { useMyPhoto } from '../useMyPhoto';

export function EditProfileScreen() {
  const colors = useColors();
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  const navigation = useAppNavigation();
  const { show } = useSnackbar();
  const { backendUser, updateUsername, refreshUserData } = useAuth();
  const { photo } = useMyPhoto();
  const saved = backendUser?.username ?? '';
  const [name, setName] = useState(saved);
  const [nameError, setNameError] = useState<string | null>(null);
  const changed = name.trim() !== saved;
  const { asking, stay, leave, save } = useUnsavedChanges(changed, t('editProfilePage.unsaved'));

  const validate = () => {
    const error = usernameError(name, t);
    setNameError(error);
    return !error;
  };
  const submit = () => save(async () => {
    if (changed) await updateUsername(name.trim());
    await refreshUserData();
  });

  return (
    <Screen testID="edit-profile">
      <Header title={t('editProfilePage.title')} />
      <Body aboveFooter padding={styles.body}>
        <Column gap={spacing.s12} align="center" style={styles.photo}>
          <Press testID="avatar-button" accessibilityLabel={t('editProfilePage.photo')} onPress={() => navigation.navigate('ProfilePhoto')}>
            <Avatar name={name} uri={photo?.url} cacheKey={photo?.key} size={132} />
            <View style={styles.camera}><Icon name="camera" size={19} color={colors.textOnBrand} /></View>
          </Press>
          <Text variant="small" tone="soft">{t('editProfilePage.photoHint')}</Text>
        </Column>
        <Field testID="edit-username" label={t('editProfilePage.name')} value={name} onChangeText={(text) => { setName(text); stay(); }} error={nameError} hint={t('editProfilePage.nameHint')} autoComplete="username-new" autoCorrect={false} />
        <SubmitError />
      </Body>
      <Footer vertical>
        {asking ? (
          <>
            <Text weight="medium" align="center">{t('editProfilePage.unsaved')}</Text>
            <Button testID="leave-unsaved" kind="neutral" label={t('editProfilePage.leave')} onPress={leave} />
          </>
        ) : null}
        <SubmitButton testID="save-profile" label={t('editProfilePage.save')} validate={validate} action={submit} errorText={(error) => submitErrorText(error, t)} onDone={() => { show(t('editProfilePage.saved')); navigation.goBack(); }} />
      </Footer>
    </Screen>
  );
}

const sheet = themed((colors) => StyleSheet.create({
  body: { paddingTop: spacing.s12 },
  photo: { paddingTop: spacing.s14, paddingBottom: spacing.s10 },
  camera: { position: 'absolute', right: 2, bottom: 2, width: 40, height: 40, borderRadius: 20, borderWidth: 3, borderColor: colors.background, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
}));
