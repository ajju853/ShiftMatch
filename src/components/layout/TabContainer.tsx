import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform } from 'react-native';
import { PREMIUM_COLORS } from '../../constants/premium';

interface Tab {
  key: string;
  label: string;
  icon: string;
  component: React.FC<any>;
}

interface TabContainerProps {
  tabs: Tab[];
  initialTab?: string;
}

export const TabContainer: React.FC<TabContainerProps> = ({ tabs, initialTab }) => {
  const [activeTab, setActiveTab] = React.useState(initialTab || tabs[0]?.key || '');
  const [subRoute, setSubRoute] = React.useState<{ screen: string; params?: any } | null>(null);
  const [tabParams, setTabParams] = React.useState<any>(undefined);

  const navigation = {
    navigate: (screen: string, params?: any) => {
      if (tabs.some(t => t.key === screen)) {
        setSubRoute(null);
        setTabParams(params);
        setActiveTab(screen);
      } else {
        setSubRoute({ screen, params });
      }
    },
    goBack: () => setSubRoute(null),
    getParent: () => null,
    addListener: () => () => {},
    removeListener: () => {},
    isFocused: () => true,
    canGoBack: () => !!subRoute,
    getId: () => activeTab,
  };

  const route = subRoute
    ? { name: subRoute.screen, params: subRoute.params, key: subRoute.screen }
    : { name: activeTab, params: tabParams || {}, key: activeTab };

  const ActiveComponent = tabs.find(t => t.key === activeTab)?.component;

  return (
    <View style={styles.container}>
      <View style={styles.content}>
        {ActiveComponent && <ActiveComponent navigation={navigation} route={route} />}
      </View>
      <View style={styles.tabBarOuter}>
        <View style={styles.tabBarInner}>
          {tabs.map(tab => {
            const focused = activeTab === tab.key && !subRoute;
            return (
              <TouchableOpacity
                key={tab.key}
                style={styles.tabItem}
                activeOpacity={0.7}
                onPress={() => { setSubRoute(null); setTabParams(undefined); setActiveTab(tab.key); }}
              >
                <Text style={[styles.tabIcon, focused && styles.tabIconFocused]}>{tab.icon}</Text>
                <Text style={[styles.tabLabel, focused && styles.tabLabelFocused]}>{tab.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: PREMIUM_COLORS.background },
  content: { flex: 1 },
  tabBarOuter: {
    borderTopLeftRadius: 20, borderTopRightRadius: 20, overflow: 'hidden',
  },
  tabBarInner: {
    flexDirection: 'row', paddingBottom: Platform.OS === 'web' ? 20 : 20, paddingTop: 8,
    borderTopWidth: 1, borderTopColor: 'rgba(0,0,0,0.05)',
    backgroundColor: '#FFFFFF',
  },
  tabItem: { flex: 1, alignItems: 'center', gap: 2 },
  tabIcon: { fontSize: 20, color: PREMIUM_COLORS.textTertiary, opacity: 0.7 },
  tabIconFocused: { color: PREMIUM_COLORS.primary, opacity: 1 },
  tabLabel: { fontSize: 11, fontWeight: '500', color: PREMIUM_COLORS.textTertiary },
  tabLabelFocused: { fontWeight: '600', color: PREMIUM_COLORS.primary },
});
