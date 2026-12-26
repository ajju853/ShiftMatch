import React, { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BrandLockup } from '../components/ui/Brand';
import { Button } from '../components/ui/Button';
import { CardSkeletonList } from '../components/ui/Feedback';
import { Screen } from '../components/ui/Screen';
import { colors, spacing, typography } from '../constants/theme';
import OnboardingScreen from '../screens/common/OnboardingScreen';
import { useAuthStore } from '../store/authStore';
import AdminNavigator from './AdminNavigator';
import AuthNavigator from './AuthNavigator';
import EmployerNavigator from './EmployerNavigator';
import { resolveShell } from './roleRouting';
import WorkerNavigator from './WorkerNavigator';

/**
 * Root routing by session + role (resolveShell, unit-tested):
 * bootstrapping → auth → worker / employer / admin (internal) / suspended.
 * New signups see skippable onboarding first; it stays resumable from Profile.
 */
export default function AppNavigator() {
  const isBootstrapping = useAuthStore(s => s.isBootstrapping);
  const isAuthenticated = useAuthStore(s => s.isAuthenticated);
  const user = useAuthStore(s => s.user);
  const needsOnboarding = useAuthStore(s => s.needsOnboarding);
  const completeOnboarding = useAuthStore(s => s.completeOnboarding);
  const bootstrap = useAuthStore(s => s.bootstrap);
  const logout = useAuthStore(s => s.logout);

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  const shell = resolveShell({ isBootstrapping, isAuthenticated, user });

  if (shell === 'bootstrapping') {
    return (
      <Screen width="auth" scroll={false}>
        <View style={styles.boot}>
          <BrandLockup tagline="Find Flexible Shifts Near You" />
          <Text style={styles.bootText}>Session check ho raha hai…</Text>
          <CardSkeletonList count={2} />
        </View>
      </Screen>
    );
  }
  if (shell === 'auth') {
    return <AuthNavigator />;
  }
  if (shell === 'suspended') {
    return (
      <Screen width="auth" scroll={false}>
        <View style={styles.boot}>
          <BrandLockup tagline="Find • Hire • Work" />
          <Text style={styles.suspendedTitle}>Account suspended hai</Text>
          <Text style={styles.bootText}>
            Tumhara account abhi istemal nahi ho sakta. Agar ye galti lagti hai to
            ShiftMatch support se sampark karo — suspension ki wajah wahi bata sakenge.
          </Text>
          <Button label="Logout karo" variant="secondary" onPress={logout} />
        </View>
      </Screen>
    );
  }
  if (needsOnboarding && (shell === 'worker' || shell === 'employer')) {
    return (
      <OnboardingScreen
        navigation={{
          navigate: () => completeOnboarding(),
          goBack: completeOnboarding,
          canGoBack: false,
        }}
        params={{}}
      />
    );
  }
  if (shell === 'admin') {
    return <AdminNavigator />;
  }
  if (shell === 'employer') {
    return <EmployerNavigator />;
  }
  return <WorkerNavigator />;
}

const styles = StyleSheet.create({
  boot: { flex: 1, justifyContent: 'center', gap: spacing[4], paddingVertical: spacing[8] },
  bootText: { ...typography.body, color: colors.textSecondary, textAlign: 'center' },
  suspendedTitle: {
    ...typography.h3,
    color: colors.errorDark,
    textAlign: 'center',
  },
});
