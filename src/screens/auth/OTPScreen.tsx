import React, { useState, useRef, useEffect } from 'react';
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    StyleSheet,
    Alert,
    ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS } from '../../constants/colors';
import { useAuthStore } from '../../store/authStore';
import { apiErrorMessage } from '../../api/client';

export default function OTPScreen({ route, navigation }: any) {
    const { phone, devOtp } = route.params;
    const [devOtpShown, setDevOtpShown] = useState<string | null>(devOtp ?? null);
    const verifyOtp = useAuthStore(state => state.verifyOtp);
    const requestOtp = useAuthStore(state => state.requestOtp);
    const [code, setCode] = useState(['', '', '', '', '', '']);
    const [loading, setLoading] = useState(false);
    const [timer, setTimer] = useState(60);
    const inputs = useRef<(TextInput | null)[]>([]);

    useEffect(() => {
        if (timer > 0) {
            const interval = setInterval(() => setTimer(t => t - 1), 1000);
            return () => clearInterval(interval);
        }
    }, [timer]);

    const handleVerify = async (otpCode?: string) => {
        const entered = otpCode ?? code.join('');
        if (entered.length !== 6) {
            Alert.alert('Error', '6-digit code daalo');
            return;
        }
        setLoading(true);
        try {
            const result = await verifyOtp(phone, entered);
            if (result.needsRole) {
                // Naya user: role choose karke wahi code dobara verify hoga.
                navigation.replace('RoleSelection', { phone, code: entered });
            }
            // Warna auth state badal gaya hai, AppNavigator khud tabs kholega.
        } catch (error) {
            Alert.alert('Error', apiErrorMessage(error));
        } finally {
            setLoading(false);
        }
    };

    const handleChange = (text: string, index: number) => {
        const newCode = [...code];
        newCode[index] = text;
        setCode(newCode);
        if (text && index < 5) {
            inputs.current[index + 1]?.focus();
        }
        if (newCode.every(c => c.length === 1)) {
            handleVerify(newCode.join(''));
        }
    };

    const handleResend = async () => {
        try {
            const freshDevOtp = await requestOtp(phone);
            setDevOtpShown(freshDevOtp);
            setTimer(60);
            Alert.alert('Success', 'OTP dobara bhej diya');
        } catch (error) {
            Alert.alert('Error', apiErrorMessage(error));
        }
    };

    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.content}>
                <Text style={styles.title}>Verify Your Number</Text>
                <Text style={styles.subtitle}>
                    Enter the 6-digit code sent to {phone}
                </Text>

                {__DEV__ && devOtpShown ? (
                    <Text style={styles.devOtpText}>
                        DEV MODE OTP: {devOtpShown} (asli SMS abhi nahi jaata)
                    </Text>
                ) : null}

                <View style={styles.otpContainer}>
                    {code.map((digit, index) => (
                        <TextInput
                            key={index}
                            ref={ref => { inputs.current[index] = ref; }}
                            style={styles.otpInput}
                            value={digit}
                            onChangeText={text => handleChange(text, index)}
                            keyboardType="number-pad"
                            maxLength={1}
                            autoFocus={index === 0}
                        />
                    ))}
                </View>

                {loading ? (
                    <ActivityIndicator size="large" color={COLORS.primary} />
                ) : (
                    <TouchableOpacity
                        style={styles.button}
                        onPress={() => handleVerify()}
                    >
                        <Text style={styles.buttonText}>Verify</Text>
                    </TouchableOpacity>
                )}

                {timer > 0 ? (
                    <Text style={styles.timerText}>Resend code in {timer}s</Text>
                ) : (
                    <TouchableOpacity onPress={handleResend}>
                        <Text style={styles.resendText}>Resend Code</Text>
                    </TouchableOpacity>
                )}
            </View>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: COLORS.background,
    },
    content: {
        flex: 1,
        justifyContent: 'center',
        paddingHorizontal: 24,
    },
    title: {
        fontSize: 28,
        fontWeight: 'bold',
        color: COLORS.text,
        marginBottom: 8,
    },
    subtitle: {
        fontSize: 16,
        color: COLORS.textLight,
        marginBottom: 32,
    },
    devOtpText: {
        textAlign: 'center',
        color: COLORS.warning,
        fontWeight: '700',
        marginBottom: 16,
    },
    otpContainer: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 32,
    },
    otpInput: {
        width: 50,
        height: 50,
        backgroundColor: COLORS.surface,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: COLORS.border,
        textAlign: 'center',
        fontSize: 20,
        fontWeight: '600',
        color: COLORS.text,
    },
    button: {
        backgroundColor: COLORS.primary,
        borderRadius: 12,
        paddingVertical: 16,
        alignItems: 'center',
        marginBottom: 16,
    },
    buttonText: {
        color: '#FFFFFF',
        fontSize: 16,
        fontWeight: '600',
    },
    timerText: {
        textAlign: 'center',
        color: COLORS.textLight,
    },
    resendText: {
        textAlign: 'center',
        color: COLORS.primary,
        fontWeight: '600',
    },
});
