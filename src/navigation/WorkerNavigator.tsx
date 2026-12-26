import React from 'react';
import ChatScreen from '../screens/common/ChatScreen';
import DisputesScreen from '../screens/common/DisputesScreen';
import HelpScreen from '../screens/common/HelpScreen';
import NotificationsScreen from '../screens/common/NotificationsScreen';
import OnboardingScreen from '../screens/common/OnboardingScreen';
import PrivacyScreen from '../screens/common/PrivacyScreen';
import ProfileScreen from '../screens/common/ProfileScreen';
import SettingsScreen from '../screens/common/SettingsScreen';
import AvailabilityScreen from '../screens/worker/AvailabilityScreen';
import DiscoverScreen from '../screens/worker/DiscoverScreen';
import EarningsScreen from '../screens/worker/EarningsScreen';
import { ApplicationsScreen, BookingsScreen } from '../screens/worker/MatchesScreen';
import ShiftDetailScreen from '../screens/worker/ShiftDetailScreen';
import WorkerHomeScreen from '../screens/worker/WorkerHomeScreen';
import { AppShell } from './AppShell';
import { Destination } from './types';

const DESTINATIONS: Destination[] = [
  { key: 'Home', label: 'Home', icon: 'home-outline', iconFocused: 'home', component: WorkerHomeScreen, primary: true },
  { key: 'Discover', label: 'Discover', icon: 'compass-outline', iconFocused: 'compass', component: DiscoverScreen, primary: true },
  { key: 'Bookings', label: 'My Shifts', icon: 'calendar-outline', iconFocused: 'calendar', component: BookingsScreen, primary: true },
  { key: 'Chat', label: 'Chat', icon: 'chatbubbles-outline', iconFocused: 'chatbubbles', component: ChatScreen, primary: true, badge: 'chat' },
  { key: 'Profile', label: 'Profile', icon: 'person-outline', iconFocused: 'person', component: ProfileScreen, primary: true },
  { key: 'Applications', label: 'Applications', icon: 'hourglass-outline', iconFocused: 'hourglass', component: ApplicationsScreen },
  { key: 'Earnings', label: 'Earnings', icon: 'cash-outline', iconFocused: 'cash', component: EarningsScreen },
  { key: 'Notifications', label: 'Notifications', icon: 'notifications-outline', iconFocused: 'notifications', component: NotificationsScreen, badge: 'notifications' },
  { key: 'Availability', label: 'Availability', icon: 'time-outline', iconFocused: 'time', component: AvailabilityScreen },
  { key: 'Settings', label: 'Settings', icon: 'settings-outline', iconFocused: 'settings', component: SettingsScreen },
  { key: 'Help', label: 'Help', icon: 'help-circle-outline', iconFocused: 'help-circle', component: HelpScreen },
];

export default function WorkerNavigator() {
  return (
    <AppShell
      destinations={DESTINATIONS}
      extraScreens={{
        ShiftDetail: ShiftDetailScreen,
        Onboarding: OnboardingScreen,
        Disputes: DisputesScreen,
        Privacy: PrivacyScreen,
      }}
      initialTab="Home"
      roleLabel="Worker"
    />
  );
}
