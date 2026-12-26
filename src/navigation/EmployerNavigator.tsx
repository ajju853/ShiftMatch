import React from 'react';
import { TabContainer } from '../components/layout/TabContainer';
import EmployerDashboard from '../screens/employer/EmployerDashboard';
import ChatScreen from '../screens/common/ChatScreen';
import FeesScreen from '../screens/employer/FeesScreen';
import ProfileScreen from '../screens/worker/ProfileScreen';

const TABS = [
  { key: 'Shifts', label: 'My Shifts', icon: '▦', component: EmployerDashboard },
  { key: 'Chat', label: 'Chat', icon: '✉', component: ChatScreen },
  { key: 'Fees', label: 'Fees', icon: '₹', component: FeesScreen },
  { key: 'Profile', label: 'Profile', icon: '⊙', component: ProfileScreen },
];

export default function EmployerNavigator() {
  return <TabContainer tabs={TABS} initialTab="Shifts" />;
}
