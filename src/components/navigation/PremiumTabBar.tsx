import React, { useRef, useEffect } from 'react';
import {
  View, TouchableOpacity, StyleSheet, Animated, Text, Platform,
} from 'react-native';
import { PREMIUM_COLORS } from '../../constants/premium';
import { Haptics } from '../../utils/haptics';

const TABS = [
  { name: 'Discover', icon: '◉', label: 'Discover' },
  { name: 'Matches', icon: '♡', label: 'Matches' },
  { name: 'Chat', icon: '✉', label: 'Chat' },
  { name: 'Profile', icon: '⊙', label: 'Profile' },
];

export const PremiumTabBar: React.FC<{ state: any; descriptors: any; navigation: any }> = ({ state, descriptors, navigation }) => {
  return (
    <View style={styles.container}>
      <View style={styles.inner}>
        {state.routes.map((route: any, index: number) => {
          const isFocused = state.index === index;
          const tab = TABS.find(t => t.name === route.name) || TABS[0];
          const onPress = () => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!isFocused && !event.defaultPrevented) navigation.navigate(route.name);
          };
          return (
            <TouchableOpacity key={route.key} onPress={onPress} style={styles.tabItem} activeOpacity={0.7}>
              <View style={styles.tabContent}>
                <Text style={[styles.icon, isFocused && styles.iconFocused]}>{tab.icon}</Text>
                <Text style={[styles.label, isFocused && styles.labelFocused]}>{tab.label}</Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderTopLeftRadius: 20, borderTopRightRadius: 20, overflow: 'hidden',
  },
  inner: {
    flexDirection: 'row', paddingBottom: Platform.OS === 'web' ? 20 : 20, paddingTop: 8,
    borderTopWidth: 1, borderTopColor: 'rgba(0,0,0,0.05)',
    backgroundColor: '#FFFFFF',
  },
  tabItem: { flex: 1, alignItems: 'center' },
  tabContent: { alignItems: 'center', gap: 2 },
  icon: { fontSize: 20, color: PREMIUM_COLORS.textTertiary, opacity: 0.7 },
  iconFocused: { color: PREMIUM_COLORS.primary, opacity: 1 },
  label: { fontSize: 11, fontWeight: '500', color: PREMIUM_COLORS.textTertiary },
  labelFocused: { fontWeight: '600', color: PREMIUM_COLORS.primary },
});
