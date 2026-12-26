import React from 'react';
import ChatScreen from '../screens/common/ChatScreen';
import DisputesScreen from '../screens/common/DisputesScreen';
import HelpScreen from '../screens/common/HelpScreen';
import NotificationsScreen from '../screens/common/NotificationsScreen';
import OnboardingScreen from '../screens/common/OnboardingScreen';
import PrivacyScreen from '../screens/common/PrivacyScreen';
import ProfileScreen from '../screens/common/ProfileScreen';
import SettingsScreen from '../screens/common/SettingsScreen';
import ApplicantsScreen from '../screens/employer/ApplicantsScreen';
import BillingScreen from '../screens/employer/BillingScreen';
import EmployerDashboardScreen from '../screens/employer/EmployerDashboardScreen';
import ScheduleScreen from '../screens/employer/ScheduleScreen';
import ShiftFormScreen from '../screens/employer/ShiftFormScreen';
import ShiftManageScreen from '../screens/employer/ShiftManageScreen';
import ShiftsScreen from '../screens/employer/ShiftsScreen';
import { AppShell } from './AppShell';
import { Destination } from './types';

const DESTINATIONS: Destination[] = [
  { key: 'Dashboard', label: 'Dashboard', icon: 'grid-outline', iconFocused: 'grid', component: EmployerDashboardScreen, primary: true },
  { key: 'Shifts', label: 'Shifts', icon: 'briefcase-outline', iconFocused: 'briefcase', component: ShiftsScreen, primary: true },
  { key: 'Chat', label: 'Messages', icon: 'chatbubbles-outline', iconFocused: 'chatbubbles', component: ChatScreen, primary: true, badge: 'chat' },
  { key: 'Billing', label: 'Billing', icon: 'wallet-outline', iconFocused: 'wallet', component: BillingScreen, primary: true },
  { key: 'Profile', label: 'Profile', icon: 'person-outline', iconFocused: 'person', component: ProfileScreen, primary: true },
  { key: 'Applicants', label: 'Applicants', icon: 'people-outline', iconFocused: 'people', component: ApplicantsScreen },
  { key: 'Schedule', label: 'Schedule', icon: 'calendar-outline', iconFocused: 'calendar', component: ScheduleScreen },
  { key: 'Notifications', label: 'Notifications', icon: 'notifications-outline', iconFocused: 'notifications', component: NotificationsScreen, badge: 'notifications' },
  { key: 'Settings', label: 'Settings', icon: 'settings-outline', iconFocused: 'settings', component: SettingsScreen },
  { key: 'Help', label: 'Help', icon: 'help-circle-outline', iconFocused: 'help-circle', component: HelpScreen },
];

export default function EmployerNavigator() {
  return (
    <AppShell
      destinations={DESTINATIONS}
      extraScreens={{
        ShiftForm: ShiftFormScreen,
        ShiftManage: ShiftManageScreen,
        Onboarding: OnboardingScreen,
        Disputes: DisputesScreen,
        Privacy: PrivacyScreen,
      }}
      initialTab="Dashboard"
      roleLabel="Employer"
    />
  );
}
