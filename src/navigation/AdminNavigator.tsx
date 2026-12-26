import React from 'react';
import {
  AdminAuditScreen,
  AdminDisputesScreen,
  AdminFinanceScreen,
  AdminShiftsScreen,
} from '../screens/admin/AdminManageScreen';
import {
  AdminOverviewScreen,
  AdminReportsScreen,
  AdminSettingsScreen,
} from '../screens/admin/AdminOverviewScreen';
import { AdminUsersScreen } from '../screens/admin/AdminUsersScreen';
import HelpScreen from '../screens/common/HelpScreen';
import NotificationsScreen from '../screens/common/NotificationsScreen';
import PrivacyScreen from '../screens/common/PrivacyScreen';
import { ScreenProps } from './types';
import { AppShell } from './AppShell';
import { Destination } from './types';
import { capabilitiesForAdmin, hasCapability } from '../utils/capabilities';

const AdminEmployersScreen: React.FC<ScreenProps> = props => (
  <AdminUsersScreen {...props} presetRole="employer" />
);
const AdminVerificationsScreen: React.FC<ScreenProps> = props => (
  <AdminUsersScreen {...props} verificationsOnly />
);

/**
 * Internal admin shell. Destinations are capability-gated so future
 * support/finance/security sub-roles slot in without restructuring
 * (backend currently has a single full-access admin role — honest).
 */
export default function AdminNavigator() {
  const destinations: Destination[] = [
    { key: 'AdminHome', label: 'Overview', icon: 'stats-chart-outline', iconFocused: 'stats-chart', component: AdminOverviewScreen, primary: true },
    ...(hasCapability(capabilitiesForAdmin(), 'users.view')
      ? [{ key: 'AdminUsers', label: 'Users', icon: 'people-outline', iconFocused: 'people', component: AdminUsersScreen, primary: true } as Destination]
      : []),
    ...(hasCapability(capabilitiesForAdmin(), 'employers.verify')
      ? [
          { key: 'AdminEmployers', label: 'Employers', icon: 'business-outline', iconFocused: 'business', component: AdminEmployersScreen } as Destination,
          { key: 'AdminVerifications', label: 'Verifications', icon: 'shield-checkmark-outline', iconFocused: 'shield-checkmark', component: AdminVerificationsScreen } as Destination,
        ]
      : []),
    ...(hasCapability(capabilitiesForAdmin(), 'shifts.moderate')
      ? [{ key: 'AdminShifts', label: 'Shifts', icon: 'briefcase-outline', iconFocused: 'briefcase', component: AdminShiftsScreen } as Destination]
      : []),
    ...(hasCapability(capabilitiesForAdmin(), 'disputes.resolve')
      ? [{ key: 'AdminDisputes', label: 'Disputes', icon: 'flag-outline', iconFocused: 'flag', component: AdminDisputesScreen, primary: true } as Destination]
      : []),
    { key: 'AdminReports', label: 'Reports', icon: 'bar-chart-outline', iconFocused: 'bar-chart', component: AdminReportsScreen },
    ...(hasCapability(capabilitiesForAdmin(), 'audit.view')
      ? [{ key: 'AdminAudit', label: 'Audit', icon: 'list-outline', iconFocused: 'list', component: AdminAuditScreen } as Destination]
      : []),
    ...(hasCapability(capabilitiesForAdmin(), 'fees.waive')
      ? [{ key: 'AdminFinance', label: 'Finance', icon: 'wallet-outline', iconFocused: 'wallet', component: AdminFinanceScreen, primary: true } as Destination]
      : []),
    { key: 'Notifications', label: 'Notifications', icon: 'notifications-outline', iconFocused: 'notifications', component: NotificationsScreen, badge: 'notifications' },
    { key: 'AdminSettings', label: 'Settings', icon: 'settings-outline', iconFocused: 'settings', component: AdminSettingsScreen },
  ];

  return (
    <AppShell
      destinations={destinations}
      extraScreens={{ Privacy: PrivacyScreen, Help: HelpScreen }}
      initialTab="AdminHome"
      roleLabel="Admin (internal)"
    />
  );
}
