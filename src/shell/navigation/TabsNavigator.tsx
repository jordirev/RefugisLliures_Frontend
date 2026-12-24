import React from 'react';
import { useTranslation } from '../../hooks/useTranslation';
import { TabBar, type IconName } from '../../design-system';
import { ExplorerScreen } from '../../features/map';
import { SavedScreen } from '../../features/saved';
import { RenovationsScreen } from '../../features/renovations';
import { ProfileScreen, useProfileAlerts } from '../../features/profile';
import { createKeptTabs, type KeptTabBarProps } from './createKeptTabs';
import type { TabParamList } from './types';

const Tab = createKeptTabs<TabParamList>();
const ICONS: Record<keyof TabParamList, IconName> = { Map: 'map', Saved: 'heart', Renovations: 'tools', Profile: 'user' };

function FloatingTabBar({ state, navigation }: KeptTabBarProps) {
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
    <Tab.Navigator id={undefined} tabBar={(props) => <FloatingTabBar {...props} />}>
      {/* El mapa es carrega un sol cop i es queda a sota de les altres pestanyes */}
      <Tab.Screen name="Map" component={ExplorerScreen} options={{ stays: true }} />
      <Tab.Screen name="Saved" component={SavedScreen} />
      <Tab.Screen name="Renovations" component={RenovationsScreen} />
      <Tab.Screen name="Profile" component={ProfileScreen} />
    </Tab.Navigator>
  );
}
