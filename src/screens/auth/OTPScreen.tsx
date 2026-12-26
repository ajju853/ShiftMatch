import React, { useEffect, useRef, useState } from 'react';
import {
  NativeSyntheticEvent,
  StyleSheet,
  Text,
  TextInput,
  TextInputKeyPressEventData,
  View,
} from 'react-native';
import { apiErrorMessage, toApiError } from '../../api/client';
import { Button, IconButton } from '../../components/ui/Button';
import { Banner } from '../../components/ui/Feedback';
import { Screen } from '../../components/ui/Screen';
import { borderRadius, colors, spacing, typography } from '../../constants/theme';
import { useAuthStore } from '../../store/authStore';
import { formatPhone } from '../../utils/format';
import { validateOtp } from '../../utils/validation';

interface Props {
  route: { params: { phone: string; devOtp?: string | null } };
  navigation: {
    navigate: (screen: string, params?: object) => void;
    replace: (screen: string, params?: object) => void;
    goBack: () => void;
  };
}

/** OTP verify (SCR-002): paste support, backspace-to-previous, inline errors,
 *  distinct copy for wrong/expired/rate-limited. */
export default function OTPScreen({ route, navigation }: Props) {
  const { phone, devOtp } = route.params;
  const verifyOtp = useAuthStore(s => s.verifyOtp);
  const requestOtp = useAuthStore(s => s.requestOtp);
  const [devOtpShown, setDevOtpShown] = useState<string | null>(devOtp ?? null);
  const [code, setCode] = useState(['', '', '', '', '', '']);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [timer, setTimer] = useState(60);
  const inputs = useRef<(TextInput | null)[]>([]);

  useEffect(() => {
    if (timer <= 0) {
      return undefined;
    }
    const interval = setInterval(() => setTimer(t => t - 1), 1000);
    return () => clearInterval(interval);
  }, [timer]);

  const handleVerify = async (otpCode?: string) => {
    const entered = otpCode ?? code.join('');
    const validation = validateOtp(entered);
    if (validation) {
      setError(validation);
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const result = await verifyOtp(phone, entered);
      if (result.needsRole) {
        navigation.replace('RoleSelection', { phone, code: entered });
      }
      // Warna auth state badal gaya — AppNavigator sahi shell kholega.
    } catch (e) {
      const apiError = toApiError(e);
      setError(
        apiError.kind === 'rate_limited'
          ? 'Bahut zyada galat try ho gaye. Kuch der ruko, phir naya OTP mango.'
          : apiErrorMessage(e),
      );
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (text: string, index: number) => {
    const digits = text.replace(/\D/g, '');
    setError(null);
    if (digits.length > 1) {
      // Paste: poora code ek saath bhar do.
      const pasted = digits.slice(0, 6).split('');
      const next = ['', '', '', '', '', ''];
      pasted.forEach((d, i) => {
        next[i] = d;
      });
      setCode(next);
      inputs.current[Math.min(pasted.length, 5)]?.focus();
      if (pasted.length === 6) {
        handleVerify(next.join(''));
      }
      return;
    }
    const next = [...code];
    next[index] = digits;
    setCode(next);
    if (digits && index < 5) {
      inputs.current[index + 1]?.focus();
    }
    if (next.every(c => c.length === 1)) {
      handleVerify(next.join(''));
    }
  };

  const handleKeyPress = (
    e: NativeSyntheticEvent<TextInputKeyPressEventData>,
    index: number,
  ) => {
    if (e.nativeEvent.key === 'Backspace' && !code[index] && index > 0) {
      inputs.current[index - 1]?.focus();
    }
  };

  const handleResend = async () => {
    setError(null);
    try {
      const freshDevOtp = await requestOtp(phone);
      setDevOtpShown(freshDevOtp);
      setTimer(60);
      setInfo('Naya OTP bhej diya hai.');
    } catch (e) {
      setError(apiErrorMessage(e));
    }
  };

  return (
    <Screen width="auth">
      <View style={styles.topRow}>
        <IconButton icon="chevron-back" accessibilityLabel="Wapas jao" onPress={navigation.goBack} />
      </View>
      <Text style={styles.title} accessibilityRole="header">
        OTP daalo
      </Text>
      <Text style={styles.subtitle}>
        6-digit code {formatPhone(phone)} par bheja hai. Code 5 minute me expire ho jaata hai.
      </Text>

      {__DEV__ && devOtpShown ? (
        <Banner
          tone="warning"
          message={`DEV MODE OTP: ${devOtpShown} (asli SMS abhi nahi jaata)`}
        />
      ) : null}
      {info ? <Banner tone="success" message={info} /> : null}

      <View style={styles.otpRow} accessibilityLabel="6 digit OTP">
        {code.map((digit, index) => (
          <TextInput
            key={index}
            ref={ref => {
              inputs.current[index] = ref;
            }}
            testID={`otp-${index}`}
            accessibilityLabel={`OTP digit ${index + 1}`}
            style={[styles.otpInput, error ? styles.otpError : null]}
            value={digit}
            onChangeText={text => handleChange(text, index)}
            onKeyPress={e => handleKeyPress(e, index)}
            keyboardType="number-pad"
            maxLength={6}
            autoFocus={index === 0}
            textContentType="oneTimeCode"
            autoComplete="sms-otp"
          />
        ))}
      </View>

      {error ? (
        <Text style={styles.errorText} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}

      <Button label="Verify karo" loading={loading} onPress={() => handleVerify()} testID="verify-otp" />

      <View style={styles.resendRow}>
        {timer > 0 ? (
          <Text style={styles.timerText}>Naya code {timer} second me mang sakte ho</Text>
        ) : (
          <Button label="OTP dobara bhejo" variant="ghost" onPress={handleResend} />
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  topRow: { flexDirection: 'row', marginBottom: spacing[4] },
  title: { ...typography.h2, color: colors.textPrimary },
  subtitle: { ...typography.body, color: colors.textSecondary, marginTop: spacing[2], marginBottom: spacing[6] },
  otpRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing[2],
    marginBottom: spacing[4],
  },
  otpInput: {
    flex: 1,
    height: 60,
    minWidth: 44,
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    borderWidth: 1,
    borderColor: colors.inputBorder,
    textAlign: 'center',
    fontSize: 22,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  otpError: { borderColor: colors.borderError, borderWidth: 2 },
  errorText: { ...typography.body, color: colors.errorDark, marginBottom: spacing[4] },
  resendRow: { alignItems: 'center', marginTop: spacing[4] },
  timerText: { ...typography.body, color: colors.textSecondary },
});
