import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { createNavigatorFactory, TabRouter, useNavigationBuilder, type DefaultNavigatorOptions, type NavigationHelpers, type NavigationProp, type NavigatorTypeBagBase, type ParamListBase, type TabNavigationState, type TabRouterOptions } from '@react-navigation/native';

export type TabEvents = { tabPress: { data: undefined; canPreventDefault: true } };
export interface KeptTabBarProps { state: TabNavigationState<ParamListBase>; navigation: NavigationHelpers<ParamListBase, TabEvents> }
interface TabOptions { /** Es queda pintada a sota de les altres, en lloc d'amagar-se. */ stays?: boolean }
type Props = DefaultNavigatorOptions<ParamListBase, string | undefined, TabNavigationState<ParamListBase>, TabOptions, TabEvents, NavigationProp<ParamListBase>> & TabRouterOptions & { tabBar: (props: KeptTabBarProps) => React.ReactNode };

/**
 * Pestanyes que no se separen mai de la finestra. El navegador de pestanyes habitual desenganxa la que
 * no es veu, i en tornar-hi el mapa (un WebView) es tornava a pintar i a demanar-ho tot.
 */
function KeptTabs({ tabBar, ...rest }: Props) {
  const { state, descriptors, navigation, NavigationContent } = useNavigationBuilder(TabRouter, rest);
  const current = state.routes[state.index].key;
  const [opened, setOpened] = useState([current]);
  if (!opened.includes(current)) setOpened([...opened, current]);
  return (
    <NavigationContent>
      {/* `collapsable`: si Android aplana aquesta vista, la pestanya activa (`zIndex: 1`) tapa la barra */}
      <View collapsable={false} style={styles.fill} testID="tab-scenes">
        {state.routes.filter(({ key }) => key === current || opened.includes(key)).map(({ key }) => {
          const active = key === current;
          return (
            <View key={key} collapsable={false} style={[styles.scene, active ? styles.active : descriptors[key].options.stays ? null : styles.hidden]} pointerEvents={active ? 'auto' : 'none'} accessibilityElementsHidden={!active} importantForAccessibility={active ? 'auto' : 'no-hide-descendants'}>
              {descriptors[key].render()}
            </View>
          );
        })}
      </View>
      {tabBar({ state, navigation })}
    </NavigationContent>
  );
}

interface Bag<ParamList extends ParamListBase> extends NavigatorTypeBagBase {
  ParamList: ParamList;
  NavigatorID: string | undefined;
  State: TabNavigationState<ParamList>;
  ScreenOptions: TabOptions;
  EventMap: TabEvents;
  NavigationList: { [Name in keyof ParamList]: NavigationProp<ParamList, Name> };
  Navigator: typeof KeptTabs;
}
export const createKeptTabs = <ParamList extends ParamListBase>() => createNavigatorFactory(KeptTabs)() as unknown as import('@react-navigation/native').TypedNavigator<Bag<ParamList>, undefined>;

const styles = StyleSheet.create({
  fill: { flex: 1, zIndex: 0 },
  scene: { ...StyleSheet.absoluteFill, zIndex: 0 },
  active: { zIndex: 1 },
  hidden: { opacity: 0 },
});
