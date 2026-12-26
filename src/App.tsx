import React from 'react';
import { StatusBar, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ToastProvider } from './components/ui/Feedback';
import { colors } from './constants/theme';
import AppNavigator from './navigation/AppNavigator';
// Web: emit Ionicons.ttf into the bundle output (fonts/Ionicons.ttf) so the
// @font-face in index.html resolves. Native bundles the font via the library.
require('react-native-vector-icons/Fonts/Ionicons.ttf');

/** ShiftMatch root: providers + role-based shell routing. */
export default function App() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <StatusBar barStyle="dark-content" backgroundColor={colors.background} />
        <ToastProvider>
          <View style={styles.root}>
            <AppNavigator />
          </View>
        </ToastProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
});
