import React, { useEffect, useRef } from 'react';
import {
  View, Text, Modal, StyleSheet, TouchableOpacity, Animated, Dimensions,
} from 'react-native';
import { PREMIUM_COLORS, USE_NATIVE_DRIVER, createShadow } from '../../constants/premium';
import { Haptics } from '../../utils/haptics';

const { width } = Dimensions.get('window');

interface MatchModalProps {
  visible: boolean;
  match: { employerName?: string; shiftTitle?: string } | null;
  onClose: () => void;
  onMessage: () => void;
}

export const MatchModal: React.FC<MatchModalProps> = ({ visible, match, onClose, onMessage }) => {
  const scaleAnim = useRef(new Animated.Value(0)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      Animated.parallel([
        Animated.spring(scaleAnim, { toValue: 1, friction: 6, tension: 50, useNativeDriver: USE_NATIVE_DRIVER }),
        Animated.timing(opacityAnim, { toValue: 1, duration: 300, useNativeDriver: USE_NATIVE_DRIVER }),
      ]).start();
    } else {
      scaleAnim.setValue(0);
      opacityAnim.setValue(0);
    }
  }, [visible, opacityAnim, scaleAnim]);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={onClose}>
        <Animated.View style={[styles.content, { opacity: opacityAnim }]}>
          <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
            <View style={styles.card}>
              <View style={styles.headerBar} />
              <View style={styles.cardBody}>
                <Text style={styles.emoji}>💼</Text>
                <Text style={styles.title}>Request bhej di!</Text>
                <Text style={styles.matchName}>{match?.employerName}</Text>
                <Text style={styles.matchShift}>{match?.shiftTitle}</Text>
                <Text style={styles.matchShift}>
                  Employer accept karega to match pakka hoga aur chat khulega.
                </Text>
                <View style={styles.buttonRow}>
                  <TouchableOpacity style={styles.msgBtn} onPress={onMessage}>
                    <Text style={styles.msgBtnText}>Matches dekho</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.laterBtn} onPress={onClose}>
                    <Text style={styles.laterBtnText}>Swipe jaari rakho</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </Animated.View>
        </Animated.View>
      </TouchableOpacity>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center',
  },
  content: { width: width * 0.78, alignItems: 'center' },
  card: {
    width: '100%', backgroundColor: '#FFFFFF', borderRadius: 20, overflow: 'hidden',
    ...createShadow(8, 0.15, 24, 10),
  },
  headerBar: {
    height: 6, backgroundColor: PREMIUM_COLORS.primary,
  },
  cardBody: {
    padding: 28, alignItems: 'center', gap: 8,
  },
  emoji: { fontSize: 48, marginBottom: 4 },
  title: { fontSize: 28, fontWeight: '800', color: PREMIUM_COLORS.textPrimary, letterSpacing: -0.5 },
  matchName: { fontSize: 20, fontWeight: '700', color: PREMIUM_COLORS.textPrimary },
  matchShift: { fontSize: 14, fontWeight: '500', color: PREMIUM_COLORS.textSecondary, marginBottom: 8 },
  buttonRow: { flexDirection: 'row', gap: 12, marginTop: 12, width: '100%' },
  msgBtn: {
    flex: 1, backgroundColor: PREMIUM_COLORS.primary, paddingVertical: 14, borderRadius: 12, alignItems: 'center',
  },
  msgBtnText: { fontSize: 15, fontWeight: '600', color: '#FFFFFF' },
  laterBtn: {
    flex: 1, backgroundColor: PREMIUM_COLORS.backgroundTertiary, paddingVertical: 14, borderRadius: 12, alignItems: 'center',
  },
  laterBtnText: { fontSize: 15, fontWeight: '600', color: PREMIUM_COLORS.textSecondary },
});
