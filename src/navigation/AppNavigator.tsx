import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import AuthNavigator from './AuthNavigator';
import WorkerNavigator from './WorkerNavigator';
import EmployerNavigator from './EmployerNavigator';
import { useAuthStore } from '../store/authStore';
import { DEV_AUTO_LOGIN } from '../constants/config';
import { COLORS } from '../constants/colors';

export default function AppNavigator() {
  const { isAuthenticated, isBootstrapping, user, bootstrap } = useAuthStore();

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  // Purana __DEV__ auto-login bypass ab explicit flag ke peeche hai,
  // default OFF (src/constants/config.ts). Prod me __DEV__ false hota hai.
  const devBypass = __DEV__ && DEV_AUTO_LOGIN;

  if (isBootstrapping && !devBypass) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  return (
    <NavigationContainer>
      {devBypass || (isAuthenticated && user?.role === 'worker') ? (
        <WorkerNavigator />
      ) : isAuthenticated && user?.role === 'employer' ? (
        <EmployerNavigator />
      ) : (
        <AuthNavigator />
      )}
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.background,
  },
});
