import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { DefaultTheme, NavigationContainer, useNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuth } from '../../contexts/AuthContext';
import { BlurredBehind, FloatingSpaceContext, Logo, SnackbarHost, layout, spacing, useScreenInsets, useSnackbar, themed, useThemed } from '../../design-system';
import { AgeGateScreen, LoginScreen, ResetPasswordScreen, SignUpScreen, TermsScreen, VerifyEmailScreen } from '../../features/entry';
import { FiltersScreen, MapLayersScreen, OfflineZonesScreen, SearchScreen } from '../../features/map';
import { EmergencyScreen, ExperienceFormScreen, PhotoViewerScreen, RefugeScreen, RefugeVisitsScreen, UploadPhotosScreen, VisitReportScreen } from '../../features/refuge';
import { RenovationFormScreen, RenovationResultScreen, RenovationScreen } from '../../features/renovations';
import { AboutScreen, AppearanceScreen, ChangeEmailScreen, ChangePasswordScreen, DeleteAccountScreen, EditProfileScreen, HelpScreen, LanguageScreen, MyDataScreen, NoticesScreen, NotificationsScreen, ProfilePhotoScreen, SettingsScreen, UnsentScreen } from '../../features/profile';
import { DeleteRefugeScreen, EditRefugeScreen, ManageProposalsScreen, MyProposalsScreen, ProposalPointScreen, ProposalScreen, RefugeFormScreen, RefugePointScreen, RejectProposalScreen } from '../../features/proposals';
import { ReportScreen, ReportsScreen, ReviewReportScreen, ReviewTextScreen } from '../../features/moderation';
import { usePushRegistration } from '../../hooks/usePush';
import { useTranslation } from '../../hooks/useTranslation';
import { onOutboxFlushed } from '../../features/shared/outbox';
import { useReconnect } from '../../features/shared/useConnectivity';
import { UploadCard } from '../../features/shared/UploadCard';
import { useUploadCard } from '../../features/shared/useUploadCard';
import { keyUnderPhoto } from './keyUnderPhoto';
import { linking } from './linking';
import { TabsNavigator } from './TabsNavigator';
import type { RootStackParamList } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();
/** On es passeja. Als formularis, a l'emergència i a la mateixa cua faria nosa. */
const WITH_UPLOADS: readonly (keyof RootStackParamList | undefined)[] = ['Tabs', 'Refuge', 'MyProposals'];
const themeOf = themed((colors) => ({ ...DefaultTheme, colors: { ...DefaultTheme.colors, background: colors.background, primary: colors.accent } }));

function Splash() {
  const styles = useThemed(sheet);
  return <View style={styles.splash}><Logo width={150} /></View>;
}

function useOutboxNews(refresh: () => Promise<unknown>) {
  const { t } = useTranslation();
  const { show } = useSnackbar();
  const latest = useRef(refresh);
  useEffect(() => { latest.current = refresh; });
  useEffect(() => onOutboxFlushed(({ sent, failed }) => {
    if (sent) void latest.current();
    if (failed) show(t('unsent.notice', { count: failed }), undefined, 'warning');
  }), [show, t]);
}

function useSessionStage() {
  const { isLoading, isAuthenticated, isOfflineMode, backendUser, exitOfflineMode, refreshUserData } = useAuth();
  useReconnect(isOfflineMode, exitOfflineMode);
  useReconnect(isAuthenticated, refreshUserData);
  useOutboxNews(refreshUserData);
  usePushRegistration(isAuthenticated ? backendUser?.uid : undefined);
  if (isLoading) return 'loading';
  if (isOfflineMode) return 'app';
  if (!isAuthenticated) return 'entry';
  return backendUser?.age_confirmed === false ? 'age' : 'app';
}

export function RootNavigator() {
  const theme = useThemed(themeOf);
  const styles = useThemed(sheet);
  const stage = useSessionStage();
  const navigation = useNavigationContainerRef<RootStackParamList>();
  const [screen, setScreen] = useState<keyof RootStackParamList | undefined>('Tabs');
  const upload = useUploadCard();
  const { bottom, tabBarBottom } = useScreenInsets();
  const [underPhoto, setUnderPhoto] = useState<string>();
  const track = () => {
    const routes = navigation.getRootState()?.routes ?? [];
    setScreen(routes.at(-1)?.name as keyof RootStackParamList | undefined);
    setUnderPhoto(keyUnderPhoto(routes));
  };
  const onTabs = screen === 'Tabs';
  const above = onTabs ? tabBarBottom + layout.tabBarHeight + spacing.s12 : bottom + layout.buttonHeight + spacing.s12;
  const shown = stage === 'app' && WITH_UPLOADS.includes(screen) ? upload : null;
  const floating = shown ? layout.uploadCardHeight + spacing.s12 : 0;

  if (stage === 'loading') return <Splash />;
  return (
    <NavigationContainer ref={navigation} linking={linking} theme={theme} onReady={track} onStateChange={track} documentTitle={{ formatter: () => 'Refugis Lliures' }}>
      <FloatingSpaceContext.Provider value={onTabs ? floating : 0}>
        <Stack.Navigator
          id={undefined}
          screenOptions={{ headerShown: false, contentStyle: styles.content }}
          screenLayout={({ children, route }) => <BlurredBehind active={route.key === underPhoto}>{children}</BlurredBehind>}
        >
          {stage === 'entry' ? (
            <Stack.Group navigationKey="entry">
              <Stack.Screen name="Login" component={LoginScreen} />
              <Stack.Screen name="SignUp" component={SignUpScreen} />
              <Stack.Screen name="VerifyEmail" component={VerifyEmailScreen} />
              <Stack.Screen name="ResetPassword" component={ResetPasswordScreen} />
            </Stack.Group>
          ) : null}
          {stage === 'age' ? (
            <Stack.Group navigationKey="age">
              <Stack.Screen name="AgeGate" component={AgeGateScreen} />
              <Stack.Screen name="DeleteAccount" component={DeleteAccountScreen} />
            </Stack.Group>
          ) : null}
          {stage === 'app' ? (
            <Stack.Group navigationKey="app">
              <Stack.Screen name="Tabs" component={TabsNavigator} />
              <Stack.Screen name="Search" component={SearchScreen} options={{ animation: 'fade' }} />
              <Stack.Screen name="Filters" component={FiltersScreen} />
              <Stack.Screen name="MapLayers" component={MapLayersScreen} />
              <Stack.Screen name="OfflineZones" component={OfflineZonesScreen} />
              <Stack.Screen name="Refuge" component={RefugeScreen} />
              <Stack.Screen name="RefugeVisits" component={RefugeVisitsScreen} />
              <Stack.Screen name="ExperienceForm" component={ExperienceFormScreen} />
              <Stack.Screen name="VisitReport" component={VisitReportScreen} />
              <Stack.Screen name="UploadPhotos" component={UploadPhotosScreen} />
              <Stack.Screen name="PhotoViewer" component={PhotoViewerScreen} options={{ animation: 'fade', contentStyle: styles.dark }} />
              <Stack.Screen name="Report" component={ReportScreen} />
              <Stack.Screen name="Emergency" component={EmergencyScreen} />
              <Stack.Screen name="Renovation" component={RenovationScreen} />
              <Stack.Screen name="RenovationResult" component={RenovationResultScreen} />
              <Stack.Screen name="RenovationForm" component={RenovationFormScreen} />
              <Stack.Screen name="Notices" component={NoticesScreen} />
              <Stack.Screen name="Unsent" component={UnsentScreen} />
              <Stack.Screen name="Settings" component={SettingsScreen} />
              <Stack.Screen name="EditProfile" component={EditProfileScreen} />
              <Stack.Screen name="ProfilePhoto" component={ProfilePhotoScreen} options={{ presentation: 'transparentModal', animation: 'fade', contentStyle: styles.clear }} />
              <Stack.Screen name="Language" component={LanguageScreen} />
              <Stack.Screen name="Appearance" component={AppearanceScreen} />
              <Stack.Screen name="Notifications" component={NotificationsScreen} />
              <Stack.Screen name="ChangeEmail" component={ChangeEmailScreen} />
              <Stack.Screen name="ChangePassword" component={ChangePasswordScreen} />
              <Stack.Screen name="DeleteAccount" component={DeleteAccountScreen} />
              <Stack.Screen name="MyData" component={MyDataScreen} />
              <Stack.Screen name="Help" component={HelpScreen} />
              <Stack.Screen name="About" component={AboutScreen} />
              <Stack.Screen name="MyProposals" component={MyProposalsScreen} />
              <Stack.Screen name="ManageProposals" component={ManageProposalsScreen} />
              <Stack.Screen name="Proposal" component={ProposalScreen} />
              <Stack.Screen name="RejectProposal" component={RejectProposalScreen} />
              <Stack.Screen name="RefugeForm" component={RefugeFormScreen} />
              <Stack.Screen name="EditRefuge" component={EditRefugeScreen} />
              <Stack.Screen name="ProposalPoint" component={ProposalPointScreen} />
              <Stack.Screen name="RefugePoint" component={RefugePointScreen} />
              <Stack.Screen name="DeleteRefuge" component={DeleteRefugeScreen} />
              <Stack.Screen name="Reports" component={ReportsScreen} />
              <Stack.Screen name="ReviewReport" component={ReviewReportScreen} />
              <Stack.Screen name="ReviewText" component={ReviewTextScreen} />
            </Stack.Group>
          ) : null}
          <Stack.Screen name="Terms" component={TermsScreen} />
        </Stack.Navigator>
      </FloatingSpaceContext.Provider>
      <View style={[styles.uploads, { bottom: above }]} pointerEvents="box-none">
        {shown ? <UploadCard state={shown} onPress={() => navigation.navigate('Unsent')} /> : null}
      </View>
      <SnackbarHost bottom={above + floating} />
    </NavigationContainer>
  );
}

const sheet = themed((colors) => StyleSheet.create({
  splash: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.brandDark },
  uploads: { position: 'absolute', left: spacing.s16, right: spacing.s16, alignItems: 'center' },
  content: { backgroundColor: colors.background },
  dark: { backgroundColor: colors.photoBackground },
  clear: { backgroundColor: 'transparent' },
}));
