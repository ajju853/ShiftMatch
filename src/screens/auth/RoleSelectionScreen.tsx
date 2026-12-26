import React, { useState } from 'react';
import {
    View,
    Text,
    TouchableOpacity,
    StyleSheet,
    Platform,
    Alert,
    ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS } from '../../constants/colors';
import { useAuthStore } from '../../store/authStore';
import { apiErrorMessage } from '../../api/client';
import { Role } from '../../types/api';

export default function RoleSelectionScreen({ route }: any) {
    const { phone, code } = route.params;
    const verifyOtp = useAuthStore(state => state.verifyOtp);
    const [loadingRole, setLoadingRole] = useState<Role | null>(null);

    const selectRole = async (role: Role) => {
        setLoadingRole(role);
        try {
            // Role ke saath wahi OTP dobara verify — account ban jaayega aur
            // AppNavigator role ke hisaab se sahi tabs kholega.
            await verifyOtp(phone, code, role);
        } catch (error) {
            Alert.alert('Error', apiErrorMessage(error));
            setLoadingRole(null);
        }
    };

    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.content}>
                <Text style={styles.title}>I am a...</Text>

                <TouchableOpacity
                    style={styles.roleCard}
                    onPress={() => selectRole('worker')}
                >
                    <View style={styles.roleIcon}>
                        <Text style={styles.roleEmoji}>👨‍🎓</Text>
                    </View>
                    <Text style={styles.roleTitle}>Student / Worker</Text>
                    <Text style={styles.roleDescription}>
                        Find flexible shifts near you
                    </Text>
                    {loadingRole === 'worker' && <ActivityIndicator color={COLORS.primary} />}
                </TouchableOpacity>

                <TouchableOpacity
                    style={styles.roleCard}
                    onPress={() => selectRole('employer')}
                >
                    <View style={styles.roleIcon}>
                        <Text style={styles.roleEmoji}>🏢</Text>
                    </View>
                    <Text style={styles.roleTitle}>Business / Employer</Text>
                    <Text style={styles.roleDescription}>
                        Post shifts and find workers
                    </Text>
                    {loadingRole === 'employer' && <ActivityIndicator color={COLORS.primary} />}
                </TouchableOpacity>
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
        fontSize: 32,
        fontWeight: 'bold',
        color: COLORS.text,
        textAlign: 'center',
        marginBottom: 32,
    },
    roleCard: {
        backgroundColor: COLORS.surface,
        borderRadius: 20,
        padding: 24,
        alignItems: 'center',
        marginBottom: 16,
        ...Platform.select({
            web: { boxShadow: '0 2px 8px rgba(0,0,0,0.05)' },
            default: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 2 },
        }),
    },
    roleIcon: {
        width: 70,
        height: 70,
        backgroundColor: `${COLORS.primary}10`,
        borderRadius: 35,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 16,
    },
    roleEmoji: {
        fontSize: 36,
    },
    roleTitle: {
        fontSize: 20,
        fontWeight: 'bold',
        color: COLORS.text,
        marginBottom: 8,
    },
    roleDescription: {
        fontSize: 14,
        color: COLORS.textLight,
        textAlign: 'center',
    },
});
