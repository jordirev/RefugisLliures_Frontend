import React from 'react';
import { createBottomTabNavigator, type BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useTranslation } from '../../hooks/useTranslation';
import { TabBar, type IconName } from '../../design-system';
import { ExplorerScreen } from '../../features/map';
import { SavedScreen } from '../../features/saved';
import { RenovationsScreen } from '../../features/renovations';
import { ProfileScreen, useProfileAlerts } from '../../features/profile';
import type { TabParamList } from './types';

const Tab = createBottomTabNavigator<TabParamList>();
const ICONS: Record<keyof TabParamList, IconName> = { Map: 'map', Saved: 'heart', Renovations: 'tools', Profile: 'user' };

function FloatingTabBar({ state, navigation }: BottomTabBarProps) {
  const { t } = useTranslation();
  const { hasAlerts } = useProfileAlerts();
  return (
    <TabBar
      active={state.routes[state.index].name}
      items={state.routes.map((route) => ({
        key: route.name,
        label: t(`tabs.${route.name}`),
        icon: ICONS[route.name as keyof TabParamList],
        dot: route.name === 'Profile' && hasAlerts,
      }))}
      onPress={(name) => {
        const route = state.routes.find((item) => item.name === name)!;
        const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
        if (!event.defaultPrevented) navigation.navigate(route.name, route.params);
      }}
    />
  );
}

export function TabsNavigator() {
  return (
    <Tab.Navigator id={undefined} tabBar={(props) => <FloatingTabBar {...props} />} screenOptions={{ headerShown: false, animation: 'none' }}>
      <Tab.Screen name="Map" component={ExplorerScreen} />
      <Tab.Screen name="Saved" component={SavedScreen} />
      <Tab.Screen name="Renovations" component={RenovationsScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}
