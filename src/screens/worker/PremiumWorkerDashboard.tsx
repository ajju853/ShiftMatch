import React, { useState } from 'react';
import { View, Text, StyleSheet, SafeAreaView, StatusBar, TouchableOpacity } from 'react-native';
import { PremiumSwipeDeck } from '../../components/swipe/PremiumSwipeDeck';
import { MatchModal } from '../../components/common/MatchModal';
import { PREMIUM_COLORS } from '../../constants/premium';
import { Shift } from '../../types/api';

export default function PremiumWorkerDashboard({ navigation }: any) {
  const [matchVisible, setMatchVisible] = useState(false);
  const [currentMatch, setCurrentMatch] = useState<{
    employerName?: string;
    shiftTitle?: string;
  } | null>(null);

  const handleMatch = (shift: Shift) => {
    setCurrentMatch({
      employerName: shift.employer_business_name || 'Employer',
      shiftTitle: shift.title,
    });
    setMatchVisible(true);
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <Text style={styles.logo}>ShiftMatch</Text>
          <TouchableOpacity style={styles.bellBtn}>
            <Text style={styles.bellIcon}>🔔</Text>
          </TouchableOpacity>
        </View>
        <PremiumSwipeDeck onMatch={handleMatch} />
      </SafeAreaView>

      <MatchModal
        visible={matchVisible}
        match={currentMatch}
        onClose={() => setMatchVisible(false)}
        onMessage={() => {
          setMatchVisible(false);
          navigation.navigate('Matches');
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: PREMIUM_COLORS.background },
  safeArea: { flex: 1 },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 20, paddingVertical: 12,
  },
  logo: { fontSize: 22, fontWeight: '800', color: PREMIUM_COLORS.primary, letterSpacing: -0.5 },
  bellBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: PREMIUM_COLORS.backgroundTertiary, justifyContent: 'center', alignItems: 'center' },
  bellIcon: { fontSize: 16 },
});
