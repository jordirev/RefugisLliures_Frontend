import React, { useEffect, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../contexts/AuthContext';
import { BelowBannerContext, Icon, Row, Text, spacing, themed, useThemed } from '../design-system';
import { useIsOffline } from '../features/shared/useConnectivity';
import { useServerState } from '../features/shared/useServerState';
import { useTranslation } from '../hooks/useTranslation';
import { serverRepository } from '../repositories';
import { serverStatus } from '../services/serverStatus';

/** Quan el servidor torna, es demana de nou el que havia fallat. */
function useRecovery() {
  const state = useServerState();
  const client = useQueryClient();
  const { firebaseUser, backendUser, refreshUserData } = useAuth();
  const before = useRef(state);
  useEffect(() => {
    const wasFailing = before.current !== 'ok';
    before.current = state;
    if (!wasFailing || state !== 'ok') return;
    void client.refetchQueries({ type: 'active', predicate: (query) => query.state.status === 'error' });
    if (firebaseUser && !backendUser) void refreshUserData();
  }, [backendUser, client, firebaseUser, refreshUserData, state]);
}

/** Tota l'app, amb una franja a dalt de cada pantalla mentre el servidor no respon. Sense connexió no surt: no és culpa seva. */
export function ServerFrame({ children }: { children: React.ReactNode }) {
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const offline = useIsOffline();
  const isDown = useServerState() === 'down' && !offline;
  useEffect(() => serverStatus.start(serverRepository.isUp), []);
  useRecovery();
  // La franja ja ocupa el lloc de la barra d'estat: les pantalles no l'han de tornar a deixar
  const inner = useMemo(() => (isDown ? { ...insets, top: 0 } : insets), [insets, isDown]);
  return (
    <View style={styles.frame}>
      {isDown ? (
        <View testID="server-down" accessibilityRole="alert" accessibilityLiveRegion="polite" style={[styles.banner, { paddingTop: insets.top + spacing.s8 }]}>
          <StatusBar style="light" />
          <Row gap={spacing.s8} style={styles.row}>
            <Icon name="warning" size={18} color={styles.icon.color} />
            <Text variant="small" weight="semibold" tone="onBrand" style={styles.text}>{t('state.serverDown')}</Text>
          </Row>
        </View>
      ) : null}
      <SafeAreaInsetsContext.Provider value={inner}>
        <BelowBannerContext.Provider value={isDown}><View style={styles.frame}>{children}</View></BelowBannerContext.Provider>
      </SafeAreaInsetsContext.Provider>
    </View>
  );
}

const sheet = themed((colors) => StyleSheet.create({
  frame: { flex: 1 },
  banner: { backgroundColor: colors.dangerFill, paddingBottom: spacing.s8, paddingHorizontal: spacing.s16 },
  row: { justifyContent: 'center' },
  icon: { color: colors.textOnBrand },
  text: { flexShrink: 1 },
}));
