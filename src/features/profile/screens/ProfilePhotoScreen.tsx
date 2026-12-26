import React from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { useAppNavigation } from '../../../shell/navigation/useAppNavigation';
import { Avatar, IconButton, LightStatusBar, Press, Screen, duration, easeOut, spacing, themed, useGoBack, useThemed } from '../../../design-system';
import { useAuth } from '../../../contexts/AuthContext';
import { useTranslation } from '../../../hooks/useTranslation';

/** La foto de perfil (o les inicials) en una rodona gran, sobre la pantalla d'on ve. Tocar fora la tanca; la càmera o mantenir-la premuda, l'edita. */
export function ProfilePhotoScreen() {
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  const navigation = useAppNavigation();
  const goBack = useGoBack();
  const reduced = useReducedMotion();
  const { width, height } = useWindowDimensions();
  const { backendUser: user } = useAuth();
  const photo = user?.avatar_metadata;
  const name = user?.username ?? '';
  const size = Math.min(width * 0.76, height * 0.6, 340);
  const edit = () => navigation.replace('EditProfile', { photo: true });
  return (
    <Screen testID="profile-photo" style={styles.screen}>
      <LightStatusBar />
      <Press testID="photo-close" feedback="none" accessibilityLabel={t('photo.viewer.close')} onPress={goBack} style={styles.veil} />
      <View pointerEvents="box-none" style={styles.area}>
        <Animated.View style={reduced ? null : motion.grow}>
          <Press testID="photo-large" feedback="none" accessibilityRole="image" accessibilityLabel={t('profilePage.photoOf', { name })} onLongPress={edit}>
            <Avatar name={name} uri={photo?.url} cacheKey={photo?.key} size={size} />
          </Press>
          <IconButton testID="photo-edit" icon="camera" look="solid" size={52} iconSize={24} label={t('editProfilePage.photo')} onPress={edit} style={styles.edit} />
        </Animated.View>
      </View>
    </Screen>
  );
}

const motion = { grow: { animationName: { from: { opacity: 0, transform: [{ scale: 0.6 }] } }, animationDuration: duration.card, animationTimingFunction: easeOut } } as any;
const sheet = themed((colors) => StyleSheet.create({
  screen: { backgroundColor: 'transparent' },
  veil: { ...StyleSheet.absoluteFill, backgroundColor: colors.veil },
  area: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  edit: { position: 'absolute', right: spacing.s16, bottom: spacing.s8 },
}));
