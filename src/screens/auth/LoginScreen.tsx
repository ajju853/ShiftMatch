import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, View } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { apiErrorMessage } from '../../api/client';
import { Button } from '../../components/ui/Button';
import { Banner } from '../../components/ui/Feedback';
import { Screen } from '../../components/ui/Screen';
import { TextField } from '../../components/ui/TextField';
import { colors, palette, spacing, typography } from '../../constants/theme';
import { BrandLockup } from '../../components/ui/Brand';
import { useAuthStore } from '../../store/authStore';
import { validatePhone10 } from '../../utils/validation';

interface Props {
  navigation: { navigate: (screen: string, params?: object) => void };
}

const VALUE_POINTS = [
  { icon: 'briefcase-outline', text: 'Pune me event, cafe, retail aur warehouse shifts' },
  { icon: 'cash-outline', text: 'Pay pehle se saaf — employer seedha tumhe pay karta hai' },
  { icon: 'shield-checkmark-outline', text: 'Phone number match ke baad hi share hota hai' },
];

/** Welcome + phone entry (SCR-001). Inline validation, no Alert. */
export default function LoginScreen({ navigation }: Props) {
  const requestOtp = useAuthStore(s => s.requestOtp);
  const sessionNotice = useAuthStore(s => s.sessionNotice);
  const clearSessionNotice = useAuthStore(s => s.clearSessionNotice);
  const [phone, setPhone] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    const digits = phone.replace(/\D/g, '').slice(-10);
    const validation = validatePhone10(digits);
    if (validation) {
      setError(validation);
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const fullPhone = `+91${digits}`;
      const devOtp = await requestOtp(fullPhone);
      clearSessionNotice();
      navigation.navigate('OTP', { phone: fullPhone, devOtp });
    } catch (e) {
      setError(apiErrorMessage(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen width="auth">
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.hero}>
          <BrandLockup onDark size={44} tagline="Work Smarter. Earn Better." />
          <Text style={styles.headline} accessibilityRole="header">
            Find the Perfect Shifts
          </Text>
          <Text style={styles.tagline}>
            Flexible work. Better opportunities. Aaj ki shift, aaj hi pakki —
            worker aur employer seedha judein, bina agency ke chakkar ke.
          </Text>
          <View style={styles.valueList}>
            {VALUE_POINTS.map(point => (
              <View key={point.text} style={styles.valueRow}>
                <Ionicons name={point.icon} size={20} color={palette.primary[300]} />
                <Text style={styles.valueText}>{point.text}</Text>
              </View>
            ))}
          </View>
        </View>

        {sessionNotice ? <Banner tone="info" message={sessionNotice} /> : null}

        <Text style={styles.formTitle}>Mobile number se shuru karo</Text>
        <Text style={styles.formHint}>
          OTP aayega. Password nahi hai, aur number kisi ko bina match ke nahi dikhta.
        </Text>
        <TextField
          label="Mobile number"
          value={phone}
          onChangeText={text => {
            setPhone(text.replace(/\D/g, '').slice(0, 10));
            setError(null);
          }}
          placeholder="98765 43210"
          prefix="+91"
          keyboardType="phone-pad"
          maxLength={10}
          error={error}
          testID="phone-input"
          onSubmitEditing={submit}
        />
        <Button
          label="OTP bhejo"
          icon="arrow-forward"
          loading={loading}
          onPress={submit}
          testID="request-otp"
        />
        <Text style={styles.terms}>
          Aage badh kar tum ShiftMatch ki terms aur privacy policy se sehmat hote ho.
          Worker ke liye app hamesha free hai.
        </Text>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    backgroundColor: palette.navy[800],
    ...(Platform.OS === 'web'
      ? ({ backgroundImage: 'linear-gradient(160deg, #120D33 0%, #2E1065 55%, #7C3AED 130%)' } as object)
      : null),
    borderRadius: 28,
    borderWidth: 1,
    borderColor: palette.primary[200],
    padding: spacing[6],
    marginTop: spacing[4],
    marginBottom: spacing[6],
    overflow: 'hidden',
  },
  headline: { fontSize: 36, fontWeight: '800', color: colors.textInverse, letterSpacing: -0.5, marginTop: spacing[6], lineHeight: 38 },
  tagline: { ...typography.subtitle, color: colors.sidebarText, marginTop: spacing[2] },
  valueList: { gap: spacing[3], marginTop: spacing[6] },
  valueRow: { flexDirection: 'row', alignItems: 'center', gap: spacing[3], backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 14, padding: spacing[3] },
  valueText: { ...typography.body, fontSize: 15, color: colors.textInverse, flexShrink: 1 },
  formTitle: { ...typography.h5, color: colors.textPrimary },
  formHint: { ...typography.body, color: colors.textSecondary, marginTop: 4, marginBottom: spacing[4] },
  terms: {
    ...typography.bodySmall,
    color: colors.textTertiary,
    textAlign: 'center',
    marginTop: spacing[4],
  },
});
