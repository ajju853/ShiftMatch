import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import AuthNavigator from './AuthNavigator';
import WorkerNavigator from './WorkerNavigator';
import { useAuthStore } from '../store/authStore';

const DEV_USER = {
  id: 'dev_001',
  phone: '+15551234567',
  name: 'Alex Johnson',
  email: 'alex@example.com',
  role: 'WORKER' as const,
  avatar: '',
  rating: 4.8,
  isVerified: true,
  createdAt: new Date().toISOString(),
};

export default function AppNavigator() {
  const isDev = typeof __DEV__ !== 'undefined' && __DEV__;
  const { isAuthenticated, user } = useAuthStore();

  const effectiveAuth = isDev ? true : isAuthenticated;
  const effectiveUser = isDev ? DEV_USER : user;

  return (
    <NavigationContainer>
      {effectiveAuth ? <WorkerNavigator /> : <AuthNavigator />}
    </NavigationContainer>
  );
}
