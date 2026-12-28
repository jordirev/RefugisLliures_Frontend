import React, { useId, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import { Avatar, IconButton, LightStatusBar, Menu, Note, Press, Screen, SubmitError, canBlur, duration, easeOut, spacing, themed, useGoBack, useSendOrWarn, useSnackbar, useSubmitOwner, useThemed, type MenuItem } from '../../../design-system';
import { useAuth } from '../../../contexts/AuthContext';
import { getFailureReasonKey, getUploadErrorKey, UPLOAD_TIMEOUT_MS, useMediaUpload } from '../../../hooks/useMediaUpload';
import { useTranslation } from '../../../hooks/useTranslation';
import type { PreparedMediaFile } from '../../../repositories';
import { submitErrorText } from '../../../utils/apiErrorMessage';
import { useMyPhoto } from '../useMyPhoto';

function EditablePhoto() {
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  const goBack = useGoBack();
  const reduced = useReducedMotion();
  const { width, height } = useWindowDimensions();
  const { message, show, hide } = useSnackbar();
  const { firebaseUser, backendUser: user, refreshUserData } = useAuth();
  const { photo, removePhoto, keepPhoto } = useMyPhoto();
  const { pick, upload, isPreparing } = useMediaUpload();
  const { run, isBusy } = useSubmitOwner(useId());
  const sendOrWarn = useSendOrWarn();
  const [menuOpen, setMenuOpen] = useState(false);
  const [sending, setSending] = useState<PreparedMediaFile | null>(null);
  const [rejection, setRejection] = useState<string | null>(null);
  const name = user?.username ?? '';
  const size = Math.min(width * 0.76, height * 0.45, 340);
  const top = height * 0.38 - size / 2;

  const toggle = () => {
    setRejection(null);
    if (message && !message.undo) hide();
    setMenuOpen(!menuOpen);
  };
  const send = async (file: PreparedMediaFile) => {
    keepPhoto();
    setSending(file);
    try {
      const { failed } = await upload({ target: 'avatar', uid: firebaseUser!.uid, files: [file] });
      if (failed.length) throw Object.assign(new Error('upload'), { text: t(getFailureReasonKey(failed[0].reason)) });
      await refreshUserData();
    } finally {
      setSending(null);
    }
    show(t('editProfilePage.photoSaved'));
  };
  const choose = async () => {
    setMenuOpen(false);
    const result = await pick({ avatar: true });
    if (result.status !== 'picked') return;
    const [file] = result.files;
    if (file) run('photo', () => sendOrWarn(() => send(file)), { timeoutMs: UPLOAD_TIMEOUT_MS, errorText: (error) => error?.text ?? submitErrorText(error, t) });
    else setRejection(t(getUploadErrorKey(result.rejected[0]?.code)));
  };
  const items: MenuItem[] = [{ testID: 'avatar-choose', icon: 'camera', label: t(photo ? 'editProfilePage.choose' : 'editProfilePage.chooseFirst'), onPress: choose }];
  if (photo) items.push({ testID: 'avatar-remove', icon: 'trash', tone: 'danger', label: t('editProfilePage.removePhoto'), onPress: () => { setMenuOpen(false); removePhoto(); } });

  return (
    <>
      <Press testID="photo-close" feedback="none" accessibilityLabel={t('photo.viewer.close')} onPress={menuOpen ? toggle : goBack} style={[styles.cover, canBlur() ? null : styles.veil]} />
      <View pointerEvents="box-none" style={[styles.area, { paddingTop: top }]}>
        <Animated.View style={reduced ? null : motion.grow}>
          <Press testID="photo-large" feedback="none" accessibilityRole="image" accessibilityLabel={t('profilePage.photoOf', { name })} onPress={toggle} disabled={isPreparing}>
            <Avatar name={name} uri={sending?.uri ?? photo?.url} cacheKey={sending ? undefined : photo?.key} size={size} />
          </Press>
          <IconButton testID="photo-edit" icon="camera" look="solid" size={52} iconSize={24} label={t('editProfilePage.photo')} busy={isBusy || isPreparing} onPress={toggle} style={styles.edit} />
        </Animated.View>
        <View pointerEvents="box-none" style={styles.below}>
          {menuOpen ? <Menu items={items} opensDown /> : rejection ? <Note kind="warning" text={rejection} /> : <SubmitError />}
        </View>
      </View>
    </>
  );
}

export function ProfilePhotoScreen() {
  const styles = useThemed(sheet);
  const overProfile = useAppNavigation().getState().routes.at(-2)?.name === 'Tabs';
  return (
    <Screen testID="profile-photo" style={styles.screen}>
      {overProfile || !canBlur() ? <LightStatusBar /> : null}
      <EditablePhoto />
    </Screen>
  );
}

const motion = { grow: { animationName: { from: { opacity: 0, transform: [{ scale: 0.6 }] } }, animationDuration: duration.card, animationTimingFunction: easeOut } } as any;
const sheet = themed((colors) => StyleSheet.create({
  screen: { backgroundColor: 'transparent' },
  cover: StyleSheet.absoluteFill,
  veil: { backgroundColor: colors.veil },
  area: { flex: 1, alignItems: 'center' },
  edit: { position: 'absolute', right: spacing.s16, bottom: spacing.s8 },
  below: { alignItems: 'center', paddingTop: spacing.s16, paddingHorizontal: spacing.s24, width: '100%', maxWidth: 400 },
}));
