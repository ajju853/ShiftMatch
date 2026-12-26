import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { apiErrorMessage } from '../../api/client';
import { Banner } from '../../components/ui/Feedback';
import { Screen } from '../../components/ui/Screen';
import { borderRadius, colors, palette, spacing, typography } from '../../constants/theme';
import { useAuthStore } from '../../store/authStore';
import { PublicRole } from '../../types/api';
import { createShadow } from '../../utils/platform';

interface Props {
  route: { params: { phone: string; code: string } };
}

const ROLES: {
  role: PublicRole;
  icon: string;
  title: string;
  description: string;
  points: string[];
}[] = [
  {
    role: 'worker',
    icon: 'briefcase-outline',
    title: 'Main kaam dhundh raha/rahi hoon',
    description: 'Worker — shifts dekho, apply karo, employer se seedha pay pao.',
    points: ['Hamesha free', 'Pay pehle se saaf', 'Phone match ke baad hi share'],
  },
  {
    role: 'employer',
    icon: 'business-outline',
    title: 'Mujhe staff chahiye',
    description: 'Employer — shift post karo, applicants chuno, attendance lagao.',
    points: ['Worker aaye tabhi fee', 'Verified badge ka option', 'Chat + schedule ek jagah'],
  },
];

/**
 * New-user role pick (SCR-003). Only the two PUBLIC roles exist here —
 * admin is internal and can never be chosen at signup. Role is permanent
 * for this phone number; copy says so before the tap.
 */
export default function RoleSelectionScreen({ route }: Props) {
  const { phone, code } = route.params;
  const verifyOtp = useAuthStore(s => s.verifyOtp);
  const [loadingRole, setLoadingRole] = useState<PublicRole | null>(null);
  const [error, setError] = useState<string | null>(null);

  const selectRole = async (role: PublicRole) => {
    setLoadingRole(role);
    setError(null);
    try {
      await verifyOtp(phone, code, role);
      // Auth state badalte hi AppNavigator onboarding + sahi shell kholega.
    } catch (e) {
      setError(apiErrorMessage(e));
      setLoadingRole(null);
    }
  };

  return (
    <Screen width="auth">
      <Text style={styles.title} accessibilityRole="header">
        Tum kaun ho?
      </Text>
      <Text style={styles.subtitle}>
        Ek baar chuno — ye role is mobile number ke liye permanent rahega. Baad me
        badalna ho to support se baat karni hogi.
      </Text>
      {error ? <Banner tone="error" message={error} /> : null}
      <View style={styles.list}>
        {ROLES.map(item => (
          <Pressable
            key={item.role}
            accessibilityRole="button"
            accessibilityLabel={`${item.title}. ${item.description}`}
            accessibilityState={{ disabled: loadingRole != null, busy: loadingRole === item.role }}
            disabled={loadingRole != null}
            onPress={() => selectRole(item.role)}
            testID={`role-${item.role}`}
            style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
            <View style={styles.iconWrap}>
              <Ionicons name={item.icon} size={28} color={colors.primary} />
            </View>
            <Text style={styles.cardTitle}>{item.title}</Text>
            <Text style={styles.cardDescription}>{item.description}</Text>
            <View style={styles.points}>
              {item.points.map(point => (
                <View key={point} style={styles.pointRow}>
                  <Ionicons name="checkmark-circle" size={16} color={colors.successDark} />
                  <Text style={styles.pointText}>{point}</Text>
                </View>
              ))}
            </View>
            <Text style={styles.cta}>
              {loadingRole === item.role ? 'Account ban raha hai…' : 'Isi se shuru karo →'}
            </Text>
          </Pressable>
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: { ...typography.h2, color: colors.textPrimary, marginTop: spacing[6] },
  subtitle: { ...typography.body, color: colors.textSecondary, marginTop: spacing[2], marginBottom: spacing[6] },
  list: { gap: spacing[4] },
  card: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.xl,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing[5],
    gap: spacing[2],
    ...createShadow(2, 0.06, 8, 2),
  },
  pressed: { opacity: 0.85, borderColor: colors.primary },
  iconWrap: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: palette.primary[50],
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing[2],
  },
  cardTitle: { ...typography.h5, color: colors.textPrimary },
  cardDescription: { ...typography.body, color: colors.textSecondary },
  points: { gap: spacing[1], marginTop: spacing[2] },
  pointRow: { flexDirection: 'row', alignItems: 'center', gap: spacing[2] },
  pointText: { ...typography.body, color: colors.textPrimary },
  cta: { ...typography.button, color: colors.primary, marginTop: spacing[3] },
});
