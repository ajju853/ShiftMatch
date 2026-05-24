import React from 'react';
import { TabContainer } from '../components/layout/TabContainer';
import PremiumWorkerDashboard from '../screens/worker/PremiumWorkerDashboard';
import WorkerMatches from '../screens/worker/WorkerMatches';
import ChatScreen from '../screens/common/ChatScreen';
import WorkerProfile from '../screens/worker/WorkerProfile';

const TABS = [
  { key: 'Discover', label: 'Discover', icon: '◉', component: PremiumWorkerDashboard },
  { key: 'Matches', label: 'Matches', icon: '♡', component: WorkerMatches },
  { key: 'Chat', label: 'Chat', icon: '✉', component: ChatScreen },
  { key: 'Profile', label: 'Profile', icon: '⊙', component: WorkerProfile },
];

export default function WorkerNavigator() {
  return <TabContainer tabs={TABS} initialTab="Discover" />;
}
