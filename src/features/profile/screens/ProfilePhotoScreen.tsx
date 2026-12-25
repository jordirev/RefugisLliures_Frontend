import React, { useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { Avatar, IconButton, LightStatusBar, Row, Screen, Text, duration, easeOut, spacing, themed, useGoBack, useScreenInsets, useThemed } from '../../../design-system';
import { useAuth } from '../../../contexts/AuthContext';
import { useTranslation } from '../../../hooks/useTranslation';
import { ZoomablePhoto } from '../../shared/ZoomablePhoto';

/** La foto de perfil a pantalla completa, o les inicials en gran si no n'hi ha cap. */
export function ProfilePhotoScreen() {
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  const goBack = useGoBack();
  const reduced = useReducedMotion();
  const { width } = useWindowDimensions();
  const { top, bottom } = useScreenInsets();
  const { backendUser: user } = useAuth();
  const [height, setHeight] = useState(0);
  const photo = user?.avatar_metadata;
  const name = user?.username ?? '';
  return (
    <Screen testID="profile-photo" style={styles.screen}>
      <LightStatusBar />
      <Row style={[styles.header, { paddingTop: top }]}>
        <IconButton testID="header-back" icon="close" look="onDark" label={t('photo.viewer.close')} onPress={goBack} />
        <Text weight="semibold" tone="onBrand" align="center" numberOfLines={1} style={styles.flex}>{name}</Text>
        <View style={styles.side} />
      </Row>
      <View testID="profile-photo-area" style={[styles.area, { paddingBottom: bottom }]} onLayout={(event) => setHeight(event.nativeEvent.layout.height - bottom)}>
        <Animated.View style={reduced ? null : motion.grow}>
          {photo?.url && height > 0 ? (
            <ZoomablePhoto source={{ uri: photo.url, cacheKey: photo.key }} width={width} height={height} label={t('profilePage.photoOf', { name })} active onZoom={() => undefined} />
          ) : photo?.url ? null : <Avatar name={name} size={Math.min(width * 0.7, 320)} />}
        </Animated.View>
      </View>
    </Screen>
  );
}

const motion = { grow: { animationName: { from: { opacity: 0, transform: [{ scale: 0.6 }] } }, animationDuration: duration.card, animationTimingFunction: easeOut } } as any;
const sheet = themed((colors) => StyleSheet.create({
  flex: { flex: 1 },
  screen: { backgroundColor: colors.photoBackground },
  header: { paddingHorizontal: spacing.s16, paddingBottom: spacing.s8 },
  side: { width: 44 },
  area: { flex: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
}));
