import React, { createContext, useContext, useEffect, useState } from 'react';
import { Keyboard, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View, type ScrollViewProps, type StyleProp, type ViewStyle } from 'react-native';
import { useIsFocused, useNavigation, usePreventRemove } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useTranslation } from '../../hooks/useTranslation';
import { layout, spacing } from '../tokens';
import { themed, useThemed } from '../theme';
import { Column, SubmitProvider, Text, useSubmit, useSubmitController, type IconName } from '../primitives';
import { IconButton } from './IconButton';
import { Note } from './Feedback';
import { KeyboardContext, RevealProvider, useRevealing } from './reveal';
import { Accordion } from './Fold';
import { usePullToReload, type Reload } from './PullToReload';

/** Si el teclat és obert. iOS avisa abans que surti i Android, després. */
function useKeyboardOpen() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const ios = Platform.OS === 'ios';
    const shown = Keyboard.addListener(ios ? 'keyboardWillShow' : 'keyboardDidShow', () => setOpen(true));
    const hidden = Keyboard.addListener(ios ? 'keyboardWillHide' : 'keyboardDidHide', () => setOpen(false));
    return () => {
      shown.remove();
      hidden.remove();
    };
  }, []);
  return open;
}

/** Cert quan una franja de l'app ja ocupa el lloc de la barra de l'hora. */
export const BelowBannerContext = createContext(false);

/**
 * Els marges que demana el mòbil. Amb la barra de botons d'Android, res del que es toca hi queda enganxat;
 * amb gestos o a l'iPhone no se suma cap marge de més, i els botons no queden enlaire.
 */
export function useScreenInsets() {
  const insets = useSafeAreaInsets();
  const typing = useContext(KeyboardContext);
  const belowBanner = useContext(BelowBannerContext);
  const above = (extra: number, least: number) => (insets.bottom >= layout.buttonBar ? insets.bottom + extra : Math.max(insets.bottom, least));
  const tabBarBottom = above(spacing.s8, layout.tabBarBottom);
  const systemBar = !typing && insets.bottom >= layout.buttonBar ? insets.bottom : 0;
  return {
    top: belowBanner ? layout.topInsetBelowBanner : Math.max(insets.top + spacing.s4, layout.topInset),
    // El teclat ja tapa la barra del sistema: no cal deixar-li lloc
    bottom: typing ? spacing.s12 : above(spacing.s12, layout.bottomInset),
    tabBarBottom,
    /**
     * Marge de fora del que es desplaça. La barra de botons d'Android és mig transparent i el text s'hi
     * veuria passar per darrere: s'atura just a sobre. Amb gestos és 0 i arriba fins a baix.
     */
    systemBar,
    /** Lloc de més al final del que es desplaça, a més de `systemBar`, perquè no en quedi tapat l'últim tros. */
    scrollEnd: insets.bottom - systemBar,
    tabScrollEnd: tabBarBottom - layout.tabBarBottom - systemBar,
  };
}

/** Hora i icones del sistema en blanc, per a les pantalles que comencen fosques. Només mentre es veuen. */
export function LightStatusBar() {
  return useIsFocused() ? <StatusBar style="light" /> : null;
}

/**
 * Arrel de cada pantalla. Mentre una acció espera el servidor no es pot sortir:
 * ni amb el botó, ni amb el gest d'iOS, ni amb el botó d'enrere d'Android.
 * Amb el teclat obert, el contingut s'encongeix perquè no tapi el que s'escriu.
 */
export function Screen({ children, style, testID }: { children: React.ReactNode; style?: StyleProp<ViewStyle>; testID?: string }) {
  const styles = useThemed(sheet);
  const submit = useSubmitController();
  const keyboardOpen = useKeyboardOpen();
  usePreventRemove(submit.busyId !== null, () => undefined);
  return (
    <SubmitProvider value={submit}>
      <KeyboardContext.Provider value={keyboardOpen}>
        {/* Android tampoc no aparta la finestra: amb l'app de vora a vora, el teclat s'hi posa al damunt */}
        <KeyboardAvoidingView behavior="padding" style={[styles.screen, style]} testID={testID}>
          {/* Una capa absoluta ignora el marge del pare: l'ha de tenir un nivell més amunt */}
          <View style={styles.flex}>{children}</View>
        </KeyboardAvoidingView>
      </KeyboardContext.Provider>
    </SubmitProvider>
  );
}

/** Torna enrere o, si s'ha entrat per un enllaç directe, a l'inici. */
export function useGoBack() {
  const navigation = useNavigation<any>();
  return () => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('Tabs'));
}

interface HeaderProps {
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
  onBack?: () => void;
  backIcon?: Extract<IconName, 'arrowLeft' | 'close'>;
  backLabel?: string;
}

export function Header({ title, subtitle, right, onBack, backIcon = 'arrowLeft', backLabel }: HeaderProps) {
  const styles = useThemed(sheet);
  const { t } = useTranslation();
  const { top } = useScreenInsets();
  const goBack = useGoBack();
  return (
    <View style={[styles.header, { paddingTop: top + spacing.s2 }]}>
      <IconButton testID="header-back" icon={backIcon} label={backLabel ?? t('ds.back')} look="raised" onPress={onBack ?? goBack} />
      <Column flex={1}>
        <Text variant="card" align="center" numberOfLines={1}>{title}</Text>
        {subtitle ? <Text variant="caption" tone="soft" align="center" numberOfLines={1}>{subtitle}</Text> : null}
      </Column>
      {right ?? <View style={styles.headerSide} />}
    </View>
  );
}

/** Capçalera gran de les pestanyes. */
export function LargeHeader({ title, right }: { title: string; right?: React.ReactNode }) {
  const styles = useThemed(sheet);
  const { top } = useScreenInsets();
  const belowBanner = useContext(BelowBannerContext);
  return (
    <View style={[styles.largeHeader, belowBanner ? styles.lowHeader : null, { paddingTop: top }]}>
      <Text variant="display" style={styles.flex}>{title}</Text>
      {right}
    </View>
  );
}

interface BodyProps extends Omit<ScrollViewProps, 'contentContainerStyle' | 'onScroll' | 'ref'> {
  gap?: number;
  padding?: StyleProp<ViewStyle>;
  /** Deixa lloc per a la barra de pestanyes flotant. */
  tabBar?: boolean;
  /** Hi ha un `Footer` a sota, que ja deixa lloc per a la barra del sistema. */
  aboveFooter?: boolean;
  /** Què es fa en estirar avall. Sense, no s'hi pot estirar. */
  reload?: Reload;
}

export function Body({ children, gap = spacing.s24, padding, tabBar, aboveFooter, reload, ...rest }: BodyProps) {
  const styles = useThemed(sheet);
  const { systemBar, scrollEnd, tabScrollEnd } = useScreenInsets();
  const end = aboveFooter ? 0 : tabBar ? tabScrollEnd : scrollEnd;
  const inner = StyleSheet.flatten([styles.body, styles.column, { gap }, padding, tabBar ? { paddingBottom: layout.tabBarSpace + spacing.s12 } : null] as StyleProp<ViewStyle>) as ViewStyle;
  const refreshControl = usePullToReload(reload);
  const { scroll, reveal, track } = useRevealing(end);
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      refreshControl={refreshControl}
      {...rest}
      ref={scroll}
      onScroll={track}
      scrollEventThrottle={32}
      style={[styles.flex, aboveFooter ? null : { marginBottom: systemBar }]}
      // Va a dins, com a `padding`: Android no compta els marges quan calcula fins on es pot desplaçar
      contentContainerStyle={[inner, { paddingBottom: Number(inner.paddingBottom) + end }]}
    >
      <RevealProvider value={reveal}><Accordion>{children}</Accordion></RevealProvider>
    </ScrollView>
  );
}

/** Accions fixes a baix, a prop del polze. */
export function Footer({ children, note, vertical }: { children: React.ReactNode; note?: string; vertical?: boolean }) {
  const styles = useThemed(sheet);
  const { bottom } = useScreenInsets();
  return (
    <View style={[styles.footer, styles.column, { paddingBottom: bottom }]}>
      {note ? <Text variant="small" tone="soft" align="center">{note}</Text> : null}
      <View style={vertical ? styles.footerColumn : styles.footerRow}>{children}</View>
    </View>
  );
}

/** Error de l'últim enviament. Es posa al cos, a prop del que s'estava fent. */
export function SubmitError() {
  const { t } = useTranslation();
  const { error } = useSubmit();
  if (!error) return null;
  return <Note kind="error" text={error.text ?? t(error.timeout ? 'ds.submitTimeout' : 'ds.submitFailed')} />;
}

const sheet = themed((colors) => StyleSheet.create({
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.background },
  column: { width: '100%', maxWidth: layout.maxContentWidth, alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.s8, paddingHorizontal: layout.gutter, paddingBottom: spacing.s10 },
  headerSide: { width: layout.touch },
  largeHeader: {
    flexDirection: 'row', alignItems: 'center', gap: spacing.s8, minHeight: 110, paddingHorizontal: layout.gutter, paddingBottom: spacing.s10,
    width: '100%', maxWidth: layout.maxContentWidth, alignSelf: 'center',
  },
  lowHeader: { minHeight: 0 },
  body: { flexGrow: 1, paddingHorizontal: layout.gutter, paddingTop: spacing.s8, paddingBottom: spacing.s28 },
  footer: { paddingHorizontal: layout.gutter, paddingTop: spacing.s12, gap: spacing.s10 },
  footerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.s10 },
  footerColumn: { gap: spacing.s8 },
}));
