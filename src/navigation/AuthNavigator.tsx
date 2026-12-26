import React, { useState } from 'react';
import LoginScreen from '../screens/auth/LoginScreen';
import OTPScreen from '../screens/auth/OTPScreen';
import RoleSelectionScreen from '../screens/auth/RoleSelectionScreen';

type AuthRoute =
  | { name: 'Login' }
  | { name: 'OTP'; phone: string; devOtp?: string | null }
  | { name: 'RoleSelection'; phone: string; code: string };

/**
 * Auth flow: Welcome/phone → OTP → (new user) role selection.
 * Only two PUBLIC roles exist here — admin is internal, server-assigned,
 * and can never be chosen at signup.
 */
export default function AuthNavigator() {
  const [route, setRoute] = useState<AuthRoute>({ name: 'Login' });

  const navigate = (screen: string, params?: object) => {
    const p = (params ?? {}) as { phone?: string; devOtp?: string | null; code?: string };
    if (screen === 'OTP' && p.phone) {
      setRoute({ name: 'OTP', phone: p.phone, devOtp: p.devOtp ?? null });
    } else if (screen === 'RoleSelection' && p.phone && p.code) {
      setRoute({ name: 'RoleSelection', phone: p.phone, code: p.code });
    } else if (screen === 'Login') {
      setRoute({ name: 'Login' });
    }
  };

  if (route.name === 'OTP') {
    return (
      <OTPScreen
        route={{ params: { phone: route.phone, devOtp: route.devOtp } }}
        navigation={{
          navigate,
          replace: navigate,
          goBack: () => setRoute({ name: 'Login' }),
        }}
      />
    );
  }
  if (route.name === 'RoleSelection') {
    return <RoleSelectionScreen route={{ params: { phone: route.phone, code: route.code } }} />;
  }
  return <LoginScreen navigation={{ navigate }} />;
}
