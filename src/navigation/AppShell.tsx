import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { IconButton } from '../components/ui/Button';
import { Dialog } from '../components/ui/Dialog';
import { Avatar } from '../components/ui/Badge';
import { BrandLockup } from '../components/ui/Brand';
import { colors, palette, spacing, typography } from '../constants/theme';
import { createShadow } from '../utils/platform';
import { useResponsive } from '../hooks/useResponsive';
import { useAuthStore } from '../store/authStore';
import { useNotificationStore } from '../store/notificationStore';
import { Destination, NavParams, ScreenNavigation } from './types';

interface StackEntry {
  screen: string;
  params: NavParams;
}

interface AppShellProps {
  destinations: Destination[];
  /** Detail screens reachable via navigate() but not in nav. */
  extraScreens?: Record<string, Destination['component']>;
  initialTab: string;
  roleLabel: string;
}

/**
 * Responsive shell for worker / employer / admin.
 * - ≥1024px: left sidebar with every destination + user footer.
 * - <1024px: top bar (brand + notifications bell with unread badge) and a
 *   bottom tab bar (primary destinations + "More" sheet for the rest).
 * Detail screens push onto a stack over the active tab; goBack pops.
 * Every visible control works — no decorative buttons.
 */
export const AppShell: React.FC<AppShellProps> = ({
  destinations,
  extraScreens = {},
  initialTab,
  roleLabel,
}) => {
  const { isDesktop } = useResponsive();
  const user = useAuthStore(s => s.user);
  const bootstrapOffline = useAuthStore(s => s.bootstrapOffline);
  const unreadCount = useNotificationStore(s => s.unreadCount);
  const refreshUnread = useNotificationStore(s => s.refreshUnread);
  const [activeTab, setActiveTab] = useState(initialTab);
  const [stack, setStack] = useState<StackEntry[]>([]);
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => {
    refreshUnread();
    const timer = setInterval(refreshUnread, 60000);
    return () => clearInterval(timer);
  }, [refreshUnread]);

  const navigate = useCallback(
    (screen: string, params: NavParams = {}) => {
      if (destinations.some(d => d.key === screen)) {
        setStack([]);
        setActiveTab(screen);
      } else {
        setStack(prev => [...prev, { screen, params }]);
      }
      setMoreOpen(false);
    },
    [destinations],
  );

  const goBack = useCallback(() => {
    setStack(prev => prev.slice(0, -1));
  }, []);

  const navigation: ScreenNavigation = useMemo(
    () => ({ navigate, goBack, canGoBack: stack.length > 0 }),
    [navigate, goBack, stack.length],
  );

  const current = stack[stack.length - 1];
  const ActiveComponent = current
    ? extraScreens[current.screen] ??
      destinations.find(d => d.key === current.screen)?.component
    : destinations.find(d => d.key === activeTab)?.component;
  const activeParams = current?.params ?? {};

  const primaryTabs = destinations.filter(d => d.primary);
  const moreTabs = destinations.filter(d => !d.primary);
  const displayName =
    user?.role === 'employer'
      ? user.business_name || user.name || 'Employer'
      : user?.name || roleLabel;

  const bell = (onDark = false) => (
    <IconButton
      icon="notifications-outline"
      accessibilityLabel="Notifications"
      badgeCount={unreadCount}
      color={onDark ? colors.textInverse : colors.textPrimary}
      onPress={() => navigate('Notifications')}
      testID="notifications-bell"
    />
  );

  const navItem = (dest: Destination, layout: 'sidebar' | 'bottom') => {
    const focused = activeTab === dest.key && stack.length === 0;
    const badge = dest.badge === 'notifications' ? unreadCount : 0;
    if (layout === 'sidebar') {
      return (
        <Pressable
          key={dest.key}
          accessibilityRole="tab"
          accessibilityState={{ selected: focused }}
          accessibilityLabel={badge > 0 ? `${dest.label}, ${badge} unread` : dest.label}
          onPress={() => navigate(dest.key)}
          style={({ pressed }) => [
            styles.sidebarItem,
            focused && styles.sidebarItemFocused,
            pressed && styles.pressed,
          ]}>
          <Ionicons
            name={focused ? dest.iconFocused : dest.icon}
            size={20}
            color={focused ? colors.textInverse : colors.sidebarText}
          />
          <Text style={[styles.sidebarLabel, focused && styles.sidebarLabelFocused]}>
            {dest.label}
          </Text>
          {badge > 0 ? (
            <View style={styles.navBadge}>
              <Text style={styles.navBadgeText}>{badge > 99 ? '99+' : badge}</Text>
            </View>
          ) : null}
        </Pressable>
      );
    }
    return (
      <Pressable
        key={dest.key}
        accessibilityRole="tab"
        accessibilityState={{ selected: focused }}
        accessibilityLabel={badge > 0 ? `${dest.label}, ${badge} unread` : dest.label}
        onPress={() => navigate(dest.key)}
        style={({ pressed }) => [styles.bottomItem, pressed && styles.pressed]}>
        <View style={[styles.bottomIconPill, focused && styles.bottomIconPillFocused]}>
          <Ionicons
            name={focused ? dest.iconFocused : dest.icon}
            size={22}
            color={focused ? colors.textInverse : colors.textTertiary}
          />
          {badge > 0 ? (
            <View style={styles.bottomBadge}>
              <Text style={styles.navBadgeText}>{badge > 99 ? '99+' : badge}</Text>
            </View>
          ) : null}
        </View>
        <Text
          style={[styles.bottomLabel, focused && styles.bottomLabelFocused]}
          numberOfLines={1}>
          {dest.label}
        </Text>
      </Pressable>
    );
  };

  const content = (
    <View style={styles.content}>
      {bootstrapOffline ? (
        <View style={styles.offlineBar} accessibilityLiveRegion="polite">
          <Ionicons name="cloud-offline-outline" size={16} color={colors.warningDark} />
          <Text style={styles.offlineText}>
            Server se connect nahi ho paya — saved data dikh raha hai. Internet check karo.
          </Text>
        </View>
      ) : null}
      {ActiveComponent ? (
        <ActiveComponent navigation={navigation} params={activeParams} />
      ) : null}
    </View>
  );

  if (isDesktop) {
    return (
      <View style={styles.desktopRoot}>
        <View style={styles.sidebar} accessibilityLabel={`${roleLabel} navigation`}>
          <View style={styles.brandRow}>
            <BrandLockup onDark size={34} tagline="Work Smarter. Earn Better." />
            {bell(true)}
          </View>
          <Text style={styles.roleLabel}>{roleLabel}</Text>
          <ScrollView showsVerticalScrollIndicator={false} style={styles.sidebarNav}>
            {destinations.map(d => navItem(d, 'sidebar'))}
          </ScrollView>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Profile: ${displayName}`}
            onPress={() => navigate(user?.role === 'admin' ? 'AdminHome' : 'Profile')}
            style={({ pressed }) => [styles.userFooter, pressed && styles.pressed]}>
            <Avatar name={displayName} photoUrl={user?.photo_url} size={36} />
            <View style={styles.userFooterText}>
              <Text style={styles.userName} numberOfLines={1}>
                {displayName}
              </Text>
              <Text style={styles.userRole}>{roleLabel}</Text>
            </View>
          </Pressable>
        </View>
        {content}
      </View>
    );
  }

  return (
    <View style={styles.mobileRoot}>
      <View style={styles.topBar}>
        <BrandLockup size={30} />
        {bell()}
      </View>
      {content}
      <View style={styles.bottomBar} accessibilityLabel={`${roleLabel} navigation`}>
        {primaryTabs.map(d => navItem(d, 'bottom'))}
        {moreTabs.length > 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Aur options"
            onPress={() => setMoreOpen(true)}
            style={({ pressed }) => [styles.bottomItem, pressed && styles.pressed]}>
            <Ionicons name="ellipsis-horizontal" size={22} color={colors.textTertiary} />
            <Text style={styles.bottomLabel}>More</Text>
          </Pressable>
        ) : null}
      </View>
      <Dialog visible={moreOpen} title="Aur options" onClose={() => setMoreOpen(false)}>
        {moreTabs.map(dest => (
          <Pressable
            key={dest.key}
            accessibilityRole="button"
            accessibilityLabel={dest.label}
            onPress={() => navigate(dest.key)}
            style={({ pressed }) => [styles.moreItem, pressed && styles.pressed]}>
            <Ionicons name={dest.icon} size={20} color={colors.textSecondary} />
            <Text style={styles.moreLabel}>{dest.label}</Text>
            <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
          </Pressable>
        ))}
      </Dialog>
    </View>
  );
};

const styles = StyleSheet.create({
  desktopRoot: { flex: 1, flexDirection: 'row', backgroundColor: colors.background },
  mobileRoot: { flex: 1, backgroundColor: colors.background },
  content: { flex: 1 },
  sidebar: {
    width: 256,
    backgroundColor: colors.sidebarBackground,
    borderRightWidth: 1,
    borderRightColor: colors.sidebarBorder,
    paddingHorizontal: spacing[3],
    paddingTop: spacing[5],
    paddingBottom: spacing[4],
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing[2],
  },
  brand: { fontSize: 22, fontWeight: '800', color: colors.primary, letterSpacing: -0.5 },
  roleLabel: {
    ...typography.bodySmall,
    color: colors.sidebarText,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    paddingHorizontal: spacing[2],
    marginTop: 2,
    marginBottom: spacing[4],
  },
  sidebarNav: { flex: 1 },
  sidebarItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    minHeight: 48,
    paddingHorizontal: spacing[3],
    borderRadius: 14,
    marginBottom: 3,
  },
  sidebarItemFocused: { backgroundColor: palette.primary[600], ...createShadow(6, 0.3, 16, 4) },
  sidebarLabel: { ...typography.body, fontSize: 15, color: colors.sidebarText, flex: 1 },
  sidebarLabelFocused: { color: colors.sidebarTextActive, fontWeight: '600' },
  navBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 5,
    backgroundColor: palette.error[600],
    alignItems: 'center',
    justifyContent: 'center',
  },
  navBadgeText: { color: colors.textInverse, fontSize: 11, fontWeight: '700' },
  userFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    minHeight: 52,
    paddingHorizontal: spacing[2],
    borderTopWidth: 1,
    borderTopColor: colors.sidebarBorder,
    paddingTop: spacing[3],
  },
  userFooterText: { flex: 1 },
  userName: { ...typography.body, fontWeight: '600', color: colors.textInverse },
  userRole: { ...typography.bodySmall, color: colors.sidebarText },
  topBar: {
    // compact brand bar; Discover deck gets the viewport
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing[4],
    paddingTop: spacing[3],
    paddingBottom: spacing[1],
    backgroundColor: colors.background,
  },
  bottomBar: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: 'rgba(15,42,92,0.08)',
    borderRadius: 28,
    marginHorizontal: spacing[3],
    marginBottom: spacing[3],
    paddingHorizontal: spacing[2],
    paddingTop: spacing[2],
    paddingBottom: spacing[2],
    ...createShadow(14, 0.16, 32, 10),
  },
  bottomIconPill: {
    width: 48,
    height: 30,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomIconPillFocused: { backgroundColor: palette.primary[600] },
  bottomItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    minHeight: 54,
    paddingHorizontal: 2,
  },
  bottomLabel: { fontSize: 11, fontWeight: '500', color: colors.textTertiary },
  bottomLabelFocused: { color: colors.primary, fontWeight: '700' },
  bottomBadge: {
    position: 'absolute',
    top: -6,
    right: -4,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    paddingHorizontal: 4,
    backgroundColor: palette.error[600],
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[3],
    minHeight: 52,
    paddingHorizontal: spacing[2],
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  moreLabel: { ...typography.body, fontSize: 15, color: colors.textPrimary, flex: 1 },
  offlineBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    backgroundColor: colors.warningBackground,
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[2],
  },
  offlineText: { ...typography.bodySmall, color: colors.warningDark, flex: 1 },
  pressed: { opacity: 0.75 },
});
