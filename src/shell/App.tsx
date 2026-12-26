import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { NavigationBar } from 'expo-navigation-bar';
import { useFonts } from 'expo-font';
import { HankenGrotesk_400Regular } from '@expo-google-fonts/hanken-grotesk/400Regular';
import { HankenGrotesk_500Medium } from '@expo-google-fonts/hanken-grotesk/500Medium';
import { HankenGrotesk_600SemiBold } from '@expo-google-fonts/hanken-grotesk/600SemiBold';
import { HankenGrotesk_700Bold } from '@expo-google-fonts/hanken-grotesk/700Bold';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClientProvider } from '@tanstack/react-query';
import i18n from '../i18n';
import { queryClient, queryKeys } from '../config/queryClient';
import { AuthProvider } from '../contexts/AuthContext';
import { AppearanceProvider } from '../contexts/AppearanceContext';
import { SnackbarProvider, themed, useScheme, useThemed } from '../design-system';
import { ExplorerProvider } from '../features/map/ExplorerContext';
import { startOutbox } from '../features/shared/outbox';
import { useReconnect } from '../features/shared/useConnectivity';
import { RootNavigator } from './navigation/RootNavigator';
import { ConnectionFrame } from './ConnectionFrame';
import { startSessionCleanup } from './sessionCleanup';

const COPIED_DATA = new Set(['refuges', 'experiences', 'doubts', 'refugeMedia', 'refugeVisits', 'users', 'proposals']);
const refreshCopies = () => void queryClient.invalidateQueries({ predicate: ({ queryKey }) => COPIED_DATA.has(String(queryKey[0])) });

export function App() {
  return <AppearanceProvider><Main /></AppearanceProvider>;
}

function Main() {
  const scheme = useScheme();
  const styles = useThemed(sheet);
  const [fontsLoaded, fontError] = useFonts({ HankenGrotesk_400Regular, HankenGrotesk_500Medium, HankenGrotesk_600SemiBold, HankenGrotesk_700Bold });
  useEffect(() => startOutbox(queryClient), []);
  useEffect(() => startSessionCleanup(), []);
  useEffect(() => {
    // Les descripcions arriben traduïdes: en canviar d'idioma s'han de tornar a demanar
    const refetch = () => { void queryClient.invalidateQueries({ queryKey: queryKeys.refuges }); };
    i18n.on('languageChanged', refetch);
    return () => i18n.off('languageChanged', refetch);
  }, []);
  // Sense connexió s'han vist les còpies: en tornar-ne a tenir, mana el servidor
  useReconnect(true, refreshCopies);
  // Si la font no es carrega, l'app s'obre amb la del sistema: el text no pot faltar mai.
  if (!fontsLoaded && !fontError) return <View style={styles.loading} />;

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <SnackbarProvider>
              <ExplorerProvider>
                <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
                {/* Amb el mòbil en fosc i l'app en clar, Android la pintava grisa */}
                <NavigationBar style={scheme === 'dark' ? 'light' : 'dark'} />
                <ConnectionFrame><RootNavigator /></ConnectionFrame>
              </ExplorerProvider>
            </SnackbarProvider>
          </AuthProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const sheet = themed((colors) => StyleSheet.create({ root: { flex: 1 }, loading: { flex: 1, backgroundColor: colors.brandDark } }));
