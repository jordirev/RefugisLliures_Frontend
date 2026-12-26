import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaInsetsContext, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../contexts/AuthContext';
import { BelowBannerContext, Icon, Row, Text, spacing, themed, useThemed } from '../design-system';
import { useIsOffline, useReconnect } from '../features/shared/useConnectivity';
import { useServerState } from '../features/shared/useServerState';
import { useTranslation } from '../hooks/useTranslation';
import { serverRepository } from '../repositories';
import { serverStatus } from '../services/serverStatus';

const COPIED_DATA = new Set(['refuges', 'experiences', 'doubts', 'refugeMedia', 'refugeVisits', 'users', 'proposals']);

/** Mentrestant s'han vist les còpies del telèfon i alguna cosa pot haver fallat: en tornar la connexió o el servidor, es demana de nou. */
function useRecovery() {
  const state = useServerState();
  const client = useQueryClient();
  const { firebaseUser, refreshUserData } = useAuth();
  const before = useRef(state);
  const refreshCopies = useCallback(() => void client.invalidateQueries({ predicate: ({ queryKey }) => COPIED_DATA.has(String(queryKey[0])) }), [client]);
  useReconnect(true, refreshCopies);
  useEffect(() => {
    const wasFailing = before.current !== 'ok';
    before.current = state;
    if (!wasFailing || state !== 'ok') return;
    void client.refetchQueries({ type: 'active', predicate: (query) => query.state.status === 'error' });
    refreshCopies();
    if (firebaseUser) void refreshUserData();
  }, [client, firebaseUser, refreshCopies, refreshUserData, state]);
}

type Problem = 'offline' | 'down';

/** Què falla, i què hi pot fer qui té el mòbil. Sense connexió no es parla del servidor: no és culpa seva. */
function useProblem(): { kind: Problem; text: string } | null {
  const { t } = useTranslation();
  const { firebaseUser, isLoading, isOfflineMode } = useAuth();
  const isOffline = useIsOffline();
  const isDown = useServerState() === 'down';
  if (isOffline || isOfflineMode) {
    // Encara no se sap si hi ha sessió: no es pot dir què s'hi pot fer
    if (isLoading && !firebaseUser) return { kind: 'offline', text: t('state.offlineTitle') };
    const withoutSession = isOfflineMode ? 'state.offlineNoSession' : 'entry.offlineHint';
    const hint = firebaseUser ? 'state.offlineText' : withoutSession;
    return { kind: 'offline', text: `${t('state.offlineTitle')} ${t(hint)}` };
  }
  if (!isDown) return null;
  return { kind: 'down', text: firebaseUser ? `${t('state.serverDown')} ${t('state.serverDownText')}` : t('state.serverDown') };
}

/** Tota l'app, amb una franja a dalt de cada pantalla mentre no hi ha connexió o el servidor no respon. */
export function ConnectionFrame({ children }: Readonly<{ children: React.ReactNode }>) {
  const styles = useThemed(sheet);
  const insets = useSafeAreaInsets();
  const problem = useProblem();
  const hasBanner = !!problem;
  useEffect(() => serverStatus.start(serverRepository.isUp), []);
  useReconnect(true, serverStatus.suspect);
  useRecovery();
  // La franja ja ocupa el lloc de la barra d'estat: les pantalles no l'han de tornar a deixar
  const inner = useMemo(() => (hasBanner ? { ...insets, top: 0 } : insets), [insets, hasBanner]);
  return (
    <View style={styles.frame}>
      {problem ? (
        <View testID={`banner-${problem.kind}`} accessibilityRole="alert" accessibilityLiveRegion="polite" style={[styles.banner, styles[problem.kind], { paddingTop: insets.top + spacing.s8 }]}>
          <StatusBar style="light" />
          <Row gap={spacing.s8} style={styles.row}>
            <Icon name={problem.kind === 'offline' ? 'wifiOff' : 'warning'} size={18} color={styles.icon.color} />
            <Text variant="small" weight="semibold" tone="onBrand" style={styles.text}>{problem.text}</Text>
          </Row>
        </View>
      ) : null}
      <SafeAreaInsetsContext.Provider value={inner}>
        <BelowBannerContext.Provider value={hasBanner}><View style={styles.frame}>{children}</View></BelowBannerContext.Provider>
      </SafeAreaInsetsContext.Provider>
    </View>
  );
}

const sheet = themed((colors) => StyleSheet.create({
  frame: { flex: 1 },
  offline: { backgroundColor: colors.warningFill },
  down: { backgroundColor: colors.dangerFill },
  banner: { paddingBottom: spacing.s8, paddingHorizontal: spacing.s16 },
  row: { justifyContent: 'center' },
  icon: { color: colors.textOnBrand },
  text: { flexShrink: 1 },
}));
