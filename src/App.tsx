import React, { useEffect } from 'react';
import { StatusBar, LogBox, View, StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import AppNavigator from './navigation/AppNavigator';
import { useAuthStore } from './store/authStore';
import { useSwipeStore } from './store/swipeStore';
import { COLORS } from './constants/colors';

LogBox.ignoreLogs(['ViewPropTypes will be removed', 'ColorPropType will be removed']);

export default function App() {
    const { fetchShifts } = useSwipeStore();

    useEffect(() => { fetchShifts(); }, []);

    return (
        <GestureHandlerRootView style={styles.root}>
            <SafeAreaProvider style={styles.root}>
                <StatusBar barStyle="dark-content" backgroundColor={COLORS.background} />
                <AppNavigator />
            </SafeAreaProvider>
        </GestureHandlerRootView>
    );
}

const styles = StyleSheet.create({
    root: { flex: 1, backgroundColor: COLORS.background },
});
